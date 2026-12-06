import { PBKDF2_ITERATIONS } from '../utils/constants';
const enc = new TextEncoder();
async function deriveKey(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password) as BufferSource, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encrypt(plain: Uint8Array, password: string, salt: Uint8Array, iv: Uint8Array, aad: Uint8Array) {
  const key = await deriveKey(password, salt);
  return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource, tagLength: 128 }, key, plain as BufferSource));
}
export async function decrypt(cipher: Uint8Array, password: string, salt: Uint8Array, iv: Uint8Array, aad: Uint8Array) {
  const key = await deriveKey(password, salt);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource, tagLength: 128 }, key, cipher as BufferSource));
}
