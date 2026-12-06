/**
 * The "ordinary photograph" of the hero: a dusk valley painted in layers (sky, sun, three ridges)
 * so each layer can move at its own speed. The same layers are composited into the single image
 * that the scroll story turns into pixels.
 */
const rnd = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
export const paintLayers = (w: number, h: number): HTMLCanvasElement[] => {
  const mk = () => Object.assign(document.createElement('canvas'), {width: w, height: h});
  const cv = [mk(), mk(), mk(), mk(), mk()];
  const [sky, sun, far, mid, near] = cv.map((c) => c.getContext('2d')!);
  let g = sky.createLinearGradient(0, 0, 0, h * 0.8);
  ([[0, '#240609'], [0.45, '#790B13'], [0.8, '#C88B85'], [1, '#E8CBA9']] as const).forEach(([o, c]) => g.addColorStop(o, c));
  sky.fillStyle = g; sky.fillRect(0, 0, w, h);
  const sx = w * 0.64, sy = h * 0.52, sr = h * 0.1;
  g = sun.createRadialGradient(sx, sy, 0, sx, sy, sr * 6);
  g.addColorStop(0, 'rgba(255,240,220,.85)'); g.addColorStop(0.25, 'rgba(255,240,220,.3)'); g.addColorStop(1, 'rgba(255,240,220,0)');
  sun.fillStyle = g; sun.fillRect(0, 0, w, h);
  sun.fillStyle = '#FFF0DC'; sun.beginPath(); sun.arc(sx, sy, sr, 0, 7); sun.fill();
  const ridge = (c: CanvasRenderingContext2D, color: string, base: number, amp: number, seed: number) => {
    const r = rnd(seed * 97), p = [r() * 6, r() * 6, r() * 6];
    c.fillStyle = color; c.beginPath(); c.moveTo(0, h * 1.2);
    for (let x = 0; x <= w; x += 4) {
      const t = (x / w) * 6.28;
      c.lineTo(x, h * (base - amp * (0.5 * Math.sin(t * 1.1 + p[0]) + 0.3 * Math.sin(t * 2.7 + p[1]) + 0.2 * Math.sin(t * 6.3 + p[2]))));
    }
    c.lineTo(w, h * 1.2); c.fill();
  };
  ridge(far, '#A43A42', 0.64, 0.1, 1); ridge(mid, '#790B13', 0.74, 0.12, 2); ridge(near, '#240609', 0.86, 0.14, 3);
  return cv;
};
export const compose = (layers: HTMLCanvasElement[], w: number, h: number) => {
  const c = Object.assign(document.createElement('canvas'), {width: w, height: h});
  const x = c.getContext('2d')!;
  layers.forEach((l) => x.drawImage(l, 0, 0, w, h));
  return c;
};
