// Horizon Ring: pure geometry and timing for the hero film (no DOM here, so it's testable).
//
// One true circle lies flat on a floor below the buttons, seen by a single perspective
// camera at elevation φ and distance K·R. The near half carries the ad from Agency (left)
// to AI (right); the far half carries recommendations back. Angles θ are in degrees:
// 90° is the point nearest the viewer (bottom centre), 180° the left end, 0° the right end,
// 270° the far top.

/** camera distance in ring radii: smaller = stronger perspective (near side larger) */
export const K = 5;
const rad = (d: number) => (d * Math.PI) / 180;

export interface Breakpoint {
  phi0: number;
  rcap: number;
  pinH: (R: number) => number;
  phone: boolean;
}

export function breakpoint(W: number): Breakpoint {
  // phone keeps a 28px side inset so the end labels have room above the ring ends
  if (W <= 640) return { phi0: 14, rcap: (W - 56) / 2.02, pinH: (R) => 0.07 * R, phone: true };
  if (W < 1024) return { phi0: 15, rcap: 0.4 * W, pinH: (R) => Math.min(0.055 * R, 18), phone: false };
  // desktop: a plinth about as wide as the headline, seen from high enough to feel like a floor
  return { phi0: 13, rcap: Math.min(0.32 * W, 480), pinH: (R) => Math.min(0.05 * R, 24), phone: false };
}

/** Projected vertical extent of the ring, as a multiple of R. */
export const extent = (phiDeg: number) => {
  const p = rad(phiDeg);
  return Math.sin(p) * (K / (K - Math.cos(p)) + K / (K + Math.cos(p)));
};

export interface Geo {
  W: number;
  H: number;
  phi: number;
  R: number;
  cx: number;
  cy: number;
  /** y of the far-most point (top of the ring) */
  yTop: number;
  /** y of the near-most point (bottom of the ring) */
  yNear: number;
  /** vertical middle of the ring, where the caption sits */
  yMid: number;
}

/**
 * `phiR` fixes the ring size: the pointer can tip the camera (phi) without the ring
 * growing or shrinking. It defaults to phi.
 */
export function geometry(W: number, H: number, phi: number, rcap: number, phiR = phi): Geo {
  const p = rad(phi);
  const R = Math.max(0, Math.min(rcap, (H - 28) / extent(phiR)));
  const cx = W / 2;
  const cy = H - 20 - R * Math.sin(p) * (K / (K - Math.cos(p)));
  const yTop = cy - R * Math.sin(p) * (K / (K + Math.cos(p)));
  const yNear = H - 20;
  return { W, H, phi, R, cx, cy, yTop, yNear, yMid: (yTop + yNear) / 2 };
}

export interface Proj {
  x: number;
  y: number;
  /** perspective scale at this point (>1 near, <1 far) */
  s: number;
  t: number;
}

/** World point on the ring at angle θ, lifted `lift` world units straight up, projected. */
export function project(g: Geo, thetaDeg: number, lift = 0): Proj {
  const t = rad(thetaDeg);
  const p = rad(g.phi);
  const s = K / (K - Math.sin(t) * Math.cos(p));
  return {
    x: g.cx + g.R * Math.cos(t) * s,
    y: g.cy + (g.R * Math.sin(t) * Math.sin(p) - lift * Math.cos(p)) * s,
    s,
    t: thetaDeg,
  };
}

export interface LUT {
  pts: Proj[];
  cum: number[];
  L: number;
}

/** Projected polyline from θa to θb (either direction) with cumulative arc length. */
export function buildLUT(g: Geo, a: number, b: number, step = 0.25): LUT {
  const n = Math.max(1, Math.round(Math.abs(b - a) / step));
  const pts: Proj[] = [];
  for (let i = 0; i <= n; i++) pts.push(project(g, a + ((b - a) * i) / n));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, cum, L: cum[cum.length - 1] };
}

/** Point (and its θ, s) at arc length d along a LUT. */
export function atLen(lut: LUT, d: number): Proj {
  const dist = Math.min(lut.L, Math.max(0, d));
  let lo = 1;
  let hi = lut.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lut.cum[mid] < dist) lo = mid + 1;
    else hi = mid;
  }
  const A = lut.pts[lo - 1];
  const B = lut.pts[lo];
  const seg = lut.cum[lo] - lut.cum[lo - 1] || 1;
  const k = (dist - lut.cum[lo - 1]) / seg;
  return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, s: A.s + (B.s - A.s) * k, t: A.t + (B.t - A.t) * k };
}

export const toPath = (pts: { x: number; y: number }[]) =>
  pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

// ---- stations ----------------------------------------------------------------

export const NEAR_FROM = 168; // Agency
export const NEAR_TO = 12; // AI
export const BACK_TO = NEAR_FROM - 360; // −192: back over the far side to Agency

export const STATIONS = ["Agency", "DSP", "Exchange auction", "Publisher", "Person", "Impression log", "ETL", "Reporting", "AI"];
export const PERSON = 4;
export const EXCHANGE = 2;
export const LAST = STATIONS.length - 1;

export const CAPTIONS = [
  "Agency plans the campaign",
  "DSP decides to bid",
  "Exchange runs the auction",
  "Publisher serves the ad",
  "A person sees it",
  "Logged as an impression",
  "ETL cleans and joins it",
  "Reporting measures it",
  "AI learns and recommends",
  "Back to the agency",
];
export const STILL_CAPTION = "From the ad to the data, and back again";

/** Arc-length positions of the 9 stations along the near LUT: equal spacing, Person at θ=90°. */
export function stationsOn(near: LUT) {
  return STATIONS.map((_, j) => {
    const d = (j * near.L) / LAST;
    return { d, ...atLen(near, d) };
  });
}

// ---- timing -----------------------------------------------------------------

export const CYCLE = 18.6;

export const easeInOutSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const mix = (x: number) => 0.6 * x + 0.4 * easeInOutSine(x);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

type Key = { t0: number; t1: number; u0: number; u1: number; ease: (x: number) => number };
// four legs with dwells between them: the auction (u=2), the person (u=4), ETL (u=6)
const KEYS: Key[] = [
  { t0: 0.3, t1: 2.6, u0: 0, u1: 2, ease: easeInOutSine },
  { t0: 3.9, t1: 6.2, u0: 2, u1: 4, ease: easeInOutSine },
  { t0: 7.3, t1: 9.6, u0: 4, u1: 6, ease: mix },
  { t0: 10.0, t1: 12.3, u0: 6, u1: 8, ease: mix },
];

/** Mover position in station units (0 = Agency … 8 = AI) at film time t. */
export function uAt(t: number): number {
  for (const k of KEYS) {
    if (t < k.t0) return k.u0;
    if (t <= k.t1) return k.u0 + (k.u1 - k.u0) * k.ease((t - k.t0) / (k.t1 - k.t0));
  }
  return LAST;
}

/** When the mover reaches each station (Agency is lit at 0.2 s before it moves). */
export const CROSS: number[] = STATIONS.map((_, j) => {
  if (j === 0) return 0.2;
  let lo = 0;
  let hi = 12.3;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (uAt(mid) >= j - 1e-9) hi = mid;
    else lo = mid;
  }
  return hi;
});

export const T = {
  moverIn: 0.05,
  moverInEnd: 0.35,
  /** three bids rise together and hold ~0.9s before the losers drop */
  auction: 2.6,
  morph0: 6.4,
  morph1: 7.0,
  etl0: 9.6,
  etl1: 10.0,
  ai: 12.3,
  /** the return point leaves AI (after the bloom has played) */
  back0: 13.6,
  /** "Back to the agency" shows once the return point is over the far side */
  backCaption: 14.6,
  back1: 15.6,
  erase0: 16.9,
  erase1: 17.9,
  capOut: 17.6,
};

/** captions change a beat before the mover arrives, so the words lead the eye */
export const CAPTION_LEAD = 0.3;

/**
 * The film opens just before the person: a first-time visitor sees the ad become data
 * and reach the AI within a few seconds, with the ad half already lit behind it.
 * Every later loop plays the whole story from the agency.
 */
export const START_AT = 5.3;

/** Which caption shows at time t (−1 = none). */
export function captionAt(t: number): number {
  if (t < CROSS[0] || t >= T.capOut) return -1;
  if (t >= T.backCaption) return CAPTIONS.length - 1;
  let idx = 0;
  for (let j = 0; j < CROSS.length; j++) if (CROSS[j] - (j ? CAPTION_LEAD : 0) <= t) idx = j;
  return idx;
}

/** Erase cursor as a fraction 0..1 of the whole lit length. */
export const eraseAt = (t: number) => (t < T.erase0 ? 0 : t >= T.erase1 ? 1 : easeInOutSine((t - T.erase0) / (T.erase1 - T.erase0)));

/** The time the erase cursor passes a fraction f of the lit length. */
export const eraseTimeFor = (f: number) => T.erase0 + ((T.erase1 - T.erase0) * Math.acos(1 - 2 * clamp01(f))) / Math.PI;
