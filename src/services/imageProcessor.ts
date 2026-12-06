import type { Pixels } from '../types';
import { MAX_PIXELS } from '../utils/constants';
import { PVError } from '../utils/binaryUtils';
import { validateFileType } from '../utils/validation';
export async function fileToPixels(file: File): Promise<Pixels> {
  validateFileType(file.type);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
  catch { throw new PVError('This image could not be read. It may be corrupt.'); }
  try {
    if (bmp.width * bmp.height > MAX_PIXELS) throw new PVError('Image is too large to process in the browser.');
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height);
    return { data: d.data, width: d.width, height: d.height };
  } finally { bmp.close(); }
}
export const fileToBytes = async (f: File) => new Uint8Array(await f.arrayBuffer());
export function pixelsToPng(p: Pixels): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = p.width; c.height = p.height;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new PVError('PNG export failed.'))), 'image/png'));
}
