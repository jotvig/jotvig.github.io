// Small drawings of each lab for the home page cards. Decorative; the card text says what each lab does.

import { mulberry32 } from "../sim/prng";

/** A dot sphere with two answer groups stepping off it, like the real panel. */
export function PanelPreview() {
  const r = mulberry32(7);
  const dots: { x: number; y: number; z: number }[] = [];
  const n = 150;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    dots.push({ x: Math.cos(th) * rad, y, z: Math.sin(th) * rad });
  }
  const cluster = (cx: number, cy: number, k: number) =>
    Array.from({ length: k }, () => ({ x: cx + (r() - 0.5) * 34, y: cy + (r() - 0.5) * 30 }));
  const pos = cluster(262, 84, 11);
  const pos2 = cluster(244, 140, 6);
  const neg = cluster(58, 110, 8);
  return (
    <svg viewBox="0 0 320 200" className="preview-svg" aria-hidden="true">
      <ellipse cx="160" cy="176" rx="58" ry="8" className="pv-shadow" />
      {dots
        .filter((d) => d.z > -0.2)
        .map((d, i) => (
          <circle key={i} cx={160 + d.x * 62} cy={100 - d.y * 62} r={1.6 + d.z * 0.9} className="pv-dot" style={{ opacity: 0.35 + d.z * 0.5 }} />
        ))}
      {pos.map((p, i) => (
        <circle key={`p${i}`} cx={p.x} cy={p.y} r="4" className="pv-pos" />
      ))}
      {pos2.map((p, i) => (
        <circle key={`q${i}`} cx={p.x} cy={p.y} r="4" className="pv-pos2" />
      ))}
      {neg.map((p, i) => (
        <circle key={`n${i}`} cx={p.x} cy={p.y} r="4" className="pv-neg" />
      ))}
    </svg>
  );
}

/** A pixel firing: a browser window, a tag pulse, and signals flowing into one ID. */
export function PixelPreview({
  chips = ["screen 1512×982", "tz Edmonton", "gpu Apple M2", "lang en-CA", "dpr 2x"],
}: { chips?: string[] } = {}) {
  // size each chip to its text (monospace, ~6.8 px a character at 11 px) so nothing spills out
  const chipW = (t: string) => Math.ceil(t.length * 6.8) + 24;
  return (
    <svg viewBox="0 0 320 200" className="preview-svg" aria-hidden="true">
      <defs>
        <linearGradient id="px-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9358f7" />
          <stop offset="55%" stopColor="#6197ee" />
          <stop offset="100%" stopColor="#10d7e2" />
        </linearGradient>
      </defs>
      <rect x="16" y="28" width="132" height="144" rx="10" className="px-window" />
      <circle cx="30" cy="40" r="3" fill="#9358f7" />
      <circle cx="40" cy="40" r="3" fill="#6197ee" />
      <circle cx="50" cy="40" r="3" fill="#10d7e2" />
      <circle cx="82" cy="104" r="22" className="px-pulse" />
      <circle cx="82" cy="104" r="8" fill="url(#px-grad)" />
      {chips.map((c, i) => (
        <g key={c}>
          <path d={`M106 104 C 140 104, 140 ${44 + i * 28}, 168 ${44 + i * 28}`} className="px-flow" />
          <rect x="168" y={34 + i * 28} width={chipW(c)} height="20" rx="10" className="px-chip" />
          <text x="180" y={48 + i * 28} className="pv-label">
            {c}
          </text>
        </g>
      ))}
    </svg>
  );
}
