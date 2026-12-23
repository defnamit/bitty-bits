import type { ImpOptions } from '../services/impenetrable';

export default function ImpenetrableFields({ value: v, onChange, image }: { image: boolean; value: ImpOptions | null; onChange: (v: ImpOptions | null) => void }) {
  const set = (p: Partial<ImpOptions>) => onChange({ ...v!, ...p });
  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={!!v} onChange={(e) => onChange(e.target.checked ? { expiry: '', ids: false, sender: '', recipient: '' } : null)} /> Impenetrable Mode</label>
      {v && (<>
        <p className="text-sm text-steel">Requires a strong password and an expiry time. It is stricter, not unbreakable.</p>
        <div><label className="label" htmlFor="exp">Expires (required)</label><input id="exp" type="datetime-local" className="field mt-2" value={v.expiry} onChange={(e) => set({ expiry: e.target.value })} /></div>
        <p className="text-sm text-steel">Expiry is checked on the opener’s device. Changing the clock or using modified software gets around it.</p>
        <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={v.ids} onChange={(e) => set({ ids: e.target.checked })} /> Add sender and recipient IDs</label>
        <p className="text-sm text-steel">Protect sender ID, recipient ID, timestamp and expiry information using authenticated encryption.</p>
        {v.ids && (<>
          <input className="field" aria-label="Sender ID" placeholder="Sender ID" maxLength={100} value={v.sender} onChange={(e) => set({ sender: e.target.value })} />
          <input className="field" aria-label="Recipient ID" placeholder="Recipient ID" maxLength={100} value={v.recipient} onChange={(e) => set({ recipient: e.target.value })} />
          <p className="text-sm text-steel">IDs are labels typed by the sender. They don’t prove who sent the file or limit who can open it.</p>
        </>)}
        {image && (<>
          <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={!!v.scatter} onChange={(e) => set({ scatter: e.target.checked, split: false })} /> Scatter bits across pixels and RGB channels</label>
          <p className="text-sm text-steel">Uses a secret order derived from your password. The opener must tick “scattered embedding”. Images up to 12 megapixels.</p>
          {v.scatter && <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={!!v.split} onChange={(e) => set({ split: e.target.checked })} /> Split into 4 fragments across image regions</label>}
        </>)}
      </>)}
    </div>
  );
}
