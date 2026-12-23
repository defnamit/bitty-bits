import EncodePanel from './EncodePanel';
import DecodePanel from './DecodePanel';
import { TextReveal } from './TextPanel';
import NeonGlyphs from './NeonGlyphs';
import { useState } from 'react';
export type Tab = 'encode' | 'decode';
/** The real product: everything here encrypts, embeds and extracts for real, locally. */
export function Vault({tab, setTab}: {tab: Tab; setTab: (t: Tab) => void}) {
  const [fromText, setFromText] = useState(false);
  return (
    <section id="vault" className="relative bg-black px-4 pt-28 pb-40 text-ivory sm:px-6 md:px-[6vw] md:pt-40 md:pb-52">
      <div className="pointer-events-none absolute inset-0">
        <div className="sticky top-0 h-screen-s w-full">
          <NeonGlyphs dpr={matchMedia('(pointer: coarse)').matches ? 1 : undefined} colors={["#f80000", "#ffffff", "#ffffff", "#f80000", "#f80000"]} cellSize={11} depth={20} tilt={32} turn={0} perspective={88} sway={1.4} density={0.1} speed={0.15} trails={1} glow={0.75} scramble={0.5} fade={0.75} aberration={0.5} mouseInteraction burstOnClick characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>?!" rotation={0} flicker={1} brightness={1} variation={0} opacity={1} intro lightMode={false} />
        </div>
      </div>
      <div className="relative">
      <p className="label opacity-70">The vault · runs entirely in this tab</p>
      <h2 className="font-display text-display mt-4 max-w-[16ch]">Hide it. Then find it again.</h2>
      <p className="mt-5 max-w-[34rem] opacity-80">Carriers: PNG, JPEG, WebP or PDF. Hide inside them: a text message, an image or a PDF.</p>
      <div className="mt-10 flex flex-wrap gap-3" role="tablist">
        {(['encode', 'decode'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-full border border-ivory px-6 py-2.5 capitalize transition-colors ${tab === t ? 'bg-ivory text-burgundy' : 'bg-black/60 hover:bg-ivory/10'}`}>{t}</button>
        ))}
      </div>
      <div className="mt-8">{tab === 'encode' ? <EncodePanel /> : (<>
        <div className="mb-6 flex flex-wrap gap-2">
          <button className={`btn ${fromText ? 'bg-black/60' : 'btn-primary'}`} onClick={() => setFromText(false)}>From an image or PDF</button>
          <button className={`btn ${fromText ? 'btn-primary' : 'bg-black/60'}`} onClick={() => setFromText(true)}>From encoded text</button>
        </div>
        {fromText ? <div className="max-w-2xl"><TextReveal /></div> : <DecodePanel />}
      </>)}</div>
      </div>
    </section>
  );
}
