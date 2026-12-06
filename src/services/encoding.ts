import type { EncodeResult, Pixels } from '../types';
import { aadOf, buildContainer, concat } from '../utils/binaryUtils';
import { FLAG_ENCRYPTED, GCM_TAG, CHECKSUM, HEADER_SIZE } from '../utils/constants';
import { encrypt } from './encryption';
import { attachToPdf } from './pdf';
import { envelopeSize, pack, textHidden, type Hidden } from './payload';
import { capacityBits, embed } from './steganography';
type Status = (s: string) => void | Promise<void>;
export const usableBytes = (img: Pixels) => Math.max(0, Math.floor(capacityBits(img) / 8) - HEADER_SIZE);
export const payloadSize = (h: Hidden, encrypted: boolean) => envelopeSize(h) + (encrypted ? GCM_TAG : CHECKSUM);
/** Pack, then encrypt (with a password) or checksum (without), then add the PVLT header. */
export async function seal(h: Hidden, password?: string, onStatus?: Status) {
  const plain = pack(h);
  let flags = 0, salt = new Uint8Array(16), iv = new Uint8Array(12), body: Uint8Array;
  if (password) {
    flags = FLAG_ENCRYPTED;
    salt = crypto.getRandomValues(new Uint8Array(16));
    iv = crypto.getRandomValues(new Uint8Array(12));
    await onStatus?.('Encrypting');
    body = await encrypt(plain, password, salt, iv, aadOf(flags));
  } else body = concat(plain, new Uint8Array(await crypto.subtle.digest('SHA-256', plain as BufferSource)));
  return { container: buildContainer(flags, salt, iv, body), payloadBytes: body.length };
}
export async function encodeIntoImage(img: Pixels, h: Hidden, password?: string, onStatus?: Status): Promise<EncodeResult> {
  const { container, payloadBytes } = await seal(h, password, onStatus);
  await onStatus?.('Embedding payload');
  return { pixels: embed(img, container), payloadBytes, container };
}
export async function encodeIntoPdf(pdf: Uint8Array, h: Hidden, password?: string, onStatus?: Status) {
  const { container, payloadBytes } = await seal(h, password, onStatus);
  await onStatus?.('Embedding payload');
  return { bytes: await attachToPdf(pdf, container), payloadBytes };
}
export const encodeMessage = (img: Pixels, text: string, password?: string, onStatus?: Status) => encodeIntoImage(img, textHidden(text), password, onStatus);
