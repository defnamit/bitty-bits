import type { Pixels } from '../types';
import { PVError } from '../utils/binaryUtils';
/**
 * Sequential 1-bit LSB. Traversal: pixels in row-major order, channels R,G,B, bits MSB-first.
 * Pixels whose alpha != 255 are skipped by encoder and decoder: canvas premultiplies alpha and
 * can silently alter RGB there, which would corrupt hidden bits. Alpha is never modified.
 */
export function capacityBits(img: Pixels): number {
  let n = 0;
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] === 255) n++;
  return n * 3;
}
export function embed(img: Pixels, bytes: Uint8Array): Pixels {
  const need = bytes.length * 8;
  if (need > capacityBits(img)) throw new PVError(`This content is too large for this image: it needs ${bytes.length.toLocaleString()} bytes but only ${Math.floor(capacityBits(img) / 8).toLocaleString()} fit. Use a larger image or smaller content.`);
  const out = new Uint8ClampedArray(img.data);
  let bit = 0;
  for (let p = 0; p < out.length && bit < need; p += 4) {
    if (out[p + 3] !== 255) continue;
    for (let c = 0; c < 3 && bit < need; c++, bit++) out[p + c] = (out[p + c] & 0xfe) | ((bytes[bit >> 3] >> (7 - (bit & 7))) & 1);
  }
  return { data: out, width: img.width, height: img.height };
}
export function extract(img: Pixels, n: number): Uint8Array {
  const need = n * 8;
  if (need > capacityBits(img)) throw new PVError('Truncated payload.');
  const out = new Uint8Array(n);
  let bit = 0;
  for (let p = 0; p < img.data.length && bit < need; p += 4) {
    if (img.data[p + 3] !== 255) continue;
    for (let c = 0; c < 3 && bit < need; c++, bit++) out[bit >> 3] |= (img.data[p + c] & 1) << (7 - (bit & 7));
  }
  return out;
}
