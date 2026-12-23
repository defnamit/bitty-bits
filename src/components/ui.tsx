import { useEffect, useRef, useState, type ReactNode } from 'react';
import Revealed from './Revealed';
import { File as FileIcon, UploadCloud, X } from 'lucide-react';
import { motion } from 'framer-motion';
export const Stamp = ({ children, id }: { children: ReactNode; id?: string }) => <h2 id={id} className="stamp">{children}</h2>;
export function Dropzone({ file, onFile, onClear, accept = 'image/png,image/jpeg,image/webp', label = 'Drop a PNG, JPEG or WebP here, or browse' }: { file: File | null; onFile: (f: File) => void; onClear: () => void; accept?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState('');
  useEffect(() => {
    setPreview('');
    if (!file) return;
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      setPreview('data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#27272a"/><path d="M230 90h130l60 60v240H230z" fill="#fff0dc"/><path d="M360 90v60h60z" fill="#c88b85"/><text x="325" y="290" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="700" fill="#790b13">PDF</text></svg>'));
      return;
    }
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="rounded-2xl border border-white/20 bg-black/10">
      <div className="flex items-center gap-3 border-b border-white/20 px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wine"><UploadCloud className="h-5 w-5 text-blue-500" /></div>
        <div className="flex flex-col"><span className="text-sm font-semibold">Upload files</span><span className="text-xs text-steel">Select and upload the file of your choice</span></div>
      </div>
      <div className="p-5">
        {file ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-white/20 bg-wine/60 p-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-wine"><FileIcon className="h-5 w-5 text-blue-500" /></div>
              <div className="flex min-w-0 flex-col"><span className="truncate text-sm font-medium">{file.name}</span><span className="text-xs text-steel">{(file.size / 1024).toFixed(1)} KB</span></div>
            </div>
            <button onClick={onClear} aria-label="Remove file"><X className="h-4 w-4" /></button>
            <motion.div className="absolute bottom-0 left-0 h-[3px] bg-blue-500" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.2 }} />
          </motion.div>
        ) : (
          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} role="button" tabIndex={0} onClick={() => ref.current?.click()} onKeyDown={(e) => e.key === 'Enter' && ref.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = (e as unknown as React.DragEvent).dataTransfer.files[0]; if (f) onFile(f); }}
            className={`flex cursor-pointer flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center ${over ? 'border-almost-white bg-white/10' : 'border-white/20 bg-wine/40 hover:bg-wine/60'}`}>
            <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 1.5, repeat: Infinity }}><UploadCloud className="mb-3 h-8 w-8 text-steel" /></motion.div>
            <p className="text-sm font-medium">Choose a file or drag &amp; drop it here</p>
            <p className="mt-1 text-xs text-steel">{label}</p>
            <span className="mt-4 rounded-lg border border-white/30 px-4 py-1.5 text-sm">Browse File</span>
          </motion.div>
        )}
        {preview && <div className="mt-4"><Revealed src={preview} alt={file?.name ?? 'Upload preview'} /></div>}
        <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      </div>
    </div>);
}
export function Meter({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const tag = pct < 50 ? 'Low usage' : pct < 85 ? 'Moderate usage' : 'Near capacity';
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-graphite"><div className="h-full bg-almost-white transition-all" style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 text-sm text-steel">{tag} · {pct.toFixed(1)}%</p>
    </div>);
}
export const Err = ({ msg }: { msg: string }) => msg ? <p role="alert" className="border-l-2 border-almost-white pl-3 text-lavender-mist">{msg}</p> : null;
