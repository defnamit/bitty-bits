import type { DecodeResult, Pixels } from '../types';
import { ExpiredError, PVError, PasswordRequired, aadOf, parseHeader } from '../utils/binaryUtils';
import { BAD_PASSWORD, CHECKSUM, GCM_TAG, HEADER_SIZE } from '../utils/constants';
import { decrypt } from './encryption';
import { extractFromPdf } from './pdf';
import { clock, unpack } from './payload';
import { capacityBits, extract } from './steganography';
type Status = (s: string) => void | Promise<void>;
const utf8 = (b: Uint8Array) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { throw new PVError('The extracted data is not valid UTF-8 text.'); } };
/** Validates a complete container (header + body), authenticates it, and returns what was hidden. */
export async function openContainer(c: Uint8Array, password?: string, onStatus?: Status): Promise<DecodeResult> {
  const h = parseHeader(c);
  if (h.length !== c.length - HEADER_SIZE || h.length < (h.encrypted ? GCM_TAG : CHECKSUM)) throw new PVError('Invalid payload length.');
  const body = c.subarray(HEADER_SIZE);
  let plain: Uint8Array;
  if (h.encrypted) {
    if (!password) throw new PasswordRequired('This message is password-protected.');
    await onStatus?.('Decrypting');
    try { plain = await decrypt(body, password, h.salt, h.iv, aadOf(h.flags, h.version)); } catch { throw new PVError(BAD_PASSWORD); }
  } else {
    plain = body.slice(0, body.length - CHECKSUM);
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', plain as BufferSource));
    if (sum.some((b, i) => b !== body[plain.length + i])) throw new PVError('Checksum mismatch. The file appears to be corrupted.');
  }
  if (h.version === 1) return { kind: 'text', text: utf8(plain), encrypted: h.encrypted };
  const u = unpack(plain, h.version);
  // The expiry sits inside the authenticated body: it cannot be edited without breaking the tag or checksum.
  if (u.expires && u.expires <= clock.now()) throw new ExpiredError(u.expires);
  return u.kind === 'text' ? { kind: 'text', text: utf8(u.data), encrypted: h.encrypted, expires: u.expires } : { kind: u.kind, name: u.name, mime: u.mime, data: u.data, encrypted: h.encrypted, expires: u.expires };
}
export async function decodeMessage(img: Pixels, password?: string, onStatus?: Status): Promise<DecodeResult> {
  await onStatus?.('Searching for payload');
  const cap = Math.floor(capacityBits(img) / 8);
  if (cap < HEADER_SIZE) throw new PVError('No hidden message detected.');
  const h = parseHeader(extract(img, HEADER_SIZE));
  // Never trust a length read from the file: bound it by what the image can hold.
  if (h.length > cap - HEADER_SIZE || h.length < (h.encrypted ? GCM_TAG : CHECKSUM)) throw new PVError('Invalid payload length.');
  await onStatus?.('Extracting data');
  return openContainer(extract(img, HEADER_SIZE + h.length), password, onStatus);
}
export async function decodePdf(bytes: Uint8Array, password?: string, onStatus?: Status): Promise<DecodeResult> {
  await onStatus?.('Searching for payload');
  return openContainer(await extractFromPdf(bytes), password, onStatus);
}
