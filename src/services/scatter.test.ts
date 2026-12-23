import { describe, expect, it } from 'vitest';
import { intoImage, open } from './impenetrable';
import { textHidden } from './payload';
import { scatter, unscatter } from './scatter';
import { extract } from './steganography';

const PW = 'Str0ng-Passw0rd!';
const img = () => ({ data: new Uint8ClampedArray(200 * 200 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256)), width: 200, height: 200 });
const bytes = new Uint8Array(1000).map((_, i) => (i * 31) % 251);

describe('scattered embedding', () => {
  it.each([1, 4] as const)('round-trips in %i part(s), away from sequential positions', async (n) => {
    const out = await scatter(img(), bytes, PW, n);
    expect(await unscatter(out, PW)).toEqual(bytes);
    expect(extract(out, 1016).slice(16)).not.toEqual(bytes);
    await expect(unscatter(out, PW + 'x')).rejects.toThrow('Nothing could be recovered');
  });
  it('names a damaged fragment', async () => {
    const out = await scatter(img(), bytes, PW, 4);
    for (let i = Math.floor(out.data.length * 0.76); i < out.data.length; i++) if (i % 4 !== 3) out.data[i] ^= 1;
    await expect(unscatter(out, PW)).rejects.toThrow('Fragment 4 of 4');
  });
  it('works with Impenetrable Mode', async () => {
    const r = await intoImage(img(), textHidden('hi'), PW, { expiry: '2099-01-01T00:00', ids: false, sender: '', recipient: '', scatter: true, split: true });
    expect((await open(await unscatter(r.pixels, PW), PW)).result.text).toBe('hi');
  });
});
