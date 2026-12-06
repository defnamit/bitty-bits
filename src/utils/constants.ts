export const MAGIC = new Uint8Array([0x50, 0x56, 0x4c, 0x54]); // "PVLT"
export const VERSION = 3; // v1 (text only) and v2 (no expiry) are still readable
export const FLAG_ENCRYPTED = 1;
// magic(4) version(1) flags(1) salt(16) iv(12) length(4, big-endian)
export const HEADER_SIZE = 38;
export const GCM_TAG = 16;
export const CHECKSUM = 32;
export const PBKDF2_ITERATIONS = 600_000;
export const MAX_PIXELS = 50_000_000;
export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
export const MAX_CARRIER_BYTES = 80 * 1024 * 1024;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const BAD_PASSWORD = 'Unable to decrypt message. The password may be incorrect or the image may have been modified.';
