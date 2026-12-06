import {useEffect, useRef, useState} from 'react';
import {clamp, pinProgress, range} from '../lib/math';
import {onFrame} from '../lib/scroll';

const D = 'M80 320C200 320 200 140 320 140C440 140 440 320 560 320C680 320 680 140 800 140C920 140 920 320 1040 320';
const NODES: [number, number, string][] = [[80, 320, 'MESSAGE'], [320, 140, 'UTF-8'], [560, 320, 'AES-256-GCM'], [800, 140, 'BITSTREAM'], [1040, 320, 'PIXELS']];
const LEGS = [
  {k: 'Text becomes bytes', b: 'A message is encoded as UTF-8; an image, PDF or audio file is kept as its exact bytes, with its name, type and optional expiry time recorded.'},
  {k: 'A key, then a seal', b: 'PBKDF2-SHA-256 stretches your password (600,000 rounds, fresh random salt) into a 256-bit key. AES-256-GCM seals the bytes.'},
  {k: 'Wrapped for the journey', b: 'A 38-byte header (PVLT marker, version, flags, salt, IV, length) is placed in front, then everything is read as a stream of bits.'},
  {k: 'Written into the pixels', b: 'In an image, each bit replaces the last bit of one red, green or blue value (transparent pixels are skipped). In a PDF, the sealed bytes are attached inside the file instead.'},
];

/** Trajectory technique: the path is drawn by scroll, nodes light as it passes, and one dot rides the line. */
export function DataPath() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const m = matchMedia('(max-width: 767px)'), f = () => setNarrow(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const rootRef = useRef<HTMLElement>(null), pathRef = useRef<SVGPathElement>(null), dotRef = useRef<SVGCircleElement>(null);
  const nodes = useRef<(SVGCircleElement | null)[]>([]), cells = useRef<(SVGRectElement | null)[]>([]);
  const kRef = useRef<HTMLHeadingElement>(null), bRef = useRef<HTMLParagraphElement>(null), segs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    const path = pathRef.current!, len = path.getTotalLength();
    path.style.strokeDasharray = String(len);
    let leg = -1;
    return onFrame(() => {
      const {p} = pinProgress(rootRef.current!), e = clamp(p * 1.05);
      path.style.strokeDashoffset = String(len * (1 - e));
      const pt = path.getPointAtLength(len * e);
      dotRef.current!.setAttribute('cx', String(pt.x)); dotRef.current!.setAttribute('cy', String(pt.y));
      nodes.current.forEach((n, i) => n!.setAttribute('fill', e >= i / 4 - 0.001 ? '#790B13' : '#FFF0DC'));
      const lit = Math.floor(range(p, 0.72, 1) * 12);
      cells.current.forEach((c, i) => c!.setAttribute('fill-opacity', i < lit ? '1' : '0.12'));
      const l = Math.min(3, Math.floor(p * 4));
      if (l !== leg) { leg = l; kRef.current!.textContent = LEGS[l].k; bRef.current!.textContent = LEGS[l].b; segs.current.forEach((s, i) => s!.classList.toggle('bg-burgundy', i <= l)); }
    });
  }, []);
  return (
    <section ref={rootRef} id="path" data-tone="light" className="sheet z-10 bg-ivory text-burgundy" style={{height: '340svh'}}>
      <div className="sticky top-0 flex h-screen-s flex-col justify-between overflow-hidden px-4 pt-24 pb-8 sm:px-6 md:px-[6vw]">
        <div>
          <p className="label opacity-70">The data path</p>
          <h2 className="font-display text-display mt-3 max-w-[18ch]">Follow one message into one image.</h2>
        </div>
        <svg viewBox="0 0 1200 420" className="my-4 max-h-[44svh] w-full" role="img" aria-label="A message travels through encoding, encryption and bit-writing into image pixels">
          <path d={D} fill="none" stroke="#790B13" strokeOpacity=".15" strokeWidth="2" strokeDasharray="4 8" />
          <path ref={pathRef} d={D} fill="none" stroke="#790B13" strokeWidth={narrow ? 6 : 3} strokeLinecap="round" />
          {NODES.map(([x, y, t], i) => (
            <g key={t}>
              <circle ref={(el) => { nodes.current[i] = el; }} cx={x} cy={y} r={narrow ? 16 : 11} fill="#FFF0DC" stroke="#790B13" strokeWidth="3" />
              <text x={narrow && i === 0 ? x - 30 : narrow && i === 4 ? x + 24 : x} y={y < 200 ? y - (narrow ? 40 : 28) : y + (narrow ? 74 : 46)} textAnchor={narrow && i === 0 ? 'start' : narrow && i === 4 ? 'end' : 'middle'} fontFamily="IBM Plex Mono, monospace" fontSize={narrow ? 44 : 19} letterSpacing={narrow ? 1 : 3} fill="#790B13">{t}</text>
            </g>
          ))}
          {Array.from({length: 12}, (_, i) => <rect key={i} ref={(el) => { cells.current[i] = el; }} x={1085 + (i % 4) * 26} y={238 + Math.floor(i / 4) * 26} width="22" height="22" fill="#790B13" fillOpacity=".12" />)}
          <circle ref={dotRef} cx="80" cy="320" r={narrow ? 11 : 7} fill="#790B13" />
        </svg>
        <div className="grid gap-4 border-t border-burgundy/20 pt-5 md:grid-cols-[1fr_auto] md:items-end md:gap-10">
          <div><h3 ref={kRef} className="font-display text-[1.6rem] md:text-[2.2rem]">{LEGS[0].k}</h3><p ref={bRef} className="mt-2 max-w-[44rem] opacity-80">{LEGS[0].b}</p></div>
          <div className="flex gap-2" aria-hidden="true">{LEGS.map((_, i) => <span key={i} ref={(el) => { segs.current[i] = el; }} className="h-1 w-8 rounded-full bg-burgundy/20 transition-colors duration-500" />)}</div>
        </div>
      </div>
    </section>
  );
}
