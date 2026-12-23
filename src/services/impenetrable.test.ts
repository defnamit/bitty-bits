import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { decodeMessage } from './decoding';
import { fromImage, fromPdf, intoImage, intoPdf, open, seal } from './impenetrable';
import { textHidden } from './payload';

const PW = 'Str0ng-Passw0rd!';
const o = { expiry: '2099-01-01T00:00', ids: true, sender: 'alice', recipient: 'bob' };
const img = () => ({ data: new Uint8ClampedArray(200 * 200 * 4).fill(255), width: 200, height: 200 });

describe('impenetrable mode', () => {
  it('round-trips through image and PDF carriers', async () => {
    const d = await PDFDocument.create(); d.addPage();
    const a = await intoImage(img(), textHidden('hi'), PW, o);
    const b = await intoPdf(new Uint8Array(await d.save()), textHidden('hi'), PW, o);
    for (const c of [fromImage(a.pixels)!, (await fromPdf(b.bytes))!]) {
      const r = await open(c, PW);
      expect(r.result.text).toBe('hi');
      expect(r.meta).toMatchObject({ sender: 'alice', recipient: 'bob' });
    }
    await expect(decodeMessage(a.pixels, PW)).rejects.toThrow('No hidden message');
  });
  it('enforces password, expiry and integrity', async () => {
    await expect(seal(textHidden('x'), 'password', o)).rejects.toThrow('12+');
    await expect(seal(textHidden('x'), PW, { ...o, expiry: '' })).rejects.toThrow('future');
    const c = await seal(textHidden('x'), PW, o);
    await expect(open(c)).rejects.toThrow('password-protected');
    await expect(open(c, PW + 'x')).rejects.toThrow('Unable to decrypt');
    await expect(open(c, PW, Date.parse('2100-01-01'))).rejects.toThrow('expired');
    c[c.length - 1] ^= 1;
    await expect(open(c, PW)).rejects.toThrow('Unable to decrypt');
  });
});
