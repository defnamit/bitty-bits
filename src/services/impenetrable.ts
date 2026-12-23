/** Impenetrable Mode: a separate BBIM container. The PVLT format and its code paths are not involved. */
import type { DecodeResult, Pixels } from '../types';
import { concat, PasswordRequired, PVError } from '../utils/binaryUtils';
import { passwordStrength } from '../utils/validation';
import { decrypt, encrypt } from './encryption';
import { pack, unpack, type Hidden } from './payload';
import { capacityBits, embed, extract } from './steganography';
import { scatter } from './scatter';

export interface ImpOptions { expiry: string; ids: boolean; sender: string; recipient: string; scatter?: boolean; split?: boolean }
export interface ImpMeta { created: string; expires: string; sender?: string; recipient?: string }
// magic(4) version(1) salt(16) iv(12) length(4) | AES-GCM(metaLen(2) | meta | hidden)
const MAGIC = [0x42, 0x42, 0x49, 0x4d], HEAD = 37;
const isOurs = (b: Uint8Array) => MAGIC.every((x, i) => b[i] === x);
export const strongPassword = (p: string) => passwordStrength(p) === 4;

export async function seal(h: Hidden, password: string, o: ImpOptions, now = Date.now()) {
  if (!strongPassword(password)) throw new PVError('Use 12+ characters with upper and lower case, a number and a symbol.');
  const expires = new Date(o.expiry).getTime();
  if (!(expires > now)) throw new PVError('Choose an expiry time in the future.');
  const meta: ImpMeta = { created: new Date(now).toISOString(), expires: new Date(expires).toISOString() };
  if (o.ids) { meta.sender = o.sender.trim().slice(0, 100); meta.recipient = o.recipient.trim().slice(0, 100); }
  const m = new TextEncoder().encode(JSON.stringify(meta));
  const plain = concat(new Uint8Array([m.length >> 8, m.length & 255]), m, pack(h));
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const head = new Uint8Array(HEAD);
  head.set([...MAGIC, 1]); head.set(salt, 5); head.set(iv, 21);
  new DataView(head.buffer).setUint32(33, plain.length + 16);
  return concat(head, await encrypt(plain, password, salt, iv, head));
}

export async function open(c: Uint8Array, password?: string, now = Date.now()): Promise<{ result: DecodeResult; meta: ImpMeta }> {
  if (c.length < HEAD || !isOurs(c) || c[4] !== 1) throw new PVError('Unsupported or damaged payload.');
  if (new DataView(c.buffer, c.byteOffset).getUint32(33) !== c.length - HEAD) throw new PVError('Invalid payload length.');
  if (!password) throw new PasswordRequired('This content is password-protected.');
  let p: Uint8Array;
  try { p = await decrypt(c.subarray(HEAD), password, c.slice(5, 21), c.slice(21, 33), c.slice(0, HEAD)); }
  catch { throw new PVError('Unable to decrypt. The password is wrong or the file was modified.'); }
  const n = (p[0] << 8) | p[1];
  const meta: ImpMeta = JSON.parse(new TextDecoder().decode(p.subarray(2, 2 + n)));
  const expires = Date.parse(meta.expires);
  if (!(now < expires)) throw new PVError(`This content expired on ${new Date(expires).toLocaleString()} (checked with this device's clock).`);
  const u = unpack(p.slice(2 + n));
  const result: DecodeResult = u.kind === 'text' ? { kind: 'text', text: new TextDecoder().decode(u.data), encrypted: true } : { kind: u.kind, name: u.name, mime: u.mime, data: u.data, encrypted: true };
  return { result, meta };
}

export async function intoImage(img: Pixels, h: Hidden, password: string, o: ImpOptions) {
  const container = await seal(h, password, o);
  const pixels = o.scatter ? await scatter(img, container, password, o.split ? 4 : 1) : embed(img, container);
  return { pixels, container, payloadBytes: container.length - HEAD };
}
export function fromImage(img: Pixels): Uint8Array | null {
  const cap = Math.floor(capacityBits(img) / 8);
  if (cap < HEAD) return null;
  const head = extract(img, HEAD);
  if (!isOurs(head)) return null;
  const len = new DataView(head.buffer).getUint32(33);
  if (len > cap - HEAD) throw new PVError('Invalid payload length.');
  return extract(img, HEAD + len);
}

export async function fromPdf(bytes: Uint8Array): Promise<Uint8Array | null> {
  const { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } = await import('pdf-lib');
  let doc;
  try { doc = await PDFDocument.load(bytes, { updateMetadata: false }); } catch { return null; }
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.get(PDFName.of('Type'))?.toString() !== '/EmbeddedFile') continue;
    try { const d = decodePDFRawStream(obj).decode(); if (isOurs(d)) return d; } catch { /* not ours */ }
  }
  return null;
}
export async function intoPdf(pdf: Uint8Array, h: Hidden, password: string, o: ImpOptions) {
  const { PDFDocument } = await import('pdf-lib');
  if (await fromPdf(pdf)) throw new PVError('This PDF already contains a hidden payload. Use a different PDF.');
  const container = await seal(h, password, o);
  let doc;
  try { doc = await PDFDocument.load(pdf, { updateMetadata: false }); }
  catch { throw new PVError('This PDF could not be used. It may be corrupt or password-protected.'); }
  await doc.attach(container, 'attachment.bin', { mimeType: 'application/octet-stream' });
  const bytes = await doc.save();
  if (!(await fromPdf(bytes))) throw new PVError('Verification failed: the payload could not be read back.');
  return { bytes, payloadBytes: container.length - HEAD };
}
