/**
 * Opt-in keyed embedding for Impenetrable Mode. The default sequential LSB code is not involved.
 * Layout: a random 16-byte salt in the first 128 usable channels, then 1 or 4 equal regions. Inside each,
 * a password-derived shuffle picks which pixel/channel holds each bit of:
 * index(1) count(1) length(4) sha256-prefix(8) | fragment
 */
import type { Pixels } from '../types';
import { concat, PVError } from '../utils/binaryUtils';
import { PBKDF2_ITERATIONS } from '../utils/constants';

const BOOT = 128, FRAG = 14, MAX_SCATTER_PIXELS = 12_000_000;

function slotsOf(img: Pixels): Uint32Array {
  if (img.width * img.height > MAX_SCATTER_PIXELS) throw new PVError('Scattered embedding supports images up to 12 megapixels.');
  const s = new Uint32Array(img.width * img.height * 3);
  let n = 0;
  for (let p = 0; p < img.data.length; p += 4) if (img.data[p + 3] === 255) { s[n++] = p; s[n++] = p + 1; s[n++] = p + 2; }
  return s.subarray(0, n);
}
async function deriveStreamKey(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password) as BufferSource, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS }, base, { name: 'AES-CTR', length: 256 }, false, ['encrypt']);
}
/** Incremental Fisher-Yates over one region, driven by an AES-CTR keystream with rejection sampling. */
function walker(slots: Uint32Array, key: CryptoKey, region: number, parts: number) {
  const a = slots.slice();
  let done = 0, chunk = 0, i = 0, rnd = new Uint32Array(0);
  return async (count: number) => {
    if (count > a.length) throw new PVError('This content is too large for this image.');
    while (done < count) {
      if (i === rnd.length) {
        const counter = new Uint8Array(16);
        counter[0] = region; counter[1] = parts;
        new DataView(counter.buffer).setUint32(12, chunk++ * 4096);
        rnd = new Uint32Array(await crypto.subtle.encrypt({ name: 'AES-CTR', counter, length: 64 }, key, new Uint8Array(65536)));
        i = 0;
      }
      const m = a.length - done, x = rnd[i++];
      if (x >= 2 ** 32 - (2 ** 32 % m)) continue;
      const j = done + (x % m), t = a[done];
      a[done] = a[j]; a[j] = t; done++;
    }
    return a.subarray(0, count);
  };
}
const write = (d: Uint8ClampedArray, pos: Uint32Array, b: Uint8Array) => pos.forEach((p, i) => { d[p] = (d[p] & 0xfe) | ((b[i >> 3] >> (7 - (i & 7))) & 1); });
const read = (d: Uint8ClampedArray, pos: Uint32Array) => {
  const out = new Uint8Array(pos.length >> 3);
  pos.forEach((p, i) => { out[i >> 3] |= (d[p] & 1) << (7 - (i & 7)); });
  return out;
};
const digest = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)).slice(0, 8);
const regions = (slots: Uint32Array, parts: number) => {
  const size = Math.floor((slots.length - BOOT) / parts);
  return Array.from({ length: parts }, (_, r) => slots.subarray(BOOT + r * size, BOOT + (r + 1) * size));
};

export async function scatter(img: Pixels, bytes: Uint8Array, password: string, parts: 1 | 4): Promise<Pixels> {
  const slots = slotsOf(img), size = Math.ceil(bytes.length / parts);
  if (slots.length <= BOOT || (FRAG + size) * 8 > Math.floor((slots.length - BOOT) / parts)) throw new PVError('This content is too large for this image. Use a larger image or smaller content.');
  const data = new Uint8ClampedArray(img.data), salt = crypto.getRandomValues(new Uint8Array(16));
  write(data, slots.subarray(0, BOOT), salt);
  const key = await deriveStreamKey(password, salt);
  for (const [r, region] of regions(slots, parts).entries()) {
    const frag = bytes.subarray(r * size, (r + 1) * size);
    const head = new Uint8Array(FRAG);
    head.set([r, parts]); new DataView(head.buffer).setUint32(2, frag.length); head.set(await digest(frag), 6);
    const rec = concat(head, frag);
    write(data, await walker(region, key, r, parts)(rec.length * 8), rec);
  }
  return { data, width: img.width, height: img.height };
}

export async function unscatter(img: Pixels, password: string): Promise<Uint8Array> {
  const slots = slotsOf(img);
  const notFound = 'Nothing could be recovered. Check the password and that this is the original PNG.';
  if (slots.length <= BOOT + FRAG * 32) throw new PVError(notFound);
  const key = await deriveStreamKey(password, read(img.data, slots.subarray(0, BOOT)));
  for (const parts of [1, 4]) {
    const out: Uint8Array[] = [];
    for (const [r, region] of regions(slots, parts).entries()) {
      const take = walker(region, key, r, parts);
      const head = read(img.data, await take(FRAG * 8));
      const len = new DataView(head.buffer).getUint32(2);
      let frag: Uint8Array | null = null;
      if (head[0] === r && head[1] === parts && (FRAG + len) * 8 <= region.length) {
        const body = read(img.data, await take((FRAG + len) * 8)).slice(FRAG);
        if ((await digest(body)).every((x, i) => x === head[6 + i])) frag = body;
      }
      if (!frag) {
        if (!out.length) break;
        throw new PVError(`Fragment ${r + 1} of ${parts} is missing or damaged.`);
      }
      out.push(frag);
    }
    if (out.length === parts) return concat(...out);
  }
  throw new PVError(notFound);
}
