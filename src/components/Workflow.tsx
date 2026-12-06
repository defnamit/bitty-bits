import {useEffect, useRef, type ReactNode} from 'react';
import {clamp, lerp, pinProgress} from '../lib/math';
import {onFrame} from '../lib/scroll';
import {compose, paintLayers} from '../lib/scene';

const MSG = 'Meet me at 6 PM. I have something important to tell you.';
const hex = (seed: number) => { let s = seed; return Array.from({length: 5}, () => Array.from({length: 8}, () => ((s = (s * 1103515245 + 12345) >>> 0) >>> 24).toString(16).padStart(2, '0')).join(' ')); };

function Photo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current!, l = paintLayers(560, 360); c.getContext('2d')!.drawImage(compose(l, 560, 360), 0, 0); }, []);
  return <canvas ref={ref} width={560} height={360} className="w-full rounded-[10px] border border-ivory/40" aria-label="A sample photograph" />;
}
const Box = ({children, note}: {children: ReactNode; note: string}) => (
  <div><div className="rounded-card bg-ivory p-3 text-burgundy md:p-5">{children}</div><p className="label mt-3 opacity-70">{note}</p></div>
);
function Grid() {
  const cells = Array.from({length: 40}, (_, i) => i);
  return (
    <Box note="1 bit into the last bit of each R, G, B value">
      <svg viewBox="0 0 320 200" className="w-full">
        {cells.map((i) => {
          const x = (i % 8) * 40, y = Math.floor(i / 8) * 40;
          return <g key={i}><rect x={x + 2} y={y + 2} width="36" height="36" rx="3" fill="#790B13" opacity={i < 17 ? 1 : 0.18} />
            {[0, 1, 2].map((c) => <rect key={c} x={x + 8 + c * 9} y={y + 24} width="6" height="6" fill={i < 17 ? '#FFF0DC' : '#790B13'} />)}</g>;
        })}
      </svg>
    </Box>
  );
}
const STEPS: {t: string; b: string; v: ReactNode}[] = [
  {t: 'Choose a carrier', b: 'A PNG, JPEG, WebP or PDF. Images are read into raw pixels on your device; a PDF is read as a document.', v: <Photo />},
  {t: 'Choose what to hide', b: 'A text message, an image, a PDF, or a voice message you upload or record. Bitty bits checks it fits before you go on.', v: <Box note={`${[...MSG].length} characters · ${new TextEncoder().encode(MSG).length} UTF-8 bytes`}><p className="font-display text-xl leading-tight md:text-3xl">{MSG}<span className="animate-pulse">|</span></p></Box>},
  {t: 'Lock it', b: 'With a password, what you hide is sealed with AES-256-GCM. A wrong password or a changed file is detected on the way out. You can also set an expiry time.', v: <Box note="AES-256-GCM · PBKDF2 · illustrative bytes"><pre className="font-mono text-[0.8rem] leading-6">{hex(7).join('\n')}</pre></Box>},
  {t: 'Hide it in the pixels', b: 'In an image, the sealed bytes are written into the last bit of each colour value. In a PDF, they are attached inside the file and its pages stay untouched.', v: <Grid />},
  {t: 'Share the file', b: 'Send it like any picture or document. Keep images as PNG: re-saving as JPEG, resizing or a screenshot destroys the payload, and so can printing a PDF.', v: <Box note="lossless PNG, same dimensions as the original"><p className="font-mono text-xs md:text-sm">bittybits_encoded_2026.png</p><div className="mt-3 h-24 rounded-[8px] bg-burgundy/90" /></Box>},
  {t: 'Extract on the other side', b: 'Upload the PNG or PDF. Bitty bits finds its header, checks the length and any expiry time, and only then opens the content with the password.', v: <Box note="the same steps, in reverse"><ul className="space-y-2 font-mono text-sm"><li>✓ PVLT header found</li><li>✓ length fits inside the image</li><li>✓ AES-GCM tag verified</li><li>✓ not expired</li><li>✓ content recovered</li></ul></Box>},
];

/** Horizontal storytelling: vertical scroll drives the track; the panel nearest the centre comes into focus. */
export function Workflow() {
  const rootRef = useRef<HTMLElement>(null), trackRef = useRef<HTMLOListElement>(null), barRef = useRef<HTMLSpanElement>(null), cnt = useRef<HTMLSpanElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => onFrame(() => {
    const {p} = pinProgress(rootRef.current!), tr = trackRef.current!, vw = innerWidth;
    tr.style.transform = `translate3d(${-p * Math.max(0, tr.scrollWidth - vw)}px,0,0)`;
    barRef.current!.style.transform = `scaleX(${p})`;
    let best = 0;
    items.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect(), f = clamp(1 - (Math.abs(r.left + r.width / 2 - vw / 2) / vw) * 1.3);
      el.style.opacity = String(lerp(0.3, 1, f));
      (el.lastElementChild as HTMLElement).style.transform = `scale(${lerp(0.94, 1, f)})`;
      if (f > clamp(1 - Math.abs(items.current[best]!.getBoundingClientRect().left + items.current[best]!.offsetWidth / 2 - vw / 2) / vw * 1.3)) best = i;
    });
    cnt.current!.textContent = `0${best + 1} / 0${STEPS.length}`;
  }), []);
  return (
    <section ref={rootRef} id="how" className="sheet z-10 bg-burgundy" style={{height: '620svh'}}>
      <div className="sticky top-0 h-screen-s overflow-hidden">
        <div className="absolute top-24 left-4 z-10 sm:left-6 md:left-[3vw] [@media(max-height:500px)]:top-16">
          <p className="label text-champagne">How it works</p>
          <h2 className="font-display text-display mt-3 max-w-[14ch] [@media(max-height:500px)]:hidden">Six steps, start to finish.</h2>
          <div className="label mt-5 flex items-center gap-4 text-ivory/70"><span ref={cnt}>01 / 06</span><span className="relative h-px w-28 bg-ivory/25"><span ref={barRef} className="absolute inset-0 origin-left bg-ivory" style={{transform: 'scaleX(0)'}} /></span></div>
        </div>
        <ol ref={trackRef} className="absolute inset-y-0 left-0 flex items-center gap-[6vw] pr-[10vw] pl-[8vw] will-change-transform max-md:items-end max-md:pb-[4svh] md:pl-[40vw]">
          {STEPS.map((s, i) => (
            <li key={s.t} ref={(el) => { items.current[i] = el; }} className={`relative flex w-[84vw] shrink-0 flex-col justify-end max-md:h-auto md:h-[62svh] md:w-[44vw] ${i % 2 ? 'md:mt-[12svh]' : 'md:mb-[8svh]'}`}>
              <span aria-hidden="true" className="font-display absolute -top-[2vw] -left-[1vw] text-[34vw] leading-none text-transparent [-webkit-text-stroke:1px_rgba(255,240,220,.22)] md:text-[15vw]">0{i + 1}</span>
              <div className="relative origin-left">
                <div className="mb-4 max-w-[15rem] md:mb-6 md:max-w-[26rem] [@media(max-height:500px)]:hidden">{s.v}</div>
                <h3 className="font-display text-[1.8rem] leading-none md:text-[2.8rem]">{s.t}</h3>
                <p className="mt-3 max-w-[28rem] text-sm text-ivory/80 md:text-base">{s.b}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
