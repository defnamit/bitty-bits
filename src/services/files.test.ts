import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import type { Pixels } from '../types';
import { decodeMessage, decodePdf } from './decoding';
import { encodeIntoImage, encodeIntoPdf } from './encoding';
import { fileHidden, textHidden } from './payload';
import { buildContainer, concat, PasswordRequired } from '../utils/binaryUtils';
import { embed } from './steganography';
function makeImg(w = 200, h = 200): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (i * 37 + 11) % 256;
  return { data, width: w, height: h };
}
const makePdf = async (pages = 2) => { const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) d.addPage([300, 200]).drawText(`Carrier page ${i + 1}`); return new Uint8Array(await d.save()); };
const fake = (head: number[], n: number) => { const b = new Uint8Array(n); b.set(head); for (let i = head.length; i < n; i++) b[i] = (i * 31 + 7) % 251; return b; };
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], JPG = [0xff, 0xd8, 0xff, 0xe0];
const same = (a?: Uint8Array, b?: Uint8Array) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
describe('carrier × hidden content', () => {
  it('image carrier hides a PDF', async () => {
    const pdf = await makePdf(1), h = fileHidden('confidential.pdf', pdf, 'pdf');
    const r = await decodeMessage((await encodeIntoImage(makeImg(), h)).pixels);
    expect(r).toMatchObject({ kind: 'pdf', name: 'confidential.pdf', mime: 'application/pdf' }); expect(same(r.data, pdf)).toBe(true);
  });
  it('image carrier hides an image (encrypted)', async () => {
    const jpg = fake(JPG, 3000), h = fileHidden('another_photo.jpg', jpg, 'image');
    const r = await decodeMessage((await encodeIntoImage(makeImg(), h, 'password1')).pixels, 'password1');
    expect(r).toMatchObject({ kind: 'image', name: 'another_photo.jpg', mime: 'image/jpeg', encrypted: true }); expect(same(r.data, jpg)).toBe(true);
  });
  it('image carrier hides text', async () => expect((await decodeMessage((await encodeIntoImage(makeImg(), textHidden('hello 🔐\nworld'))).pixels)).text).toBe('hello 🔐\nworld'));
  it('PDF carrier hides a PDF', async () => {
    const carrier = await makePdf(2), inner = await makePdf(1);
    const { bytes } = await encodeIntoPdf(carrier, fileHidden('document_B.pdf', inner, 'pdf'));
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
    const r = await decodePdf(bytes);
    expect(r).toMatchObject({ kind: 'pdf', name: 'document_B.pdf' }); expect(same(r.data, inner)).toBe(true);
  });
  it('PDF carrier hides an image (encrypted), keeps unicode filename', async () => {
    const png = fake(PNG, 5000), name = 'फोटो résumé.png';
    const { bytes } = await encodeIntoPdf(await makePdf(), fileHidden(name, png, 'image'), 'password1');
    const r = await decodePdf(bytes, 'password1');
    expect(r).toMatchObject({ kind: 'image', name, mime: 'image/png', encrypted: true }); expect(same(r.data, png)).toBe(true);
  });
  it('PDF carrier hides text', async () => expect((await decodePdf((await encodeIntoPdf(await makePdf(), textHidden('exact ✓ message'), 'password1')).bytes, 'password1')).text).toBe('exact ✓ message'));
});
describe('failures', () => {
  it('wrong or missing password (PDF and image)', async () => {
    const { bytes } = await encodeIntoPdf(await makePdf(), textHidden('x'), 'right-pass');
    await expect(decodePdf(bytes, 'wrong-pass')).rejects.toThrow(/Unable to decrypt/);
    await expect(decodePdf(bytes)).rejects.toBeInstanceOf(PasswordRequired);
    const { pixels } = await encodeIntoImage(makeImg(), textHidden('x'), 'right-pass');
    await expect(decodeMessage(pixels, 'wrong-pass')).rejects.toThrow(/Unable to decrypt/);
  });
  it('rejects files whose content does not match their type', () => {
    expect(() => fileHidden('fake.pdf', new TextEncoder().encode('not a pdf'), 'pdf')).toThrow(/not a valid PDF/);
    expect(() => fileHidden('fake.png', new TextEncoder().encode('not an image'), 'image')).toThrow(/not a PNG, JPEG or WebP/);
  });
  it('rejects a payload larger than the image holds', async () => {
    await expect(encodeIntoImage(makeImg(40, 40), fileHidden('big.pdf', await makePdf(8), 'pdf'))).rejects.toThrow(/too large/);
  });
  it('corrupted carrier PDF, PDF without payload, double encoding', async () => {
    await expect(decodePdf(fake([0x25, 0x50, 0x44, 0x46, 0x2d], 200))).rejects.toThrow(/could not be read/);
    await expect(decodePdf(await makePdf())).rejects.toThrow(/No hidden message/);
    const { bytes } = await encodeIntoPdf(await makePdf(), textHidden('a'));
    await expect(encodeIntoPdf(bytes, textHidden('b'))).rejects.toThrow(/already contains/);
  });
  it('still reads version-1 (text-only) images', async () => {
    const plain = new TextEncoder().encode('legacy'), sum = new Uint8Array(await crypto.subtle.digest('SHA-256', plain));
    const c = buildContainer(0, new Uint8Array(16), new Uint8Array(12), concat(plain, sum)); c[4] = 1;
    expect((await decodeMessage(embed(makeImg(), c))).text).toBe('legacy');
  });
});
