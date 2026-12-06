import { useEffect, useState } from 'react';
import { Copy, Download, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { DecodeResult, Pixels } from '../types';
import { decodeMessage, decodePdf } from '../services/decoding';
import { sniff } from '../services/payload';
import { fileToBytes, fileToPixels } from '../services/imageProcessor';
import { PasswordRequired, PVError, userMessage } from '../utils/binaryUtils';
import { MAX_CARRIER_BYTES } from '../utils/constants';
import { fmt, fmtRemaining, tick } from '../utils/imageUtils';
import { isPdf } from '../utils/validation';
import { Dropzone, Err } from './ui';
export default function DecodePanel() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<Pixels | null>(null);
  const [pdf, setPdf] = useState<Uint8Array | null>(null);
  const [src, setSrc] = useState('');
  const [needPw, setNeedPw] = useState(false); const [pw, setPw] = useState('');
  const [res, setRes] = useState<DecodeResult | null>(null); const [hidden, setHidden] = useState(false);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState(''); const [err, setErr] = useState('');
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const busy = !!status;
  const reset = () => { setFile(null); setImg(null); setPdf(null); setSrc(''); setNeedPw(false); setPw(''); setRes(null); setUrl(''); setErr(''); setStatus(''); setHidden(false); };
  async function load(f: File) {
    reset(); setStatus('Reading file');
    try {
      if (f.size > MAX_CARRIER_BYTES) throw new PVError('This file is too large to open (limit 80 MB).');
      if (isPdf(f)) {
        const b = await fileToBytes(f);
        if (sniff(b) !== 'application/pdf') throw new PVError('This PDF could not be read. It may be corrupt.');
        setPdf(b);
      } else { setImg(await fileToPixels(f)); setSrc(URL.createObjectURL(f)); }
      setFile(f);
    } catch (e) { setErr(userMessage(e, 'Could not load file.')); }
    setStatus('');
  }
  async function run() {
    if (!img && !pdf) return;
    setErr(''); setRes(null); setUrl('');
    const st = async (s: string) => { setStatus(s); await tick(); };
    try {
      const r = pdf ? await decodePdf(pdf, needPw ? pw : undefined, st) : await decodeMessage(img!, needPw ? pw : undefined, st);
      if (r.data) setUrl(URL.createObjectURL(new Blob([r.data as BlobPart], { type: r.mime })));
      setRes(r); setHidden(false);
    } catch (e) { if (e instanceof PasswordRequired) setNeedPw(true); else setErr(userMessage(e, 'Extraction failed.')); }
    setStatus('');
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="card space-y-6">
        <Dropzone file={file} onFile={load} onClear={reset} accept="image/png,image/jpeg,image/webp,application/pdf" label="Drop a PNG, JPEG, WebP or PDF here, or browse" />
        {src && <img src={src} alt="Encoded upload" className="max-h-64 w-full rounded-lg object-contain" />}
        <p className="text-sm text-steel">Use the PNG or PDF exactly as it was downloaded. Re-saving an image as JPEG, resizing, screenshotting, or printing or optimising a PDF can destroy the hidden data.</p>
      </div>
      <div className="card space-y-6">
        {needPw && <div><label className="label" htmlFor="dpw">Password</label><input id="dpw" className="field mt-2" aria-label="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} autoComplete="off" /></div>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={!(img || pdf) || busy || (needPw && !pw)} onClick={run}>{busy ? `${status}…` : 'Extract hidden content'}</button>
          <button className="btn" onClick={reset}><RotateCcw size={16} />Clear workspace</button>
        </div>
        {needPw && !res && !err && <p className="text-sm text-steel">This file holds password-protected content. Enter the password to continue.</p>}
        <span className="sr-only" role="status">{busy ? `${status}…` : ''}</span>
        <Err msg={err} />
        {res && (
          <div className="rule space-y-4 pt-6">
            {res.expires && <p className="text-sm text-steel">Valid until {new Date(res.expires).toLocaleString()} · {fmtRemaining(res.expires - Date.now())} remaining</p>}
            {res.kind === 'text' ? (<>
              <p className="label">{res.encrypted ? 'Decrypted message' : 'Message (was not encrypted)'}</p>
              <pre className="whitespace-pre-wrap break-words rounded-lg border border-white/10 p-4 font-sans">{hidden ? '••••••••' : res.text}</pre>
              <div className="flex gap-3">
                <button className="btn" onClick={() => navigator.clipboard.writeText(res.text!)}><Copy size={16} />Copy message</button>
                <button className="btn" onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Show' : 'Hide'}</button>
              </div>
            </>) : (<>
              <p className="label">{res.encrypted ? 'Decrypted' : 'Recovered (was not encrypted)'} {res.kind === 'pdf' ? 'PDF' : res.kind === 'audio' ? 'audio' : 'image'}</p>
              {res.kind === 'audio' && url && <audio controls src={url} aria-label="Recovered audio" onError={() => setErr('This browser cannot play this audio. Use the download button instead.')} className="w-full" />}
              {res.kind === 'image' && url && <img src={url} alt={res.name} className="max-h-64 w-full rounded-lg object-contain" />}
              <p className="break-all text-sm text-steel">{res.name} · {res.mime} · {fmt(res.data!.length)} bytes</p>
              <a className="btn btn-primary" href={url} download={res.name}><Download size={16} />Download {res.name}</a>
            </>)}
          </div>)}
      </div>
    </div>);
}
