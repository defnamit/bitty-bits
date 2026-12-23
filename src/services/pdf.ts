import type { PDFDocument } from 'pdf-lib';
import { PVError } from '../utils/binaryUtils';
import { MAGIC } from '../utils/constants';
// pdf-lib is large, so it is only fetched when a PDF is actually used.
const lib = () => import('pdf-lib');
async function load(bytes: Uint8Array) {
  const { PDFDocument } = await lib();
  try { return await PDFDocument.load(bytes, { updateMetadata: false }); }
  catch (e) { throw new PVError(/encrypt/i.test(String(e)) ? 'This PDF is password-protected and cannot be used.' : 'This PDF could not be read. It may be corrupt.'); }
}
/** Finds the Bitty Bits container among the PDF's embedded-file streams (identified by its PVLT marker). */
async function find(doc: PDFDocument): Promise<Uint8Array | null> {
  const { PDFName, PDFRawStream, decodePDFRawStream } = await lib();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.get(PDFName.of('Type'))?.toString() !== '/EmbeddedFile') continue;
    try { const d = decodePDFRawStream(obj).decode(); if (MAGIC.every((b, i) => d[i] === b)) return d; } catch { /* not ours */ }
  }
  return null;
}
/** Attaches the container as a standard embedded file. Pages and appearance are untouched; the file is verified by reading it back. */
export async function attachToPdf(carrier: Uint8Array, container: Uint8Array): Promise<Uint8Array> {
  const doc = await load(carrier);
  if (await find(doc)) throw new PVError('This PDF already contains a Bitty Bits payload. Use a different PDF.');
  await doc.attach(container, 'attachment.bin', { mimeType: 'application/octet-stream' });
  const out = await doc.save();
  const back = await find(await load(out));
  if (!back || back.length !== container.length || back.some((b, i) => b !== container[i])) throw new PVError('Verification failed: the payload could not be read back from the new PDF.');
  return out;
}
export async function extractFromPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const c = await find(await load(bytes));
  if (!c) throw new PVError('No hidden message detected.');
  return c;
}
