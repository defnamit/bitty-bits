import { useEffect, useMemo, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { estimateBytes, hideInText, mimeFor, revealFromText, MIN_PASSWORD, TEXT_MAX_BYTES, type TextFile } from '../services/textStego';
import { fileToBytes } from '../services/imageProcessor';
import { fmt, tick } from '../utils/imageUtils';
import { Err } from './ui';
import Revealed from './Revealed';

const msgOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
function useUrl(data: BlobPart | null, type: string) {
  const url = useMemo(() => (data === null ? '' : URL.createObjectURL(new Blob([data], { type }))), [data, type]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

export function TextHide({ file }: { file: File }) {
  const [hidden, setHidden] = useState<TextFile | null>(null);
  const [carrier, setCarrier] = useState('');
  const [pw, setPw] = useState('');
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [note, setNote] = useState('');
  const url = useUrl(out, 'text/plain;charset=utf-8');
  const changed = () => { setOut(null); setErr(''); setNote(''); };
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (file.size > TEXT_MAX_BYTES) throw new Error('Files hidden in text are limited to 1 MB.');
        const data = await fileToBytes(file);
        if (live) setHidden({ name: file.name, mime: mimeFor(file.name, file.type, data), data });
      } catch (e) { if (live) setErr(msgOf(e)); }
    })();
    return () => { live = false; };
  }, [file]);
  async function run() {
    changed(); setBusy(true); await tick();
    try { setOut(await hideInText(hidden!, carrier, pw)); setNote('Encrypted and hidden.'); } catch (e) { setErr(msgOf(e)); }
    setBusy(false);
  }
  const copy = () => navigator.clipboard.writeText(out!).then(() => setNote('Copied.'), () => setErr('Copy failed. Download the text instead.'));
  return (
    <div className="card space-y-6">
      <div><label className="label" htmlFor="tc">Visible message</label><textarea id="tc" className="field mt-2" rows={4} value={carrier} onChange={(e) => { setCarrier(e.target.value); changed(); }} /></div>
      <div><label className="label" htmlFor="tp">Password ({MIN_PASSWORD}+ characters)</label><input id="tp" className="field mt-2" type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); changed(); }} /></div>
      {hidden && <p className="text-sm text-steel">Estimated output: {fmt(estimateBytes(hidden, carrier))} bytes</p>}
      <button className="btn btn-primary" disabled={!hidden || !carrier.trim() || pw.length < MIN_PASSWORD || busy} onClick={run}>{busy ? 'Encrypting…' : 'Encrypt into text'}</button>
      <Err msg={err} />
      {note && <p role="status" className="text-sm">{note}</p>}
      {out && (<div className="space-y-4">
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-white/10 p-4 font-sans">{carrier}</pre>
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={copy}><Copy size={16} />Copy text</button>
          <a className="btn" href={url} download="message.txt"><Download size={16} />Download text</a>
        </div>
        <p className="text-sm text-steel">Some chat apps and editors strip invisible characters, so sending the .txt file is safer. Tools can detect that hidden characters are present.</p>
      </div>)}
    </div>
  );
}

export function TextReveal() {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [pw, setPw] = useState('');
  const [res, setRes] = useState<TextFile | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const url = useUrl((res?.data as BlobPart) ?? null, res?.mime ?? '');
  const set = (t: string, name = '') => { setText(t); setFileName(name); setRes(null); setErr(''); };
  async function load(f: File) {
    if (f.size > 30 * TEXT_MAX_BYTES) { set(''); setErr('That text file is too large.'); return; }
    try { set(await f.text(), f.name); } catch { setErr('Could not read that file.'); }
  }
  async function run() {
    setErr(''); setRes(null); setBusy(true); await tick();
    try { setRes(await revealFromText(text, pw)); } catch (e) { setErr(msgOf(e)); }
    setBusy(false);
  }
  return (
    <div className="card space-y-6">
      {fileName
        ? <div className="flex justify-between gap-3 text-sm"><span className="truncate">{fileName}</span><button onClick={() => set('')}>Remove</button></div>
        : <div><label className="label" htmlFor="rt">Paste encoded text</label><textarea id="rt" className="field mt-2" rows={4} value={text} onChange={(e) => set(e.target.value)} /></div>}
      <label className="btn">Upload a .txt file<input type="file" accept=".txt,text/plain" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} /></label>
      <div><label className="label" htmlFor="rp">Password</label><input id="rp" className="field mt-2" type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <button className="btn btn-primary" disabled={!text || !pw || busy} onClick={run}>{busy ? 'Decrypting…' : 'Decrypt'}</button>
      <Err msg={err} />
      {res && (<div className="rule space-y-4 pt-6">
        <p className="break-all text-sm">{res.name} · {res.mime} · {fmt(res.data.length)} bytes</p>
        {res.mime.startsWith('image/') && <Revealed src={url} alt={res.name} />}
        {res.mime.startsWith('audio/') && <audio controls src={url} className="w-full" />}
        {res.mime === 'text/plain' && <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-sans">{new TextDecoder().decode(res.data.subarray(0, 5000))}</pre>}
        <a className="btn btn-primary" href={url} download={res.name}><Download size={16} />Download original file</a>
      </div>)}
    </div>
  );
}

