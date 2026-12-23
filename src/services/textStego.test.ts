import { describe, expect, it } from 'vitest';
import { hideInText, mimeFor, readContainer, revealFromText, TEXT_MAX_BYTES } from './textStego';

const PW = 'correct-horse-9';
const carrier = 'Héllo दुनिया 👩‍👩‍👧 می\u200Cخواهم cafe\u0301\u200C';
const file = (name: string, head: number[]) => {
  const data = new Uint8Array(600).map((_, i) => head[i] ?? (i * 31) % 251);
  return { name, mime: mimeFor(name, '', data), data };
};
const flip = (s: string, i: number) => s.slice(0, i) + (s[i] === '\u200B' ? '\u200C' : '\u200B') + s.slice(i + 1);

describe('text steganography', () => {
  it.each([['a.png', [0x89, 0x50, 0x4e, 0x47]], ['a.pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]], ['a.txt', [104, 105]], ['a.mp3', [0x49, 0x44, 0x33]]] as [string, number[]][])('round-trips %s', async (name, head) => {
    const f = file(name, head), out = await hideInText(f, carrier, PW);
    expect(out.startsWith(carrier)).toBe(true);
    expect(out.slice(carrier.length)).toMatch(/^[\u200B\u200C]+$/);
    expect(await revealFromText(out, PW)).toEqual(f);
  });
  it('rejects a wrong password, changed or missing data, and plain text', async () => {
    const out = await hideInText(file('a.txt', [1]), carrier, PW);
    await expect(revealFromText(out, 'wrong-password')).rejects.toThrow('Unable to decrypt');
    await expect(revealFromText(flip(out, out.length - 1), PW)).rejects.toThrow('Unable to decrypt');
    expect(() => readContainer(out.slice(0, -5))).toThrow('incomplete');
    expect(() => readContainer(carrier)).toThrow('No hidden data');
  });
  it('handles the 1 MB limit', async () => {
    const big = { name: 'b.txt', mime: 'text/plain', data: new Uint8Array(TEXT_MAX_BYTES).fill(7) };
    expect((await revealFromText(await hideInText(big, 'hi', PW), PW)).data.length).toBe(TEXT_MAX_BYTES);
    await expect(hideInText({ ...big, data: new Uint8Array(TEXT_MAX_BYTES + 1) }, 'hi', PW)).rejects.toThrow('1 MB');
  }, 30000);
});
