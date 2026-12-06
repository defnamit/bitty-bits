import { useRef, useState, type ReactNode } from 'react';
import { Upload, X } from 'lucide-react';
export const Stamp = ({ children, id }: { children: ReactNode; id?: string }) => <h2 id={id} className="stamp">{children}</h2>;
export function Dropzone({ file, onFile, onClear, accept = 'image/png,image/jpeg,image/webp', label = 'Drop a PNG, JPEG or WebP here, or browse' }: { file: File | null; onFile: (f: File) => void; onClear: () => void; accept?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  if (file) return (
    <div className="flex items-center justify-between rounded-lg border border-white/20 px-4 py-3 text-sm">
      <span className="truncate">{file.name}</span>
      <button onClick={onClear} aria-label="Remove file" className="-m-2 grid size-10 place-items-center"><X size={16} /></button>
    </div>);
  return (
    <div role="button" tabIndex={0} onClick={() => ref.current?.click()} aria-label={label} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ref.current?.click(); } }}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
      className={`cursor-pointer rounded-card border border-dashed p-10 text-center transition ${over ? 'border-almost-white bg-white/5' : 'border-white/20'}`}>
      <Upload className="mx-auto mb-3" size={22} />
      <p>{label}</p>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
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
