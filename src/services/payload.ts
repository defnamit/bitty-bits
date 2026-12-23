import type { Kind } from '../types';
import { PVError } from '../utils/binaryUtils';
import { MAX_FILE_BYTES } from '../utils/constants';
/** What is hidden: text or a file, with its original name and MIME type. */
export interface Hidden { kind: Kind; name: string; mime: string; data: Uint8Array }
const KINDS: Kind[] = ['text', 'pdf', 'image'];
const ascii = (b: Uint8Array, s: string, o = 0) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
export function sniff(d: Uint8Array): string | null {
  if (ascii(d, '%PDF-')) return 'application/pdf';
  if (d[0] === 0x89 && ascii(d, 'PNG', 1)) return 'image/png';
  if (d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff) return 'image/jpeg';
  if (ascii(d, 'RIFF') && ascii(d, 'WEBP', 8)) return 'image/webp';
  return null;
}
export const textHidden = (t: string): Hidden => ({ kind: 'text', name: '', mime: 'text/plain', data: new TextEncoder().encode(t) });
export function fileHidden(name: string, data: Uint8Array, want: 'image' | 'pdf'): Hidden {
  const mime = sniff(data);
  if (!(want === 'pdf' ? mime === 'application/pdf' : !!mime && mime.startsWith('image/'))) throw new PVError(want === 'pdf' ? 'That file is not a valid PDF.' : 'That file is not a PNG, JPEG or WebP image.');
  if (data.length > MAX_FILE_BYTES) throw new PVError('That file is larger than the 25 MB limit.');
  return { kind: want, name: name.replace(/[\\/\0]/g, '_').slice(-120) || 'file', mime: mime!, data };
}
const enc = new TextEncoder();
export const envelopeSize = (h: Hidden) => 4 + enc.encode(h.mime).length + enc.encode(h.name).length + h.data.length;
/** kind(1) | mimeLen(1) | mime | nameLen(2) | name | data */
export function pack(h: Hidden): Uint8Array {
  const m = enc.encode(h.mime), n = enc.encode(h.name), o = new Uint8Array(envelopeSize(h));
  o[0] = KINDS.indexOf(h.kind); o[1] = m.length; o.set(m, 2);
  new DataView(o.buffer).setUint16(2 + m.length, n.length);
  o.set(n, 4 + m.length); o.set(h.data, 4 + m.length + n.length);
  return o;
}
export function unpack(b: Uint8Array): Hidden {
  const bad = () => new PVError('The hidden content is damaged.');
  const kind = KINDS[b[0]];
  if (!kind || b.length < 4 || b.length < 4 + b[1]) throw bad();
  const ml = b[1], nl = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint16(2 + ml);
  if (b.length < 4 + ml + nl) throw bad();
  try {
    const dec = new TextDecoder('utf-8', { fatal: true });
    return { kind, mime: dec.decode(b.subarray(2, 2 + ml)), name: dec.decode(b.subarray(4 + ml, 4 + ml + nl)), data: b.slice(4 + ml + nl) };
  } catch { throw bad(); }
}
