import { ACCEPTED_TYPES } from './constants';
import { PVError } from './binaryUtils';
export function validateFileType(type: string) {
  if (!ACCEPTED_TYPES.includes(type)) throw new PVError('Unsupported file type. Use a PNG, JPEG, WebP or PDF file.');
}
export const isPdf = (f: File) => f.type === 'application/pdf' || (!f.type && /\.pdf$/i.test(f.name));
export function passwordStrength(p: string): number {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
