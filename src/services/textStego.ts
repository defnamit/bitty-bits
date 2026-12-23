/** Hides an AES-256-GCM encrypted file in text as zero-width characters. Independent of the image/PDF formats. */
import { concat, PVError } from '../utils/binaryUtils';
import { decrypt, encrypt } from './encryption';
import { sniff } from './payload';

export const TEXT_MAX_BYTES = 1024 * 1024;
export const MIN_PASSWORD = 8;
const ZERO = '\u200B', ONE = '\u200C';
// magic(4) version(1) flags(1) salt(16) iv(12) length(4) | ciphertext+tag
const MAGIC = [0x42, 0x42, 0x54, 0x58], VERSION = 1, HEAD = 38, TAG = 16;
const MAX_CIPHER = TEXT_MAX_BYTES + 1024 + TAG;
export interface TextFile { name: string; mime: string; data: Uint8Array }

export function mimeFor(name: string, type: string, data: Uint8Array): string {
  const known = sniff(data);
  if (known) return known;
  if (/\.txt$/i.test(name) || type === 'text/plain') return 'text/plain';
  const ext = /\.(mp3|wav|ogg|opus|m4a|aac|flac|weba|amr)$/i.exec(name)?.[1].toLowerCase();
  if (/^audio\/[\w.+-]+$/.test(type)) return type;
  if (ext) return `audio/${ext === 'mp3' ? 'mpeg' : ext === 'm4a' ? 'mp4' : ext === 'opus' ? 'ogg' : ext === 'weba' ? 'webm' : ext}`;
  throw new PVError('Use a PNG, JPEG, WebP, PDF, TXT or audio file.');
}

const toZw = (bytes: ArrayLike<number>) => {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i++) for (let b = 7; b >= 0; b--) parts.push((bytes[i] >> b) & 1 ? ONE : ZERO);
  return parts.join('');
};
function readZw(text: string, start: number, count: number): Uint8Array {
  const out = new Uint8Array(count);
  for (let i = 0; i < count * 8; i++) {
    const c = text[start + i];
    if (c !== ZERO && c !== ONE) throw new PVError('The hidden data is incomplete or damaged.');
    if (c === ONE) out[i >> 3] |= 128 >> (i & 7);
  }
  return out;
}

const envelope = (f: TextFile) => {
  const e = new TextEncoder(), m = e.encode(f.mime), n = e.encode(f.name.slice(-120));
  return concat(new Uint8Array([m.length, n.length >> 8, n.length & 255]), m, n, f.data);
};
/** Size of the finished text in UTF-8 bytes. */
export const estimateBytes = (f: TextFile, carrier: string) =>
  new TextEncoder().encode(carrier).length + (HEAD + envelope(f).length + TAG) * 8 * 3;

export async function hideInText(f: TextFile, carrier: string, password: string): Promise<string> {
  if (!carrier.trim()) throw new PVError('Write the visible message first.');
  if (password.length < MIN_PASSWORD) throw new PVError(`Use a password of at least ${MIN_PASSWORD} characters.`);
  if (f.data.length > TEXT_MAX_BYTES) throw new PVError('Files hidden in text are limited to 1 MB.');
  const plain = envelope(f);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(HEAD);
  header.set([...MAGIC, VERSION, 0]); header.set(salt, 6); header.set(iv, 22);
  new DataView(header.buffer).setUint32(34, plain.length + TAG);
  const cipher = await encrypt(plain, password, salt, iv, header);
  return carrier + toZw(concat(header, cipher));
}

/** Finds and validates the hidden container without needing the password. */
export function readContainer(text: string) {
  const start = text.indexOf(toZw(MAGIC));
  if (start < 0) throw new PVError('No hidden data found. The app used to send this text may have removed it.');
  const header = readZw(text, start, HEAD);
  if (header[4] !== VERSION || header[5] !== 0) throw new PVError('Unsupported text payload version.');
  const length = new DataView(header.buffer).getUint32(34);
  if (length < TAG + 3 || length > MAX_CIPHER) throw new PVError('Invalid payload length.');
  return { header, cipher: readZw(text, start + HEAD * 8, length) };
}

export async function revealFromText(text: string, password: string): Promise<TextFile> {
  const { header, cipher } = readContainer(text);
  let p: Uint8Array;
  try { p = await decrypt(cipher, password, header.slice(6, 22), header.slice(22, 34), header); }
  catch { throw new PVError('Unable to decrypt. The password is wrong or the text was modified.'); }
  const m = p[0], n = (p[1] << 8) | p[2], d = new TextDecoder();
  if (3 + m + n > p.length) throw new PVError('The hidden content is damaged.');
  return { mime: d.decode(p.subarray(3, 3 + m)), name: d.decode(p.subarray(3 + m, 3 + m + n)).replace(/[\\/\0]/g, '_') || 'file', data: p.slice(3 + m + n) };
}
