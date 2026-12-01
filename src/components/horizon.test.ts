import { describe, expect, it } from "vitest";
import {
  BACK_TO,
  CAPTIONS,
  CROSS,
  NEAR_FROM,
  NEAR_TO,
  PERSON,
  START_AT,
  T,
  breakpoint,
  buildLUT,
  captionAt,
  eraseAt,
  eraseTimeFor,
  extent,
  geometry,
  project,
  stationsOn,
  uAt,
} from "./horizon";

const SIZES: [number, number][] = [
  [1920, 200],
  [1440, 158],
  [1366, 150],
  [1280, 141],
  [1024, 120],
  [768, 123],
  [375, 105],
];

describe("horizon geometry", () => {
  it("projects the ring's vertical extent correctly", () => {
    // sinφ·(K/(K−cosφ) + K/(K+cosφ)) with K = 5, φ = 13°
    const s = Math.sin((13 * Math.PI) / 180);
    const c = Math.cos((13 * Math.PI) / 180);
    expect(extent(13)).toBeCloseTo(s * (5 / (5 - c) + 5 / (5 + c)), 9);
    expect(extent(13)).toBeGreaterThan(extent(8));
  });

  it("puts the near point 20px above the bottom and the far point ~8px below the top", () => {
    for (const [W, H] of SIZES) {
      const bp = breakpoint(W);
      const g = geometry(W, H, bp.phi0, Infinity);
      expect(project(g, 90).y).toBeCloseTo(H - 20, 5);
      expect(project(g, 270).y).toBeCloseTo(8, 5);
    }
  });

  it("keeps the ring inside the gutters at every size (28px on phones, for the end labels)", () => {
    for (const [W, H] of SIZES) {
      const bp = breakpoint(W);
      const g = geometry(W, H, bp.phi0, bp.rcap);
      const gutter = bp.phone ? 27.5 : 16;
      expect(g.cx - g.R).toBeGreaterThanOrEqual(gutter);
      expect(g.cx + g.R).toBeLessThanOrEqual(W - gutter);
      expect(g.yTop).toBeGreaterThanOrEqual(7.9);
    }
  });

  it("sizes the desktop ring like a plinth, about as wide as the headline", () => {
    const bp = breakpoint(1440);
    // 1440×900 → stage min(16vw, 25vh) = 225px tall
    const g = geometry(1440, 225, bp.phi0, bp.rcap);
    expect(2 * g.R).toBeGreaterThan(780);
    expect(2 * g.R).toBeLessThan(940);
    expect(breakpoint(1920).rcap).toBe(480);
  });

  it("draws the near half visibly larger than the far half (real perspective)", () => {
    const bp = breakpoint(1440);
    const g = geometry(1440, 225, bp.phi0, bp.rcap);
    expect(project(g, 90).s / project(g, 270).s).toBeGreaterThan(1.45);
  });

  it("tips the camera without changing the ring's size", () => {
    const bp = breakpoint(1440);
    const a = geometry(1440, 225, bp.phi0, bp.rcap, bp.phi0);
    const b = geometry(1440, 225, bp.phi0 - 1, bp.rcap, bp.phi0);
    expect(b.R).toBe(a.R);
    expect(b.yNear).toBe(a.yNear);
    expect(b.yTop).toBeGreaterThanOrEqual(a.yTop);
  });

  it("spaces the 9 stations evenly along the near half, with the person at the front", () => {
    for (const [W, H] of SIZES) {
      const bp = breakpoint(W);
      const g = geometry(W, H, bp.phi0, bp.rcap);
      const near = buildLUT(g, NEAR_FROM, NEAR_TO);
      const st = stationsOn(near);
      expect(st).toHaveLength(9);
      expect(st[0].t).toBeCloseTo(NEAR_FROM, 3);
      expect(st[8].t).toBeCloseTo(NEAR_TO, 3);
      expect(st[PERSON].t).toBeCloseTo(90, 0);
      const gaps = st.slice(1).map((p, j) => p.d - st[j].d);
      for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 6);
      // the person sits at the near-most point, nearer than any other station
      for (const p of st) expect(p.s).toBeLessThanOrEqual(st[PERSON].s + 1e-9);
    }
  });

  it("closes the loop: the back path ends where the forward path starts", () => {
    const g = geometry(1440, 158, 8, 620);
    const back = buildLUT(g, NEAR_TO, BACK_TO);
    const near = buildLUT(g, NEAR_FROM, NEAR_TO);
    const end = back.pts[back.pts.length - 1];
    expect(end.x).toBeCloseTo(near.pts[0].x, 5);
    expect(end.y).toBeCloseTo(near.pts[0].y, 5);
    expect(back.L).toBeGreaterThan(near.L * 0.8);
  });
});

describe("horizon timing", () => {
  it("moves forward only, from agency to AI", () => {
    let last = -1;
    for (let t = 0; t <= 13; t += 0.05) {
      const u = uAt(t);
      expect(u).toBeGreaterThanOrEqual(last - 1e-9);
      last = u;
    }
    expect(uAt(0)).toBe(0);
    expect(uAt(12.3)).toBeCloseTo(8, 6);
  });

  it("reaches the person at 6.2s and morphs during the dwell there", () => {
    expect(CROSS[PERSON]).toBeCloseTo(6.2, 3);
    expect(T.morph0).toBeGreaterThan(CROSS[PERSON]);
    expect(T.morph1).toBeLessThan(7.3);
  });

  it("opens close enough to the person that the AI arrives within ~7s of the first frame", () => {
    expect(START_AT).toBeLessThan(CROSS[PERSON]);
    expect(CROSS[8] - START_AT).toBeLessThanOrEqual(7.1);
  });

  it("gives the auction a long enough dwell for three bids to read", () => {
    expect(CROSS[3] - T.auction).toBeGreaterThan(2);
  });

  it("holds every forward caption at least 1.15s", () => {
    // captions lead the mover by the same amount, so each still holds as long as its leg
    for (let j = 1; j < 8; j++) expect(CROSS[j + 1] - CROSS[j]).toBeGreaterThanOrEqual(1.15 - 1e-4);
    expect(CROSS[1] - 0.3 - CROSS[0]).toBeGreaterThanOrEqual(0.95 - 1e-6);
    // the payoff, "AI learns and recommends", holds the longest
    expect(T.backCaption - CROSS[8]).toBeGreaterThanOrEqual(2);
    // the fully lit ring holds before the erase
    expect(T.erase0 - T.back1).toBeGreaterThanOrEqual(1.2);
  });

  it("shows the captions in story order, then the return, then nothing", () => {
    const seen: number[] = [];
    for (let t = 0; t < 18.6; t += 0.02) {
      const c = captionAt(t);
      if (seen[seen.length - 1] !== c) seen.push(c);
    }
    expect(seen).toEqual([-1, ...CAPTIONS.map((_, i) => i), -1]);
  });

  it("keeps every caption short enough for a phone", () => {
    for (const c of CAPTIONS) expect(c.length).toBeLessThanOrEqual(25);
  });

  it("inverts the erase timing exactly", () => {
    for (const f of [0.1, 0.25, 0.5, 0.9]) expect(eraseAt(eraseTimeFor(f))).toBeCloseTo(f, 6);
  });
});
