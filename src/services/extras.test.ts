import { afterEach, describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import type { Kind, Pixels } from '../types';
import { decodeMessage, decodePdf } from './decoding';
import { encodeIntoImage, encodeIntoPdf } from './encoding';
import { clock, fileHidden, pack, textHidden, type Hidden } from './payload';
import { buildContainer, concat, ExpiredError } from '../utils/binaryUtils';
import { embed } from './steganography';
const img = (): Pixels => { const w = 300, d = new Uint8ClampedArray(w * w * 4); for (let i = 0; i < d.length; i++) d[i] = i % 4 === 3 ? 255 : (i * 37 + 11) % 256; return { data: d, width: w, height: w }; };
const pdfDoc = async () => { const d = await PDFDocument.create(); d.addPage([200, 200]).drawText('x'); return new Uint8Array(await d.save()); };
const fake = (head: number[] | string, n = 2000) => { const b = new Uint8Array(n); const h = typeof head === 'string' ? [...head].map((c) => c.charCodeAt(0)) : head; b.set(h); for (let i = h.length; i < n; i++) b[i] = (i * 29 + 5) % 253; return b; };
const WAV = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45];
const same = (a?: Uint8Array, b?: Uint8Array) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const content = async (k: Kind): Promise<Hidden> => k === 'text' ? textHidden('héllo 🔐') : k === 'pdf' ? fileHidden('inner.pdf', await pdfDoc(), 'pdf')
  : k === 'image' ? fileHidden('pic.png', fake([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image') : fileHidden('voice message.wav', fake(WAV), 'audio');
afterEach(() => { clock.now = () => Date.now(); });
describe('all 8 carrier × content combinations (with and without password)', () => {
  for (const carrier of ['image', 'pdf'] as const) for (const kind of ['text', 'pdf', 'image', 'audio'] as Kind[]) for (const pw of [undefined, 'password1']) {
    it(`${carrier} ← ${kind}${pw ? ' (encrypted)' : ''}`, async () => {
      const h = await content(kind);
      const r = carrier === 'image' ? await decodeMessage((await encodeIntoImage(img(), h, pw)).pixels, pw) : await decodePdf((await encodeIntoPdf(await pdfDoc(), h, pw)).bytes, pw);
      expect(r.kind).toBe(kind); expect(r.encrypted).toBe(!!pw);
      if (kind === 'text') expect(r.text).toBe('héllo 🔐'); else { expect(r.name).toBe(h.name); expect(r.mime).toBe(h.mime); expect(same(r.data, h.data)).toBe(true); }
    });
  }
});
describe('expiry', () => {
  const T0 = 1_800_000_000_000;
  it('opens before expiry and reports it; refuses after', async () => {
    clock.now = () => T0;
    const { pixels } = await encodeIntoImage(img(), { ...textHidden('soon gone'), expires: T0 + 36e5 }, 'password1');
    expect((await decodeMessage(pixels, 'password1')).expires).toBe(T0 + 36e5);
    clock.now = () => T0 + 36e5 + 1;
    await expect(decodeMessage(pixels, 'password1')).rejects.toBeInstanceOf(ExpiredError);
    await expect(decodeMessage(pixels, 'password1')).rejects.toThrow(/expired on/);
  });
  it('applies to PDF carriers and unencrypted payloads', async () => {
    clock.now = () => T0;
    const { bytes } = await encodeIntoPdf(await pdfDoc(), { ...(await content('audio')), expires: T0 + 864e5 });
    expect((await decodePdf(bytes)).kind).toBe('audio');
    clock.now = () => T0 + 2 * 864e5;
    await expect(decodePdf(bytes)).rejects.toBeInstanceOf(ExpiredError);
  });
  it('payloads without expiry never expire', async () => {
    const { pixels } = await encodeIntoImage(img(), textHidden('forever'));
    clock.now = () => 9e15; expect((await decodeMessage(pixels)).expires).toBeUndefined();
  });
  it('tampering with the stored expiry is detected', async () => {
    const { pixels } = await encodeIntoImage(img(), { ...textHidden('x'), expires: Date.now() + 36e5 }, 'password1');
    pixels.data[120 * 4] ^= 1; // a bit inside the sealed body
    await expect(decodeMessage(pixels, 'password1')).rejects.toThrow(/Unable to decrypt/);
    const plain = await encodeIntoImage(img(), { ...textHidden('x'), expires: Date.now() + 36e5 });
    plain.pixels.data[120 * 4] ^= 1;
    await expect(decodeMessage(plain.pixels)).rejects.toThrow(/Checksum mismatch|damaged|Invalid/);
  });
});
describe('formats and compatibility', () => {
  it('rejects non-audio files and keeps the extension and name', () => {
    expect(() => fileHidden('song.mp3', new TextEncoder().encode('just text'), 'audio')).toThrow(/not a supported audio/);
    for (const [head, mime] of [['ID3', 'audio/mpeg'], [WAV, 'audio/wav'], [[0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70], 'audio/mp4'], [[0x1a, 0x45, 0xdf, 0xa3], 'audio/webm'], ['OggS', 'audio/ogg']] as [number[] | string, string][])
      expect(fileHidden('clip.x', fake(head, 64), 'audio').mime).toBe(mime);
  });
  it('rejects audio larger than the image holds', async () => {
    await expect(encodeIntoImage(img(), fileHidden('big.wav', fake(WAV, 120_000), 'audio'))).rejects.toThrow(/too large/);
  });
  it('still reads version-2 payloads (no expiry field)', async () => {
    const env = pack(textHidden('from v2')).slice(8), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', env));
    const c = buildContainer(0, new Uint8Array(16), new Uint8Array(12), concat(env, sum)); c[4] = 2;
    expect((await decodeMessage(embed(img(), c))).text).toBe('from v2');
  });
});
