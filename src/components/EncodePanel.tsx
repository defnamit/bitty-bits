import { useEffect, useState } from 'react';
import { Download, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { Kind, Pixels } from '../types';
import { encodeIntoImage, encodeIntoPdf, payloadSize, usableBytes } from '../services/encoding';
import { fileHidden, sniff, textHidden, type Hidden } from '../services/payload';
import { extract } from '../services/steganography';
import { fileToBytes, fileToPixels, pixelsToPng } from '../services/imageProcessor';
import { PVError } from '../utils/binaryUtils';
import { fmt, tick } from '../utils/imageUtils';
import { isPdf, passwordStrength } from '../utils/validation';
import { Dropzone, Err, Meter } from './ui';
import { intoImage, intoPdf, strongPassword, type ImpOptions } from '../services/impenetrable';
import ImpenetrableFields from './ImpenetrableFields';
import Revealed from './Revealed';
import { TextHide } from './TextPanel';
import { unscatter } from '../services/scatter';
type Out = { url: string; bytes: number; enc: boolean; w: number; h: number; pdf: boolean };
const LABEL: Record<Kind, string> = { text: 'A text message', image: 'Another image', pdf: 'A PDF' };
export default function EncodePanel() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<Pixels | null>(null);
  const [pdf, setPdf] = useState<Uint8Array | null>(null);
  const [src, setSrc] = useState('');
  const [kind, setKind] = useState<Kind>('text');
  const [hfile, setHfile] = useState<File | null>(null);
  const [hid, setHid] = useState<Hidden | null>(null);
  const [msg, setMsg] = useState('');
  const [usePw, setUsePw] = useState(false);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [show, setShow] = useState(false);
  const [status, setStatus] = useState(''); const [err, setErr] = useState('');
  const [out, setOut] = useState<Out | null>(null);
  const [asText, setAsText] = useState(false);
  const [imp, setImp] = useState<ImpOptions | null>(null);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => () => { if (out) URL.revokeObjectURL(out.url); }, [out]);
  const busy = !!status && status !== 'Completed';
  const hidden = kind === 'text' ? (msg ? textHidden(msg) : null) : hid;
  const msgBytes = new TextEncoder().encode(msg).length;
  const usable = img ? usableBytes(img) : 0;
  const need = hidden ? payloadSize(hidden, usePw) : 0;
  const tooBig = !!img && !!hidden && need > usable;
  const strength = passwordStrength(pw);
  const pwOk = imp ? strongPassword(pw) && pw === pw2 && new Date(imp.expiry).getTime() > Date.now() : !usePw || (pw.length >= 8 && pw === pw2);
  const reset = () => { setFile(null); setImg(null); setPdf(null); setSrc(''); setKind('text'); setHfile(null); setHid(null); setMsg(''); setPw(''); setPw2(''); setUsePw(false); setImp(null); setAsText(false); setOut(null); setErr(''); setStatus(''); };
  async function load(f: File) {
    setErr(''); setOut(null); setStatus('Preparing file');
    try {
      setAsText(false);
      if (!isPdf(f) && !f.type.startsWith('image/')) { setImg(null); setPdf(null); setSrc(''); setAsText(true); }
      else if (isPdf(f)) {
        const b = await fileToBytes(f);
        if (sniff(b) !== 'application/pdf') throw new PVError('This PDF could not be read. It may be corrupt.');
        setImg(null); setPdf(b); setSrc('');
      } else { const p = await fileToPixels(f); setPdf(null); setImg(p); setSrc(URL.createObjectURL(f)); }
      setFile(f);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not load file.'); }
    setStatus('');
  }
  async function loadHidden(f: File) {
    setErr(''); setOut(null);
    try { setHid(fileHidden(f.name, await fileToBytes(f), kind as 'image' | 'pdf')); setHfile(f); }
    catch (e) { setHid(null); setHfile(null); setErr(e instanceof Error ? e.message : 'Could not read that file.'); }
  }
  async function run() {
    if (!hidden || !(img || pdf)) return;
    setErr(''); setOut(null);
    const st = async (s: string) => { setStatus(s); await tick(); };
    try {
      let blob: Blob, payloadBytes: number;
      if (img) {
        const r = imp ? await intoImage(img, hidden, pw, imp) : await encodeIntoImage(img, hidden, usePw ? pw : undefined, st);
        setStatus('Generating PNG'); await tick();
        blob = await pixelsToPng(r.pixels); payloadBytes = r.payloadBytes;
        // Read the exported PNG back and confirm the payload survived, so we never hand out a broken file.
        const back = await fileToPixels(new File([blob], 'check.png', { type: 'image/png' }));
        const got = imp?.scatter ? await unscatter(back, pw) : extract(back, r.container.length);
        if (got.some((b, i) => b !== r.container[i])) throw new PVError('Verification failed: the exported PNG did not keep the payload. Try a different image.');
      } else {
        const r = imp ? await intoPdf(pdf!, hidden, pw, imp) : await encodeIntoPdf(pdf!, hidden, usePw ? pw : undefined, st);
        blob = new Blob([r.bytes as BlobPart], { type: 'application/pdf' }); payloadBytes = r.payloadBytes;
      }
      setOut({ url: URL.createObjectURL(blob), bytes: payloadBytes, enc: usePw || !!imp, w: img?.width ?? 0, h: img?.height ?? 0, pdf: !img });
      setStatus('Completed');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Encoding failed.'); setStatus(''); }
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="card space-y-6">
        <Dropzone file={file} onFile={load} onClear={reset} accept="image/png,image/jpeg,image/webp,application/pdf,.txt,audio/*" label="PNG, JPEG, WebP or PDF. TXT and audio can be hidden in text." />
        {file && (
          <div className="flex flex-wrap gap-2">
            {(img || pdf) && <button className={`btn ${asText ? '' : 'btn-primary'}`} aria-pressed={!asText} onClick={() => setAsText(false)}>Hide something inside it</button>}
            <button className={`btn ${asText ? 'btn-primary' : ''}`} aria-pressed={asText} onClick={() => setAsText(true)}>Text encryption: hide it in a message</button>
          </div>)}
        {!asText && (<>
        {file && (
          <div>
            <p className="label">Hide inside this {pdf ? 'PDF' : 'image'}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="tablist">
              {(['text', 'image', 'pdf'] as Kind[]).map((k) => (
                <button key={k} role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setHid(null); setHfile(null); setErr(''); setOut(null); }}
                  className={`rounded-full border border-ivory px-4 py-2 text-sm transition-colors ${kind === k ? 'bg-ivory text-burgundy' : 'hover:bg-ivory/10'}`}>{LABEL[k]}</button>))}
            </div>
          </div>)}
        {kind === 'text' ? (
          <div>
            <label className="label" htmlFor="msg">Secret message</label>
            <textarea id="msg" className="field mt-2 h-36" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Meet me at 6 PM. I have something important to tell you." />
            <p className="mt-2 text-sm text-steel">{fmt([...msg].length)} characters · {fmt(msgBytes)} UTF-8 bytes{img && ` · ${fmt(usable)} bytes available`}</p>
          </div>
        ) : (
          <div>
            <p className="label">{kind === 'pdf' ? 'PDF to hide' : 'Image to hide'}</p>
            <div className="mt-2"><Dropzone key={kind} file={hfile} onFile={loadHidden} onClear={() => { setHfile(null); setHid(null); }}
              accept={kind === 'pdf' ? 'application/pdf' : 'image/png,image/jpeg,image/webp'} label={kind === 'pdf' ? 'Drop the PDF to hide here, or browse' : 'Drop the image to hide here, or browse'} /></div>
            {hid && <p className="mt-2 text-sm text-steel">{hid.name} · {hid.mime} · {fmt(hid.data.length)} bytes{img && ` · ${fmt(usable)} bytes available`}</p>}
          </div>)}
        {img && hidden && <div><Meter used={need} total={usable} />{tooBig && <p className="mt-2 text-sm text-lavender-mist">This is too large for this image: it needs {fmt(need + 38)} bytes and only {fmt(usable + 38)} fit. Use a larger image or smaller content.</p>}</div>}
        {pdf && <p className="text-sm text-steel">PDFs have no fixed capacity: the payload is attached inside the file. Hidden files can be up to 25 MB.</p>}
        </>)}
      </div>
      {asText && file ? <TextHide key={`${file.name}${file.size}${file.lastModified}`} file={file} /> : <div className="card space-y-6">
        <ImpenetrableFields image={!pdf} value={imp} onChange={(v) => { setImp(v); setOut(null); setErr(''); }} />
        <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" disabled={!!imp} checked={usePw || !!imp} onChange={(e) => setUsePw(e.target.checked)} /> Protect with a password</label>
        {usePw || imp ? (
          <div className="space-y-3">
            <div className="relative">
              <input className="field pr-12" type={show ? 'text' : 'password'} placeholder={imp ? '12+ chars: A-z, number, symbol' : 'Password (8+ characters)'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              <button className="absolute right-3 top-3" onClick={() => setShow(!show)} aria-label="Toggle password visibility">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            <input className="field" type={show ? 'text' : 'password'} placeholder="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={`h-1 flex-1 rounded-full ${i < strength ? 'bg-almost-white' : 'bg-graphite'}`} />)}</div>
            {pw2 && pw !== pw2 && <p className="text-sm text-lavender-mist">Passwords do not match.</p>}
          </div>
        ) : <p className="text-sm text-steel">Without a password what you hide is stored readable by anyone who knows to look. The SHA-256 checksum only detects accidental damage, not tampering.</p>}
        <div className="flex flex-wrap gap-3">
          <button className={`btn ${out ? '' : 'btn-primary'}`} disabled={!(img || pdf) || !hidden || busy || !pwOk || tooBig} onClick={run}>{busy ? `${status}…` : 'Hide it'}</button>
          <button className="btn" onClick={reset}><RotateCcw size={16} />Reset</button>
        </div>
        <Err msg={err} />
        {out && (
          <div className="rule space-y-4 pt-6">
            {!out.pdf && <Revealed src={out.url} alt="Encoded" />}
            <p className="text-sm text-steel">{out.pdf ? 'PDF' : `${out.w}×${out.h}px`} · payload {fmt(out.bytes)} bytes · {out.enc ? 'AES-256-GCM encrypted' : 'not encrypted'}. {out.pdf ? 'The PDF pages are unchanged; the payload is attached inside the file and checked by reading it back.' : 'Pixel values were modified at the binary level; no visible distortion is intended, but the pixels are not identical.'}</p>
            <a className="btn btn-primary" href={out.url} download={`bittybits_encoded_${new Date().toISOString().slice(0, 10)}.${out.pdf ? 'pdf' : 'png'}`}><Download size={16} />Download secure {out.pdf ? 'PDF' : 'image'}</a>
          </div>)}
      </div>}
    </div>);
}
