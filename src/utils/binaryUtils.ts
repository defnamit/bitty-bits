import { FLAG_ENCRYPTED, HEADER_SIZE, MAGIC, VERSION } from './constants';
export class PVError extends Error {}
/** Only our own messages reach the user; anything unexpected becomes a generic line (never a stack trace or content). */
export const userMessage = (e: unknown, fallback: string) => (e instanceof PVError ? e.message : fallback);
export class PasswordRequired extends PVError {}
export class ExpiredError extends PVError {
  constructor(public expires: number) { super(`This content expired on ${new Date(expires).toLocaleString()}. Bitty bits will not reveal it.`); }
}
export const concat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of p) { o.set(a, i); i += a.length; } return o; };
/** Header bytes authenticated by AES-GCM as additional data. */
export const aadOf = (flags: number, version = VERSION) => new Uint8Array([...MAGIC, version, flags]);
export function buildContainer(flags: number, salt: Uint8Array, iv: Uint8Array, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(HEADER_SIZE + body.length);
  out.set(aadOf(flags), 0); out.set(salt, 6); out.set(iv, 22);
  new DataView(out.buffer).setUint32(34, body.length, false);
  out.set(body, HEADER_SIZE);
  return out;
}
export function parseHeader(h: Uint8Array) {
  if (h.length < HEADER_SIZE || MAGIC.some((b, i) => h[i] !== b)) throw new PVError('No hidden message detected.');
  if (h[4] < 1 || h[4] > VERSION) throw new PVError('Unsupported payload version.');
  const flags = h[5];
  if (flags & ~FLAG_ENCRYPTED) throw new PVError('Invalid header flags.');
  const length = new DataView(h.buffer, h.byteOffset, h.byteLength).getUint32(34, false);
  return { version: h[4], flags, salt: h.slice(6, 22), iv: h.slice(22, 34), length, encrypted: !!(flags & FLAG_ENCRYPTED) };
}
