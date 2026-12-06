import type { Kind } from '../types';
import { PVError } from '../utils/binaryUtils';
import { MAX_FILE_BYTES } from '../utils/constants';
/** What is hidden: text or a file, with its original name and MIME type. */
export interface Hidden { kind: Kind; name: string; mime: string; data: Uint8Array; expires?: number }
const KINDS: Kind[] = ['text', 'pdf', 'image', 'audio'];
/** Overridable clock so expiry can be tested. */
export const clock = { now: () => Date.now() };
const ascii = (b: Uint8Array, s: string, o = 0) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
export function sniff(d: Uint8Array): string | null {
  if (ascii(d, '%PDF-')) return 'application/pdf';
  if (d[0] === 0x89 && ascii(d, 'PNG', 1)) return 'image/png';
  if (d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff) return 'image/jpeg';
  if (ascii(d, 'RIFF') && ascii(d, 'WEBP', 8)) return 'image/webp';
  if (ascii(d, 'ID3') || (d[0] === 0xff && (d[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (ascii(d, 'RIFF') && ascii(d, 'WAVE', 8)) return 'audio/wav';
  if (ascii(d, 'ftyp', 4)) return 'audio/mp4';
  if (d[0] === 0x1a && d[1] === 0x45 && d[2] === 0xdf && d[3] === 0xa3) return 'audio/webm';
  if (ascii(d, 'OggS')) return 'audio/ogg';
  return null;
}
export const textHidden = (t: string): Hidden => ({ kind: 'text', name: '', mime: 'text/plain', data: new TextEncoder().encode(t) });
export function fileHidden(name: string, data: Uint8Array, want: 'image' | 'pdf' | 'audio'): Hidden {
  const mime = sniff(data);
  if (!(want === 'pdf' ? mime === 'application/pdf' : !!mime && mime.startsWith(want + '/'))) throw new PVError(want === 'pdf' ? 'That file is not a valid PDF.' : want === 'audio' ? 'That file is not a supported audio file (MP3, WAV, M4A, WebM or OGG).' : 'That file is not a PNG, JPEG or WebP image.');
  if (data.length > MAX_FILE_BYTES) throw new PVError('That file is larger than the 25 MB limit.');
  return { kind: want, name: name.replace(/[\\/\0]/g, '_').slice(-120) || 'file', mime: mime!, data };
}
const enc = new TextEncoder();
export const envelopeSize = (h: Hidden) => 12 + enc.encode(h.mime).length + enc.encode(h.name).length + h.data.length;
/** expires(8, ms since epoch, 0 = never) | kind(1) | mimeLen(1) | mime | nameLen(2) | name | data. Sits inside the encrypted/checksummed body. */
export function pack(h: Hidden): Uint8Array {
  const m = enc.encode(h.mime), n = enc.encode(h.name), o = new Uint8Array(envelopeSize(h));
  const dv = new DataView(o.buffer); dv.setBigUint64(0, BigInt(Math.floor(h.expires ?? 0)));
  o[8] = KINDS.indexOf(h.kind); o[9] = m.length; o.set(m, 10);
  dv.setUint16(10 + m.length, n.length);
  o.set(n, 12 + m.length); o.set(h.data, 12 + m.length + n.length);
  return o;
}
export function unpack(raw: Uint8Array, version = 3): Hidden {
  const bad = () => new PVError('The hidden content is damaged.');
  const dv0 = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (version >= 3 && raw.length < 8) throw bad();
  const expires = version >= 3 ? Number(dv0.getBigUint64(0)) : 0;
  const b = version >= 3 ? raw.subarray(8) : raw;
  const kind = KINDS[b[0]];
  if (!kind || b.length < 4 || b.length < 4 + b[1]) throw bad();
  const ml = b[1], nl = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint16(2 + ml);
  if (b.length < 4 + ml + nl) throw bad();
  try {
    const dec = new TextDecoder('utf-8', { fatal: true });
    return { kind, mime: dec.decode(b.subarray(2, 2 + ml)), name: dec.decode(b.subarray(4 + ml, 4 + ml + nl)), data: b.slice(4 + ml + nl), expires: expires || undefined };
  } catch { throw bad(); }
}
