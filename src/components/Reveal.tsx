import {useEffect, useRef} from 'react';
import {easeOutCubic, lerp, pinProgress, range} from '../lib/math';
import {onFrame} from '../lib/scroll';
import {compose, paintLayers} from '../lib/scene';
import {useReducedMotion} from '../hooks/useReducedMotion';

/**
 * Hero. Layers of an ordinary photograph drift at different speeds, then the photo is broken
 * into pixel blocks, a message is written bit by bit into the blocks (in the same sequential
 * order the real encoder uses), and the photograph resolves back, visually unchanged.
 */
const CAPS = [
  {w: [0.24, 0.5], tag: 'Step 1 · Pixels', t: 'Every photo is a grid of pixels.', b: 'Each pixel holds three numbers: red, green and blue.'},
  {w: [0.52, 0.76], tag: 'Step 2 · Hide', t: 'Your message rides in the last bit.', b: 'The last bit of each colour value is changed to carry your encrypted data. The value shifts by one level at most.'},
  {w: [0.8, 1.01], tag: 'Step 3 · Look again', t: 'Nothing visible has changed.', b: 'To anyone else it is just a photograph. Only Bitty bits knows where to look.'},
];

export function Reveal({onGo}: {onGo: (t: 'encode' | 'decode') => void}) {
  const rootRef = useRef<HTMLElement>(null), viewRef = useRef<HTMLDivElement>(null), hostRef = useRef<HTMLDivElement>(null);
  const pxRef = useRef<HTMLCanvasElement>(null), titleRef = useRef<HTMLDivElement>(null), hudRef = useRef<HTMLPreElement>(null);
  const caps = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = useReducedMotion();
  const rm = useRef(reduced); rm.current = reduced;

  useEffect(() => {
    const root = rootRef.current!, view = viewRef.current!, host = hostRef.current!, pxc = pxRef.current!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.min(1600, Math.round(view.clientWidth * dpr)), H = Math.round((W * view.clientHeight) / view.clientWidth);
    const layers = paintLayers(W, H);
    layers.forEach((c) => { c.className = 'absolute inset-0 size-full will-change-transform'; host.appendChild(c); });
    const src = compose(layers, W, H);
    pxc.width = W; pxc.height = H;
    const ctx = pxc.getContext('2d')!;
    const small = document.createElement('canvas'), sctx = small.getContext('2d')!;
    const cs = Math.round((34 * W) / view.clientWidth), cols = Math.ceil(W / cs), total = cols * Math.ceil(H / cs);
    let key = '', hud = '';
    const off = onFrame(() => {
      const p = rm.current ? 0 : pinProgress(root).p;
      layers[0].style.transform = `scale(${lerp(1.12, 1, p)})`;
      layers[1].style.transform = `translate3d(0,${-p * 10}vh,0)`;
      [4, 9, 16].forEach((v, i) => (layers[2 + i].style.transform = `translate3d(0,${p * v}vh,0)`));
      const ov = range(p, 0.2, 0.26) * (1 - range(p, 0.86, 0.92));
      pxc.style.opacity = String(ov);
      const B = p < 0.72 ? lerp(1, 30, easeOutCubic(range(p, 0.22, 0.5))) : lerp(30, 1, range(p, 0.72, 0.9));
      const bs = Math.max(1, Math.round((B * W) / view.clientWidth));
      const n = Math.floor(range(p, 0.5, 0.72) * total);
      const grid = Math.round(10 * range(p, 0.3, 0.45) * (1 - range(p, 0.78, 0.86)));
      const k = `${bs}|${n}|${grid}`;
      if (ov === 0) key = '';
      else if (k !== key) {
        key = k;
        if (bs > 1) {
          small.width = Math.ceil(W / bs); small.height = Math.ceil(H / bs);
          sctx.drawImage(src, 0, 0, small.width, small.height);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, small.width * bs, small.height * bs);
        } else ctx.drawImage(src, 0, 0);
        if (grid > 0) {
          ctx.strokeStyle = `rgba(255,240,220,${0.016 * grid})`; ctx.lineWidth = 1; ctx.beginPath();
          for (let x = 0; x <= W; x += cs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
          for (let y = 0; y <= H; y += cs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
          ctx.stroke();
        }
        ctx.fillStyle = '#FFF0DC';
        for (let i = 0; i < n; i++) ctx.fillRect((i % cols) * cs + cs * 0.39, Math.floor(i / cols) * cs + cs * 0.39, cs * 0.22, cs * 0.22);
      }
      const h = `Illustration\nBlock ${String(bs).padStart(2, ' ')} px\nLSB written ${n} / ${total}`;
      if (h !== hud) { hud = h; hudRef.current!.textContent = h; }
      const t = titleRef.current!;
      t.style.opacity = String(1 - range(p, 0.1, 0.2));
      t.style.pointerEvents = p > 0.15 ? 'none' : '';
      t.style.transform = `translate3d(0,${-range(p, 0.08, 0.2) * 6}vh,0)`;
      hudRef.current!.style.opacity = String(ov);
      CAPS.forEach((c, i) => {
        const el = caps.current[i]!, [a, b] = c.w;
        el.style.opacity = String(range(p, a, a + 0.05) * (1 - range(p, b - 0.05, b)));
        el.style.transform = `translate3d(0,${(1 - range(p, a, a + 0.06)) * 3}vh,0)`;
      });
    });
    return () => { off(); layers.forEach((c) => c.remove()); };
  }, []);

  return (
    <section ref={rootRef} id="top" className="relative bg-void" style={{height: reduced ? '100svh' : '460svh'}}>
      <div ref={viewRef} className="sticky top-0 h-screen-s overflow-hidden">
        <div ref={hostRef} className="absolute inset-0" />
        <canvas ref={pxRef} aria-hidden="true" className="absolute inset-0 size-full" style={{opacity: 0}} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(36,6,9,.82),rgba(36,6,9,0)_55%),linear-gradient(to_bottom,rgba(36,6,9,.5),transparent_25%)]" />
        <pre ref={hudRef} aria-hidden="true" className="label absolute top-20 right-4 text-right leading-[1.9] text-ivory/80 sm:right-6 md:right-[3vw]" style={{opacity: 0}} />
        <div ref={titleRef} className="absolute inset-x-0 bottom-[11vh] px-4 sm:px-6 md:px-[3vw]">
          <h1 className="font-display text-hero max-w-[12ch]">Some pixels have a private life</h1>
          <p className="mt-5 max-w-[34rem] text-lg text-ivory/85 [@media(max-height:500px)]:hidden">Bitty bits hides an encrypted message, image, PDF or voice message inside an ordinary image or PDF, so only the person you choose can find it. Add a password and an expiry time if you like. Everything happens in your browser.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => onGo('encode')}>Hide a message</button>
            <button className="btn" onClick={() => onGo('decode')}>Extract a message</button>
          </div>
        </div>
        {CAPS.map((c, i) => (
          <div key={c.tag} ref={(el) => { caps.current[i] = el; }} className="pointer-events-none absolute bottom-[10vh] left-4 max-w-[32rem] sm:left-6 md:left-[3vw]" style={{opacity: 0}}>
            <p className="label text-champagne">{c.tag}</p>
            <h2 className="font-display text-display mt-3">{c.t}</h2>
            <p className="mt-3 text-ivory/85">{c.b}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
