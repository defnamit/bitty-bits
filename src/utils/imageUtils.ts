export const fmt = (n: number) => n.toLocaleString();
export const fmtRemaining = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : m ? `${m} min` : 'under a minute'; };
export const tick = () => new Promise<void>((r) => setTimeout(r, 30));
