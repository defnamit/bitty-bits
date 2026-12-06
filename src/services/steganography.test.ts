import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import type { Pixels } from '../types';
import { encodeMessage } from './encoding';
import { decodeMessage } from './decoding';
import { embed } from './steganography';
import { buildContainer, PasswordRequired } from '../utils/binaryUtils';
import { validateFileType } from '../utils/validation';
function makeImg(w = 64, h = 64): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (i * 37 + 11) % 256;
  return { data, width: w, height: h };
}
const roundTrip = async (m: string, pw?: string) => decodeMessage((await encodeMessage(makeImg(), m, pw)).pixels, pw);
describe('Bitty bits', () => {
  it('short English', async () => expect((await roundTrip('Meet me at 6 PM.')).text).toBe('Meet me at 6 PM.'));
  it('multiline', async () => expect((await roundTrip('a\nb\r\nc')).text).toBe('a\nb\r\nc'));
  it('unicode + emoji', async () => expect((await roundTrip('héllo 世界 🔐👍🏽')).text).toBe('héllo 世界 🔐👍🏽'));
  it('encrypted round-trip', async () => { const r = await roundTrip('secret 🔐', 'correct horse'); expect(r).toMatchObject({ text: 'secret 🔐', encrypted: true }); });
  it('rejects wrong password', async () => {
    const { pixels } = await encodeMessage(makeImg(), 'secret', 'right-password');
    await expect(decodeMessage(pixels, 'wrong-password')).rejects.toThrow(/Unable to decrypt/);
    await expect(decodeMessage(pixels)).rejects.toBeInstanceOf(PasswordRequired);
  });
  it('rejects unsupported format', () => expect(() => validateFileType('image/gif')).toThrow(/Unsupported/));
  it('rejects oversize message', async () => expect(encodeMessage(makeImg(), 'x'.repeat(5000))).rejects.toThrow(/too large/));
  it('detects image without message', async () => expect(decodeMessage(makeImg())).rejects.toThrow(/No hidden message/));
  it('detects tampered encrypted payload', async () => {
    const { pixels } = await encodeMessage(makeImg(), 'tamper me please', 'password1');
    pixels.data[150 * 4] ^= 1;
    await expect(decodeMessage(pixels, 'password1')).rejects.toThrow(/Unable to decrypt/);
  });
  it('detects corrupted unencrypted payload', async () => {
    const { pixels } = await encodeMessage(makeImg(), 'tamper me please');
    pixels.data[150 * 4] ^= 1;
    await expect(decodeMessage(pixels)).rejects.toThrow(/Checksum mismatch/);
  });
  it('keeps alpha, dimensions and original unchanged; skips transparent pixels', async () => {
    const img = makeImg(); for (let i = 0; i < 50; i++) img.data[i * 4 + 3] = 128;
    const before = new Uint8ClampedArray(img.data);
    const { pixels } = await encodeMessage(img, 'alpha test');
    expect(img.data).toEqual(before);
    expect([pixels.width, pixels.height]).toEqual([64, 64]);
    for (let i = 3; i < before.length; i += 4) expect(pixels.data[i]).toBe(before[i]);
    expect((await decodeMessage(pixels)).text).toBe('alpha test');
  });
  it('bounds-checks malicious payload length', async () => {
    const bytes = buildContainer(0, new Uint8Array(16), new Uint8Array(12), new Uint8Array(40));
    bytes.set([0xff, 0xff, 0xff, 0xff], 34);
    await expect(decodeMessage(embed(makeImg(), bytes))).rejects.toThrow(/Invalid payload length/);
  });
  it('survives real PNG export and re-import', async () => {
    const { pixels } = await encodeMessage(makeImg(), 'png trip 🔐', 'password1');
    const png = new PNG({ width: 64, height: 64 }); png.data = Buffer.from(pixels.data);
    const back = PNG.sync.read(PNG.sync.write(png));
    const img: Pixels = { data: new Uint8ClampedArray(back.data), width: back.width, height: back.height };
    expect((await decodeMessage(img, 'password1')).text).toBe('png trip 🔐');
  });
});
