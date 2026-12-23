import { useEffect, useState } from 'react';
import { Copy, Download, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { DecodeResult, Pixels } from '../types';
import { decodeMessage, decodePdf } from '../services/decoding';
import { sniff } from '../services/payload';
import { fileToBytes, fileToPixels } from '../services/imageProcessor';
import { PasswordRequired, PVError } from '../utils/binaryUtils';
import { fmt, tick } from '../utils/imageUtils';
import { isPdf } from '../utils/validation';
import { Dropzone, Err } from './ui';
import Revealed from './Revealed';
import { fromImage, fromPdf, open as openImp, type ImpMeta } from '../services/impenetrable';
import { unscatter } from '../services/scatter';
export default function DecodePanel() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<Pixels | null>(null);
  const [pdf, setPdf] = useState<Uint8Array | null>(null);
  const [src, setSrc] = useState('');
  const [needPw, setNeedPw] = useState(false); const [pw, setPw] = useState('');
  const [res, setRes] = useState<DecodeResult | null>(null); const [hidden, setHidden] = useState(false);
  const [url, setUrl] = useState('');
  const [meta, setMeta] = useState<ImpMeta | null>(null);
  const [scattered, setScattered] = useState(false);
  const [status, setStatus] = useState(''); const [err, setErr] = useState('');
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const busy = !!status;
  const reset = () => { setFile(null); setImg(null); setPdf(null); setSrc(''); setNeedPw(false); setPw(''); setRes(null); setUrl(''); setMeta(null); setScattered(false); setErr(''); setStatus(''); setHidden(false); };
  async function load(f: File) {
    reset(); setStatus('Reading file');
    try {
      if (isPdf(f)) {
        const b = await fileToBytes(f);
        if (sniff(b) !== 'application/pdf') throw new PVError('This PDF could not be read. It may be corrupt.');
        setPdf(b);
      } else { setImg(await fileToPixels(f)); setSrc(URL.createObjectURL(f)); }
      setFile(f);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not load file.'); }
    setStatus('');
  }
  async function run() {
    if (!img && !pdf) return;
    setErr(''); setRes(null); setUrl(''); setMeta(null);
    const st = async (s: string) => { setStatus(s); await tick(); };
    try {
      if (scattered) await st('Searching for payload');
      const box = pdf ? await fromPdf(pdf) : scattered ? await unscatter(img!, pw) : fromImage(img!);
      const imp = box ? await openImp(box, needPw ? pw : undefined) : null;
      if (imp) setMeta(imp.meta);
      const r = imp ? imp.result : pdf ? await decodePdf(pdf, needPw ? pw : undefined, st) : await decodeMessage(img!, needPw ? pw : undefined, st);
      if (r.data) setUrl(URL.createObjectURL(new Blob([r.data as BlobPart], { type: r.mime })));
      setRes(r); setHidden(false);
    } catch (e) { if (e instanceof PasswordRequired) setNeedPw(true); else setErr(e instanceof Error ? e.message : 'Extraction failed.'); }
    setStatus('');
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="card space-y-6">
        <Dropzone file={file} onFile={load} onClear={reset} accept="image/png,image/jpeg,image/webp,application/pdf" label="Drop a PNG, JPEG, WebP or PDF here, or browse" />
        <p className="text-sm text-steel">Use the PNG or PDF exactly as it was downloaded. Re-saving an image as JPEG, resizing, screenshotting, or printing or optimising a PDF can destroy the hidden data.</p>
      </div>
      <div className="card space-y-6">
        {img && <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={scattered} onChange={(e) => { setScattered(e.target.checked); setNeedPw(e.target.checked); setErr(''); setRes(null); }} /> This image used scattered embedding</label>}
        {needPw && <div><label className="label" htmlFor="dpw">Password</label><input id="dpw" className="field mt-2" type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} autoComplete="off" /></div>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={!(img || pdf) || busy || (needPw && !pw)} onClick={run}>{busy ? `${status}…` : 'Extract hidden content'}</button>
          <button className="btn" onClick={reset}><RotateCcw size={16} />Clear workspace</button>
        </div>
        {needPw && !res && !err && <p className="text-sm text-steel">This file holds password-protected content. Enter the password to continue.</p>}
        <Err msg={err} />
        {res && (
          <div className="rule space-y-4 pt-6">
            {meta && <p className="break-words text-sm text-steel">Created {new Date(meta.created).toLocaleString()} · expires {new Date(meta.expires).toLocaleString()}{meta.sender && ` · from ${meta.sender}`}{meta.recipient && ` · to ${meta.recipient}`}</p>}
            {res.kind === 'text' ? (<>
              <p className="label">{res.encrypted ? 'Decrypted message' : 'Message (was not encrypted)'}</p>
              <pre className="whitespace-pre-wrap break-words rounded-lg border border-white/10 p-4 font-sans">{hidden ? '••••••••' : res.text}</pre>
              <div className="flex gap-3">
                <button className="btn" onClick={() => navigator.clipboard.writeText(res.text!)}><Copy size={16} />Copy message</button>
                <button className="btn" onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Show' : 'Hide'}</button>
              </div>
            </>) : (<>
              <p className="label">{res.encrypted ? 'Decrypted' : 'Recovered (was not encrypted)'} {res.kind === 'pdf' ? 'PDF' : 'image'}</p>
              {res.kind === 'image' && url && <Revealed src={url} alt="Recovered" />}
              <p className="break-all text-sm text-steel">{res.name} · {res.mime} · {fmt(res.data!.length)} bytes</p>
              <a className="btn btn-primary" href={url} download={res.name}><Download size={16} />Download {res.name}</a>
            </>)}
          </div>)}
      </div>
    </div>);
}
