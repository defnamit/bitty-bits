import EncodePanel from './EncodePanel';
import DecodePanel from './DecodePanel';
export type Tab = 'encode' | 'decode';
/** The real product: everything here encrypts, embeds and extracts for real, locally. */
export function Vault({tab, setTab}: {tab: Tab; setTab: (t: Tab) => void}) {
  return (
    <section id="vault" data-tone="light" className="bg-ivory px-4 pt-28 pb-40 text-burgundy sm:px-6 md:px-[6vw] md:pt-40 md:pb-52">
      <p className="label opacity-70">The vault · runs entirely in this tab</p>
      <h2 className="font-display text-display mt-4 max-w-[16ch]">Hide it. Then find it again.</h2>
      <p className="mt-5 max-w-[34rem] opacity-80">Carriers: PNG, JPEG, WebP or PDF. Hide inside them: a text message, an image, a PDF or an audio / voice message (MP3, WAV, M4A, WebM, OGG). Optional password and expiration.</p>
      <div className="mt-10 flex gap-3" role="tablist">
        {(['encode', 'decode'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-full border border-burgundy px-6 py-2.5 capitalize transition-colors ${tab === t ? 'bg-burgundy text-ivory' : 'hover:bg-burgundy/10'}`}>{t}</button>
        ))}
      </div>
      <div className="mt-8">{tab === 'encode' ? <EncodePanel /> : <DecodePanel />}</div>
    </section>
  );
}
