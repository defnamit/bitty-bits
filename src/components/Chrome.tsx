import {useEffect, useRef, useState, type MouseEvent} from 'react';
import {Lock, Menu, X} from 'lucide-react';
import {scrollToHash} from '../lib/scroll';
const NAV = [['Try it', '#vault'], ['How it works', '#how'], ['Data path', '#path'], ['Privacy', '#privacy']];
const go = (e: MouseEvent<HTMLAnchorElement>) => { const h = e.currentTarget.getAttribute('href'); if (h?.startsWith('#')) { e.preventDefault(); scrollToHash(h); } };

export function Header() {
  const [light, setLight] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
      setLight(document.elementsFromPoint(innerWidth / 2, 36).some((n) => n.closest('[data-tone="light"]')));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('scroll', on, {passive: true}); on();
    return () => { removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${light ? 'text-burgundy' : 'text-ivory'}`}>
      <div ref={bar} aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] origin-left bg-current" style={{transform: 'scaleX(0)'}} />
      <div className="flex items-center justify-between px-4 pt-4 sm:px-6 sm:pt-5 md:px-[3vw]">
        <a href="#top" onClick={go} className="flex items-center gap-2 font-display text-2xl" aria-label="Bitty Bits, back to top"><Lock size={18} />Bitty Bits</a>
        <nav aria-label="Primary" className="flex items-center gap-8">
          {NAV.map(([l, h]) => <a key={h} href={h} onClick={go} className="label hidden opacity-75 transition-opacity hover:opacity-100 md:inline">{l}</a>)}
          <a href="#vault" onClick={go} className={`inline-flex items-center whitespace-nowrap max-[359px]:hidden rounded-full px-4 py-2 text-sm font-medium transition-colors ${light ? 'bg-burgundy text-ivory hover:bg-wine' : 'bg-ivory text-burgundy hover:bg-champagne'}`}>Hide a message</a>
          <button className="-ml-5 flex size-11 items-center justify-center md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </nav>
      </div>
      <nav id="mobile-menu" aria-label="Mobile" className={`absolute inset-x-4 top-full mt-2 flex max-h-[calc(100svh-6rem)] flex-col overflow-y-auto rounded-card border border-ivory/20 bg-burgundy p-2 text-ivory transition-all duration-300 md:hidden ${open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-2 opacity-0'}`}>
        {NAV.map(([l, h]) => <a key={h} href={h} onClick={(e) => { setOpen(false); go(e); }} className="label flex min-h-12 shrink-0 items-center rounded-xl px-4 hover:bg-ivory/10">{l}</a>)}
      </nav>
    </header>
  );
}

export function Cta({onGo}: {onGo: (t: 'encode' | 'decode') => void}) {
  return (
    <section id="privacy" className="sheet z-10 overflow-hidden bg-burgundy px-4 pt-32 pb-24 sm:px-6 md:px-[6vw] md:pt-44">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#FFF0DC_1px,transparent_1px),linear-gradient(90deg,#FFF0DC_1px,transparent_1px)] [background-size:34px_34px] [mask-image:linear-gradient(to_bottom,transparent,black_60%)]" />
      <div className="relative">
        <h2 className="font-display text-hero max-w-[11ch]">Your message. Invisible to the eye.</h2>
        <div className="mt-10 flex flex-wrap gap-3">
          <button className="btn btn-primary" onClick={() => { onGo('encode'); }}>Hide a message</button>
          <button className="btn" onClick={() => onGo('decode')}>Extract a message</button>
        </div>
        <div className="rule mt-20 grid gap-8 pt-8 md:grid-cols-2">
          <p className="max-w-[34rem] text-ivory/85"><span className="label block text-champagne">Privacy</span><span className="mt-2 block">There is no backend. Images, PDFs, messages and passwords are processed in this tab, never uploaded and never saved to browser storage.</span></p>
          <p className="max-w-[34rem] text-ivory/85"><span className="label block text-champagne">Honest limits</span><span className="mt-2 block">Hiding a message is not the same as protecting it. Anyone who suspects a hidden message can look for one, so the password is the real protection. Re-compressing or resizing an image destroys the payload, and a PDF's attachment can be seen in viewers that list attachments.</span></p>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return <footer className="bg-wine px-4 py-8 sm:px-6 md:px-[6vw]"><div className="label flex flex-col gap-3 text-ivory/60 md:flex-row md:items-center md:justify-between"><span>Bitty Bits · runs locally in your browser</span><a href="#top" onClick={go} className="hover:text-ivory">Back to the top ↑</a><span className="text-4xl font-semibold md:text-6xl">By Namit</span></div></footer>;
}
