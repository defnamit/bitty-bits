export const fmt = (n: number) => n.toLocaleString();
export const tick = () => new Promise<void>((r) => setTimeout(r, 30));
