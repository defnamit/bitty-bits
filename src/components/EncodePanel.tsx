import { useEffect, useRef, useState } from 'react';
import { Download, Eye, EyeOff, Mic, RotateCcw, Square } from 'lucide-react';
import type { Kind, Pixels } from '../types';
import { encodeIntoImage, encodeIntoPdf, payloadSize, usableBytes } from '../services/encoding';
import { fileHidden, sniff, textHidden, type Hidden } from '../services/payload';
import { extract } from '../services/steganography';
import { fileToBytes, fileToPixels, pixelsToPng } from '../services/imageProcessor';
import { PVError, userMessage } from '../utils/binaryUtils';
import { MAX_CARRIER_BYTES } from '../utils/constants';
import { fmt, tick } from '../utils/imageUtils';
import { isPdf, passwordStrength } from '../utils/validation';
import { Dropzone, Err, Meter } from './ui';
type Out = { url: string; bytes: number; enc: boolean; w: number; h: number; pdf: boolean; exp?: number };
const LABEL: Record<Kind, string> = { text: 'A text message', image: 'Another image', pdf: 'A PDF', audio: 'Audio / voice message' };
const ACCEPT: Record<string, string> = { pdf: 'application/pdf', image: 'image/png,image/jpeg,image/webp', audio: 'audio/*,.mp3,.wav,.m4a,.webm,.ogg' };
const DROP: Record<string, string> = { pdf: 'Drop the PDF to hide here, or browse', image: 'Drop the image to hide here, or browse', audio: 'Drop the audio file to hide here, or browse' };
const REC_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const DAY = 864e5;
const EXP: [string, string, number][] = [['none', 'No expiration', 0], ['1h', '1 hour', 36e5], ['24h', '24 hours', DAY], ['7d', '7 days', 7 * DAY], ['30d', '30 days', 30 * DAY], ['custom', 'Custom date and time', 0]];
const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
  const [exp, setExp] = useState('none'); const [custom, setCustom] = useState('');
  const mr = useRef<MediaRecorder | null>(null), chunks = useRef<Blob[]>([]), timer = useRef(0), keep = useRef(true);
  const [recording, setRecording] = useState(false), [secs, setSecs] = useState(0), [previewUrl, setPreviewUrl] = useState('');
  // Always release the microphone: when recording ends, is cancelled, or the panel goes away.
  const release = () => { clearInterval(timer.current); mr.current?.stream.getTracks().forEach((t) => t.stop()); mr.current = null; setRecording(false); };
  useEffect(() => () => { clearInterval(timer.current); mr.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => {
    if (kind !== 'audio' || !hid) { setPreviewUrl(''); return; }
    const u = URL.createObjectURL(new Blob([hid.data as BlobPart], { type: hid.mime }));
    setPreviewUrl(u); return () => URL.revokeObjectURL(u);
  }, [hid, kind]);
  async function startRec() {
    setErr(''); setOut(null);
    const type = typeof MediaRecorder === 'undefined' ? undefined : REC_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    if (!navigator.mediaDevices?.getUserMedia || !type) { setErr('Recording needs a supported browser and a secure (HTTPS) connection. Upload an audio file instead.'); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { setErr((e as DOMException).name === 'NotAllowedError' ? 'Microphone access was denied. Allow it in your browser settings, or upload an audio file instead.' : 'No microphone could be used. Upload an audio file instead.'); return; }
    const rec = new MediaRecorder(stream, { mimeType: type }), mime = type.split(';')[0];
    mr.current = rec; chunks.current = []; keep.current = true;
    rec.onerror = () => { release(); setErr('Recording failed. Try again, or upload an audio file instead.'); };
    rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
    rec.onstop = async () => {
      const ok = keep.current; release();
      if (!ok) return;
      try {
        const f = new File([new Blob(chunks.current, { type: mime })], `voice-message.${mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'}`, { type: mime });
        setHid(fileHidden(f.name, await fileToBytes(f), 'audio')); setHfile(f);
      } catch (e) { setErr(userMessage(e, 'The recording could not be used.')); }
    };
    rec.start(); setSecs(0); setRecording(true);
    timer.current = window.setInterval(() => setSecs((s) => s + 1), 1000);
  }
  function stopRec(save: boolean) { keep.current = save; if (mr.current?.state === 'recording') mr.current.stop(); else release(); }
  function expiryTime(): number | undefined {
    if (exp === 'none') return undefined;
    if (exp === 'custom') {
      const t = new Date(custom).getTime();
      if (!custom || Number.isNaN(t) || t <= Date.now() + 60_000) throw new PVError('Choose an expiration date and time in the future.');
      return t;
    }
    return Date.now() + EXP.find((e) => e[0] === exp)![2];
  }
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => () => { if (out) URL.revokeObjectURL(out.url); }, [out]);
  const busy = !!status && status !== 'Completed';
  const hidden = kind === 'text' ? (msg ? textHidden(msg) : null) : hid;
  const msgBytes = new TextEncoder().encode(msg).length;
  const usable = img ? usableBytes(img) : 0;
  const need = hidden ? payloadSize(hidden, usePw) : 0;
  const tooBig = !!img && !!hidden && need > usable;
  const strength = passwordStrength(pw);
  const pwOk = !usePw || (pw.length >= 8 && pw === pw2);
  const reset = () => { if (mr.current) stopRec(false); setExp('none'); setCustom(''); setFile(null); setImg(null); setPdf(null); setSrc(''); setKind('text'); setHfile(null); setHid(null); setMsg(''); setPw(''); setPw2(''); setUsePw(false); setOut(null); setErr(''); setStatus(''); };
  async function load(f: File) {
    setErr(''); setOut(null); setStatus('Preparing file');
    try {
      if (f.size > MAX_CARRIER_BYTES) throw new PVError('This file is too large to use as a carrier (limit 80 MB).');
      if (isPdf(f)) {
        const b = await fileToBytes(f);
        if (sniff(b) !== 'application/pdf') throw new PVError('This PDF could not be read. It may be corrupt.');
        setImg(null); setPdf(b); setSrc('');
      } else { const p = await fileToPixels(f); setPdf(null); setImg(p); setSrc(URL.createObjectURL(f)); }
      setFile(f);
    } catch (e) { setErr(userMessage(e, 'Could not load file.')); }
    setStatus('');
  }
  async function loadHidden(f: File) {
    setErr(''); setOut(null);
    try { setHid(fileHidden(f.name, await fileToBytes(f), kind as 'image' | 'pdf' | 'audio')); setHfile(f); }
    catch (e) { setHid(null); setHfile(null); setErr(userMessage(e, 'Could not read that file.')); }
  }
  async function run() {
    if (!hidden || !(img || pdf)) return;
    setErr(''); setOut(null);
    let h: Hidden;
    try { h = { ...hidden, expires: expiryTime() }; } catch (e) { setErr(userMessage(e, 'Invalid expiration.')); return; }
    const st = async (s: string) => { setStatus(s); await tick(); };
    try {
      let blob: Blob, payloadBytes: number;
      if (img) {
        const r = await encodeIntoImage(img, h, usePw ? pw : undefined, st);
        setStatus('Generating PNG'); await tick();
        blob = await pixelsToPng(r.pixels); payloadBytes = r.payloadBytes;
        // Read the exported PNG back and confirm the payload survived, so we never hand out a broken file.
        const back = await fileToPixels(new File([blob], 'check.png', { type: 'image/png' }));
        const got = extract(back, r.container.length);
        if (got.some((b, i) => b !== r.container[i])) throw new PVError('Verification failed: the exported PNG did not keep the payload. Try a different image.');
      } else {
        const r = await encodeIntoPdf(pdf!, h, usePw ? pw : undefined, st);
        blob = new Blob([r.bytes as BlobPart], { type: 'application/pdf' }); payloadBytes = r.payloadBytes;
      }
      setOut({ url: URL.createObjectURL(blob), bytes: payloadBytes, enc: usePw, w: img?.width ?? 0, h: img?.height ?? 0, pdf: !img, exp: h.expires });
      setStatus('Completed');
    } catch (e) { setErr(userMessage(e, 'Encoding failed.')); setStatus(''); }
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="card space-y-6">
        <Dropzone file={file} onFile={load} onClear={reset} accept="image/png,image/jpeg,image/webp,application/pdf" label="Drop a PNG, JPEG, WebP or PDF here, or browse" />
        {src && <img src={src} alt="Original upload" className="max-h-64 w-full rounded-lg object-contain" />}
        {file && (
          <div>
            <p className="label">Hide inside this {pdf ? 'PDF' : 'image'}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="tablist">
              {(['text', 'image', 'pdf', 'audio'] as Kind[]).map((k) => (
                <button key={k} role="tab" aria-selected={kind === k} onClick={() => { if (mr.current) stopRec(false); setKind(k); setHid(null); setHfile(null); setErr(''); setOut(null); }}
                  className={`rounded-full border border-ivory px-4 py-2 text-sm transition-colors max-md:min-h-11 ${kind === k ? 'bg-ivory text-burgundy' : 'hover:bg-ivory/10'}`}>{LABEL[k]}</button>))}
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
            <p className="label">{kind === 'pdf' ? 'PDF to hide' : kind === 'audio' ? 'Audio to hide' : 'Image to hide'}</p>
            <div className="mt-2"><Dropzone key={kind} file={hfile} onFile={loadHidden} onClear={() => { setHfile(null); setHid(null); }}
              accept={ACCEPT[kind]} label={DROP[kind]} /></div>
            {hid && <p className="mt-2 text-sm text-steel">{hid.name} · {hid.mime} · {fmt(hid.data.length)} bytes{img && ` · ${fmt(usable)} bytes available`}</p>}
          </div>)}
        {kind === 'audio' && (
          <div className="space-y-3">
            {previewUrl && <audio controls src={previewUrl} aria-label="Preview of the audio to hide" onError={() => setErr('This browser cannot preview this audio, but it can still be hidden.')} className="w-full" />}
            <div className="flex flex-wrap items-center gap-3">
              {!recording ? <button className="btn" onClick={startRec}><Mic size={16} />Record a voice message</button>
                : <><button className="btn btn-primary" onClick={() => stopRec(true)}><Square size={16} />Stop · {fmtT(secs)}</button><button className="btn" onClick={() => stopRec(false)}>Cancel</button></>}
            </div>
          </div>)}
        {img && hidden && <div><Meter used={need} total={usable} />{tooBig && <p className="mt-2 text-sm text-lavender-mist">This is too large for this image: it needs {fmt(need + 38)} bytes and only {fmt(usable + 38)} fit. Use a larger image or smaller content.</p>}</div>}
        {pdf && <p className="text-sm text-steel">PDFs have no fixed capacity: the payload is attached inside the file. Hidden files can be up to 25 MB.</p>}
      </div>
      <div className="card space-y-6">
        <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={usePw} onChange={(e) => setUsePw(e.target.checked)} /> Protect with a password</label>
        {usePw ? (
          <div className="space-y-3">
            <div className="relative">
              <input className="field pr-12" type={show ? 'text' : 'password'} aria-label="Password" placeholder="Password (8+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              <button className="absolute top-1 right-1 grid size-10 place-items-center" onClick={() => setShow(!show)} aria-label="Toggle password visibility">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            <input className="field" type={show ? 'text' : 'password'} aria-label="Confirm password" placeholder="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className={`h-1 flex-1 rounded-full ${i < strength ? 'bg-almost-white' : 'bg-graphite'}`} />)}</div>
            {pw2 && pw !== pw2 && <p className="text-sm text-lavender-mist">Passwords do not match.</p>}
          </div>
        ) : <p className="text-sm text-steel">Without a password what you hide is stored readable by anyone who knows to look. The SHA-256 checksum only detects accidental damage, not tampering.</p>}
        <div>
          <label className="label" htmlFor="exp">Expiration (optional)</label>
          <select id="exp" className="field mt-2" value={exp} onChange={(e) => setExp(e.target.value)}>{EXP.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          {exp === 'custom' && <input className="field mt-3" type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Expiration date and time" />}
          {exp !== 'none' && <p className="mt-2 text-sm text-steel">Bitty bits will refuse to open this after the chosen time. It cannot recall content that was already extracted or copied, and it trusts the device clock, so treat it as a courtesy limit, not a security guarantee.</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button className={`btn ${out ? '' : 'btn-primary'}`} disabled={!(img || pdf) || !hidden || busy || !pwOk || tooBig} onClick={run}>{busy ? `${status}…` : 'Hide it'}</button>
          <button className="btn" onClick={reset}><RotateCcw size={16} />Reset</button>
        </div>
        <span className="sr-only" role="status">{busy ? `${status}…` : status === 'Completed' ? 'Done. Your file is ready to download.' : ''}</span>
        <Err msg={err} />
        {out && (
          <div className="rule space-y-4 pt-6">
            {!out.pdf && <div className="grid grid-cols-2 gap-3"><div><p className="label">Original</p><img src={src} alt="Original" className="mt-1 rounded-lg" /></div><div><p className="label">Encoded</p><img src={out.url} alt="Encoded" className="mt-1 rounded-lg" /></div></div>}
            <p className="text-sm text-steel">{out.pdf ? 'PDF' : `${out.w}×${out.h}px`} · payload {fmt(out.bytes)} bytes · {out.enc ? 'AES-256-GCM encrypted' : 'not encrypted'}{out.exp ? ` · expires ${new Date(out.exp).toLocaleString()}` : ''}. {out.pdf ? 'The PDF pages are unchanged; the payload is attached inside the file and checked by reading it back.' : 'Pixel values were modified at the binary level; no visible distortion is intended, but the pixels are not identical.'}</p>
            <a className="btn btn-primary" href={out.url} download={`bittybits_encoded_${new Date().toISOString().slice(0, 10)}.${out.pdf ? 'pdf' : 'png'}`}><Download size={16} />Download secure {out.pdf ? 'PDF' : 'image'}</a>
          </div>)}
      </div>
    </div>);
}
