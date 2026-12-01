import { useEffect, useRef } from "react";
import { useReducedMotion } from "../theme";
import {
  BACK_TO,
  CAPTIONS,
  CROSS,
  CYCLE,
  EXCHANGE,
  LAST,
  NEAR_FROM,
  NEAR_TO,
  PERSON,
  START_AT,
  STATIONS,
  STILL_CAPTION,
  T,
  atLen,
  breakpoint,
  buildLUT,
  captionAt,
  clamp01,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  eraseAt,
  eraseTimeFor,
  geometry,
  project,
  stationsOn,
  toPath,
  uAt,
  type Geo,
  type LUT,
} from "./horizon";

// Horizon Ring: a true circle lying on a stage below the buttons, seen in perspective.
// The near half carries the ad left to right (ink, then the brand gradient from the
// person onward); the far half carries recommendations back to the agency.
// React renders a static skeleton once; one requestAnimationFrame loop writes attributes.

type RGB = [number, number, number];
const hex = (v: string): RGB => {
  const m = v.trim().replace("#", "");
  const n = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
};
const lerpRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const win = (a: number, b: number, L: number) => (b - a <= 0.01 ? `0 ${L + 2}` : `0 ${a.toFixed(1)} ${(b - a).toFixed(1)} ${(L + 2).toFixed(1)}`);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** px between the ring's ends and the "Agency" / "AI" labels; END_RIPPLE stays inside it */
const ANCHOR_GAP = 34;
const END_RIPPLE = 26;
/** dots in the return comet's tail */
const TAIL = 7;

const SR_TEXT =
  "Diagram: an ad moves from an agency through a DSP, an exchange auction and a publisher until a person sees it; that impression is logged, cleaned by ETL, measured in reporting and read by AI, whose recommendations go back to the agency.";

type Loops = { __afLoops?: number };

export function AdFlow() {
  // ?af=still shows the reduced-motion frame, for QA without changing OS settings
  const reduced = useReducedMotion() || new URLSearchParams(location.search).get("af") === "still";
  const fig = useRef<HTMLElement>(null);

  useEffect(() => {
    const f = fig.current;
    if (!f) return;
    const svg = f.querySelector("svg")!;
    const $ = <E extends Element>(sel: string) => f.querySelector<E>(sel)!;
    const $$ = <E extends Element>(sel: string) => Array.from(f.querySelectorAll<E>(sel));
    const el = {
      nearL: $<SVGPathElement>(".af-near-l"),
      nearR: $<SVGPathElement>(".af-near-r"),
      farL: $<SVGPathElement>(".af-far-l"),
      farR: $<SVGPathElement>(".af-far-r"),
      litF: $<SVGPathElement>(".af-lit-f"),
      litB: $<SVGPathElement>(".af-lit-b"),
      litD: $<SVGPathElement>(".af-lit-d"),
      bidGlow: $<SVGCircleElement>(".af-bid-glow"),
      plinth: $<SVGPathElement>(".af-plinth"),
      tail: $$<SVGCircleElement>(".af-tail"),
      gradRest: $<SVGLinearGradientElement>("#af-split-rest"),
      gradLit: $<SVGLinearGradientElement>("#af-split-lit"),
      depth: $<SVGLinearGradientElement>("#af-depth"),
      maskRect: $<SVGRectElement>("#af-depth-mask rect"),
      floor: $<SVGEllipseElement>(".af-floor"),
      dots: $$<SVGCircleElement>(".af-dot"),
      pins: $$<SVGLineElement>(".af-pin"),
      caps: $$<SVGCircleElement>(".af-cap"),
      ticks: $$<SVGLineElement>(".af-tick"),
      ripples: $$<SVGEllipseElement>(".af-ripple"),
      chevron: $<SVGPathElement>(".af-chevron"),
      stillSq: $<SVGRectElement>(".af-still-sq"),
      stillDot: $<SVGCircleElement>(".af-still-dot"),
      mover: $<SVGRectElement>(".af-mover"),
      moverGlow: $<SVGCircleElement>(".af-mover-glow"),
      moverGlowGrad: $<SVGRadialGradientElement>("#af-mglow"),
      ret: $<SVGCircleElement>(".af-ret"),
      retGlow: $<SVGCircleElement>(".af-ret-glow"),
      caption: $<HTMLParagraphElement>(".af-caption"),
      anchorL: $<HTMLSpanElement>(".af-anchor-l"),
      anchorR: $<HTMLSpanElement>(".af-anchor-r"),
    };
    const rails = [el.nearL, el.nearR, el.farL, el.farR];
    const set = (e: Element, a: Record<string, string | number>) => {
      for (const k in a) e.setAttribute(k, typeof a[k] === "number" ? (a[k] as number).toFixed(2) : (a[k] as string));
    };

    // QA: ?af=<seconds> freezes the film at that moment
    const qs = new URLSearchParams(location.search).get("af");
    const freeze = qs !== null && !Number.isNaN(parseFloat(qs)) ? Math.min(CYCLE - 0.001, Math.max(0, parseFloat(qs))) : null;

    // ---- colours from CSS tokens (re-read on theme change) ----
    let ink: RGB = [255, 255, 255];
    let g1: RGB = [147, 88, 247];
    let g2: RGB = [97, 151, 238];
    let g3: RGB = [16, 215, 226];
    let glowOn = true;
    const readColors = () => {
      const cs = getComputedStyle(f);
      ink = hex(cs.getPropertyValue("--af-ink") || "#fff");
      g1 = hex(cs.getPropertyValue("--af-g1") || "#9358f7");
      g2 = hex(cs.getPropertyValue("--af-g2") || "#6197ee");
      g3 = hex(cs.getPropertyValue("--af-g3") || "#10d7e2");
      glowOn = (parseFloat(cs.getPropertyValue("--af-glow")) || 0) > 0;
    };

    // ---- geometry ----
    let g: Geo | null = null;
    let near: LUT | null = null;
    let back: LUT | null = null;
    let nearHalf = 0;
    let dataHalf: LUT | null = null;
    let farHalf = 0;
    let st: ReturnType<typeof stationsOn> = [];
    let pinH = 10;
    let phone = false;
    let phi0 = 10;
    let phiTarget = 10;
    let phi = 10;
    let erasePin: number[] = [];
    /** per station: 0.55 at the far sides of the near half … 1 at the front (depth cue) */
    let dm: number[] = [];
    let gx1 = 0;
    let gx2 = 1;
    let hidden = false;

    /** colour of the split gradient at x, for data marks (ink side clamps to violet) */
    const colourAt = (x: number): RGB => {
      const fx = (x - gx1) / (gx2 - gx1);
      if (fx <= 0.53) return g1;
      if (fx <= 0.765) return lerpRGB(g1, g2, (fx - 0.53) / 0.235);
      return lerpRGB(g2, g3, clamp01((fx - 0.765) / 0.235));
    };
    const stationColour = (j: number) => (j < PERSON ? ink : colourAt(st[j].x));

    /** builds every path and static position; `measure` also re-fits the end labels */
    const layout = (measure = true) => {
      const W = f.clientWidth;
      const H = f.clientHeight;
      const bp = breakpoint(W);
      phone = bp.phone;
      const geo = geometry(W, H, phi, bp.rcap, phi0);
      hidden = W < 300 || H < 60 || geo.R < 120;
      f.classList.toggle("is-hidden", hidden);
      if (hidden) return;
      g = geo;
      pinH = bp.pinH(geo.R);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      near = buildLUT(geo, NEAR_FROM, NEAR_TO);
      back = buildLUT(geo, NEAR_TO, BACK_TO);
      // the ring is four quarter-paths so the near half can be drawn heavier than the far half
      const nl = buildLUT(geo, 90, 180);
      const nr = buildLUT(geo, 90, 0);
      const fl = buildLUT(geo, 180, 270);
      const fr = buildLUT(geo, 0, -90);
      nearHalf = nl.L;
      farHalf = fl.L;
      set(el.nearL, { d: toPath(nl.pts) });
      set(el.nearR, { d: toPath(nr.pts) });
      set(el.farL, { d: toPath(fl.pts) });
      set(el.farR, { d: toPath(fr.pts) });
      st = stationsOn(near);
      dm = st.map((p) => 0.55 + 0.45 * clamp01(((p.y - geo.yTop) / (geo.yNear - geo.yTop) - 0.5) / 0.5));
      // a faint second rim just under the front: the edge of the plinth the ring sits on
      const nearHalfPts = buildLUT(geo, 0, 180).pts.map((q) => ({ x: q.x, y: q.y + 3.5 * q.s }));
      set(el.plinth, { d: toPath(nearHalfPts) });
      set(el.litF, { d: toPath(near.pts) });
      set(el.litB, { d: toPath(back.pts) });
      // the data half is drawn again on top, heavier: the colour weight sits with the AI
      dataHalf = buildLUT(geo, 90, NEAR_TO);
      set(el.litD, { d: toPath(dataHalf.pts) });
      gx1 = geo.cx - 1.02 * geo.R;
      gx2 = geo.cx + 1.02 * geo.R;
      for (const gr of [el.gradRest, el.gradLit]) set(gr, { x1: gx1, x2: gx2, y1: 0, y2: 0 });
      set(el.depth, { x1: 0, x2: 0, y1: geo.yTop, y2: geo.yNear });
      set(el.maskRect, { x: 0, y: 0, width: W, height: H });
      // the floor glow sits under the front of the ring, where the person sees the ad
      set(el.floor, {
        cx: geo.cx,
        cy: geo.yNear - 0.25 * (geo.yNear - geo.yTop),
        rx: 0.62 * geo.R,
        ry: 0.62 * geo.R * Math.sin((geo.phi * Math.PI) / 180) * 2.4,
      });
      // stations: a floor dot always; a pin rises only when the mover arrives
      st.forEach((p, j) => {
        const c = css(stationColour(j));
        set(el.dots[j], { cx: p.x, cy: p.y, r: (phone ? 1.6 : 2.2) * p.s * dm[j] });
        el.dots[j].style.fill = c;
        set(el.pins[j], { x1: p.x, y1: p.y, x2: p.x, y2: p.y });
        el.pins[j].style.stroke = c;
        el.pins[j].style.strokeWidth = (1.05 * p.s).toFixed(2);
        set(el.caps[j], { cx: p.x, cy: p.y, r: (phone ? 1.8 : 2.6) * p.s * dm[j] });
        el.caps[j].style.fill = c;
      });
      const total = near.L + back.L;
      erasePin = st.map((p) => eraseTimeFor(p.d / total));
      // still frame: a chevron on the far top pointing back toward the agency, plus the two forms
      const tip = project(geo, 270);
      const a = (35 * Math.PI) / 180;
      const arm = 8;
      set(el.chevron, {
        d: `M${(tip.x + arm * Math.cos(a)).toFixed(1)} ${(tip.y - arm * Math.sin(a)).toFixed(1)}L${tip.x.toFixed(1)} ${tip.y.toFixed(1)}L${(tip.x + arm * Math.cos(a)).toFixed(1)} ${(tip.y + arm * Math.sin(a)).toFixed(1)}`,
      });
      const sq = st[EXCHANGE];
      const side = 9 * sq.s;
      set(el.stillSq, { x: sq.x - side / 2, y: sq.y - side / 2, width: side, height: side });
      el.stillSq.style.fill = css(ink);
      const dt = st[6];
      set(el.stillDot, { cx: dt.x, cy: dt.y, r: 4.5 * dt.s });
      el.stillDot.style.fill = css(colourAt(dt.x));
      // caption at the middle of the ring
      el.caption.style.left = `${geo.cx}px`;
      el.caption.style.top = `${geo.yMid}px`;
      el.caption.style.maxWidth = `${1.25 * geo.R}px`;
      placeAnchors(geo);
      if (measure) fitAnchors();
      if (import.meta.env.DEV && measure) {
        const actions = f.parentElement?.querySelector(".hero-actions")?.getBoundingClientRect();
        const box = f.getBoundingClientRect();
        const gaps = st.slice(1).map((p, j) => p.d - st[j].d);
        console.assert(!actions || box.top - actions.bottom >= 32, "[horizon] ring too close to the buttons");
        console.assert(Math.min(...gaps) >= 36 || bp.phone, "[horizon] stations too close", Math.min(...gaps));
      }
    };

    // "Agency" and "AI": outside the ends on wider screens, above the ends on phones
    const placeAnchors = (geo: Geo) => {
      const aL = project(geo, NEAR_FROM);
      const aR = project(geo, NEAR_TO);
      for (const a of [el.anchorL, el.anchorR]) a.classList.toggle("is-phone", phone);
      if (phone) {
        // centred above each end, nudged inward if that would crowd the screen edge
        const lift = 26; // clears the AI bloom's glow
        el.anchorL.style.right = "";
        for (const [a, p] of [[el.anchorL, aL], [el.anchorR, aR]] as const) {
          const w = a.offsetWidth || 30;
          const left = Math.min(Math.max(p.x - w / 2, 12), geo.W - 12 - w);
          a.style.left = `${left}px`;
          a.style.top = `${p.y - lift}px`;
        }
      } else {
        el.anchorL.style.left = "";
        el.anchorL.style.right = `${geo.W - (aL.x - ANCHOR_GAP)}px`;
        el.anchorL.style.top = `${aL.y}px`;
        el.anchorR.style.left = `${aR.x + ANCHOR_GAP}px`;
        el.anchorR.style.top = `${aR.y}px`;
      }
    };

    const fitAnchors = () => {
      if (!g) return;
      placeAnchors(g); // widths are known now (fonts loaded), so phone labels can be centred exactly
      const W = g.W;
      const fb = f.getBoundingClientRect();
      const ok = [el.anchorL, el.anchorR].every((a) => {
        a.style.visibility = "hidden";
        const r = a.getBoundingClientRect();
        return r.left - fb.left >= 8 && r.right - fb.left <= W - 8;
      });
      for (const a of [el.anchorL, el.anchorR]) a.style.visibility = ok ? "visible" : "hidden";
    };

    // ---- caption ----
    let shownCaption = -2;
    let swapTimer = 0;
    const setCaption = (idx: number) => {
      el.caption.textContent = idx < 0 ? "" : CAPTIONS[idx];
      el.caption.classList.toggle("is-empty", idx < 0);
      // the data half of the story speaks in the headline's gradient
      el.caption.classList.toggle("is-data", idx > PERSON && idx <= LAST);
    };
    const showCaption = (idx: number, immediate = false) => {
      if (idx === shownCaption) return;
      shownCaption = idx;
      window.clearTimeout(swapTimer);
      if (immediate) {
        setCaption(idx);
        el.caption.classList.remove("is-out", "is-in");
        return;
      }
      el.caption.classList.add("is-out");
      swapTimer = window.setTimeout(() => {
        setCaption(idx);
        el.caption.classList.remove("is-out");
        el.caption.classList.add("is-in");
        void el.caption.offsetWidth; // restart the entry transition
        el.caption.classList.remove("is-in");
      }, 260);
    };

    // ---- stations: rest = floor dot; arrival = pin rises, then settles low ----
    const stationState = (t: number, j: number) => {
      const arrive = (since: number) => {
        if (since < 0) return { h: 0, v: 0, cap: 0 };
        if (since < 0.2) {
          const k = easeOutCubic(since / 0.2);
          return { h: k, v: 0.9 * k, cap: 0.9 * k };
        }
        const k = easeOutCubic(clamp01((since - 0.2) / 1.0));
        return { h: lerp(1, 0.55, k), v: lerp(0.9, 0.45, k), cap: lerp(0.9, 0.45, k) };
      };
      let s = arrive(t - CROSS[j]);
      if (j === 0 && t >= T.back1) {
        const again = arrive(t - T.back1);
        s = { h: Math.max(s.h, again.h), v: Math.max(s.v, again.v), cap: Math.max(s.cap, again.cap) };
      }
      if (j === EXCHANGE) {
        // three bids rise together and hold; then the winner lifts clear and the losers drop
        const a = T.auction;
        if (t >= a + 0.08 && t < a + 0.3) s = { h: easeOutCubic((t - a - 0.08) / 0.22), v: 0.9, cap: 0.9 };
        else if (t >= a + 0.3 && t < a + 0.9) s = { h: 1, v: 0.9, cap: 0.9 };
        else if (t >= a + 0.9 && t < a + 1.15) {
          const k = easeOutCubic((t - a - 0.9) / 0.25);
          s = { h: lerp(1, 1.45, k), v: lerp(0.9, 1, k), cap: lerp(0.9, 1, k) };
        } else if (t >= a + 1.15 && t < a + 2.0) s = { h: 1.45, v: 1, cap: 1 };
        else if (t >= a + 2.0 && t < a + 2.8) {
          const k = easeInOutSine((t - a - 2.0) / 0.8);
          s = { h: lerp(1.45, 0.55, k), v: lerp(1, 0.45, k), cap: lerp(1, 0.45, k) };
        }
      }
      if (t >= erasePin[j]) {
        const k = clamp01((t - erasePin[j]) / 0.4);
        s = { h: s.h * (1 - k), v: s.v * (1 - k), cap: s.cap * (1 - k) };
      }
      if (t >= T.erase1 + 0.4) s = { h: 0, v: 0, cap: 0 };
      return s;
    };

    const ripple = (e: SVGEllipseElement, t: number, t0: number, theta: number, rho: number, dur: number, colour: RGB, peak: number) => {
      const k = (t - t0) / dur;
      if (!g || k < 0 || k > 1) return false;
      const c = project(g, theta);
      const r = rho * easeOutCubic(k);
      set(e, { cx: c.x, cy: c.y, rx: r * c.s, ry: r * Math.sin((g.phi * Math.PI) / 180) * c.s, opacity: peak * (1 - k) });
      e.style.stroke = css(colour);
      return true;
    };

    // ---- one frame of the film (pure function of film time t) ----
    const draw = (t: number) => {
      if (!g || !near || !back) return;
      const R = g.R;
      const Ln = near.L;
      const Lb = back.L;
      const e = eraseAt(t) * (Ln + Lb);
      const erasing = t >= T.erase0;
      const done = t >= T.erase1;
      const u = uAt(t);

      // lit forward path, with a swell when the AI reads it
      let fa = 0;
      let fb = 0;
      if (t >= T.moverIn && !done) {
        fb = t < T.ai ? (u * Ln) / LAST : Ln;
        if (erasing) fa = Math.min(e, Ln);
      }
      set(el.litF, { "stroke-dasharray": win(fa, fb, Ln) });
      const half = Ln / 2;
      const dL = dataHalf ? dataHalf.L : half;
      set(el.litD, { "stroke-dasharray": win(Math.max(0, fa - half), Math.max(0, fb - half), dL) });
      let width = 2.4;
      if (t >= T.ai && t < T.ai + 0.9) {
        const k = (t - T.ai) / 0.9;
        width = k < 0.28 ? lerp(2.4, 3.6, easeOutCubic(k / 0.28)) : lerp(3.6, 2.4, easeInOutSine((k - 0.28) / 0.72));
      }
      el.litD.style.strokeWidth = width.toFixed(2);

      // lit back path: brighter while the return point travels
      let ba = 0;
      let bb = 0;
      const bProg = t < T.back0 ? 0 : t < T.back1 ? easeInOutSine((t - T.back0) / (T.back1 - T.back0)) : 1;
      if (t >= T.back0 && !done) {
        bb = bProg * Lb;
        if (erasing) ba = Math.max(0, e - Ln);
      }
      set(el.litB, { "stroke-dasharray": win(ba, bb, Lb) });
      // bright while the return travels; then it settles well below the near half, keeping the depth
      el.litB.style.opacity = (t < T.back1 ? 0.8 : lerp(0.8, 0.35, clamp01((t - T.back1) / 0.6))).toFixed(3);

      // stations
      const inAuction = !phone && t >= T.auction && t < T.auction + 1.4;
      st.forEach((p, j) => {
        const s = stationState(t, j);
        const fade = 0.6 + 0.4 * ((dm[j] - 0.55) / 0.45);
        const hide = j === EXCHANGE && inAuction ? 0 : 1; // the bid bars stand in for the exchange pin
        const top = project(g!, p.t, pinH * dm[j] * s.h);
        set(el.pins[j], { x2: top.x, y2: top.y });
        el.pins[j].style.opacity = (s.v * fade * hide).toFixed(3);
        set(el.caps[j], { cx: top.x, cy: top.y });
        el.caps[j].style.opacity = (s.cap * fade * hide).toFixed(3);
      });

      // the auction: three bids rise as bars of different heights; the highest turns violet and
      // glows while the other two fade; then they clear and the exchange pin returns
      const ex = st[EXCHANGE];
      const A = T.auction;
      const H = pinH * dm[EXCHANGE] * 1.25;
      const bids = [
        { off: -16, h: 0.55, at: A },
        { off: 0, h: 1, at: A + 0.06 },
        { off: 16, h: 0.78, at: A + 0.12 },
      ];
      bids.forEach((b, i) => {
        if (phone) {
          el.ticks[i].style.opacity = "0";
          return;
        }
        const rise = t < b.at ? 0 : easeOutCubic(clamp01((t - b.at) / 0.22));
        const win = i === 1;
        const decide = clamp01((t - A - 0.55) / 0.3); // the winner is decided
        const clear = clamp01((t - A - 1.15) / 0.25); // everything clears
        const height = H * b.h * rise * (win ? 1 + 0.6 * easeOutCubic(decide) : 1);
        const base = atLen(near!, ex.d + b.off);
        const top = project(g!, base.t, height);
        set(el.ticks[i], { x1: base.x, y1: base.y, x2: top.x, y2: top.y });
        const op = win ? 0.9 : lerp(0.75, 0.2, decide);
        el.ticks[i].style.opacity = (op * rise * (1 - clear)).toFixed(3);
        el.ticks[i].style.stroke = win ? css(lerpRGB(ink, g1, decide)) : css(ink);
        if (win) {
          if (glowOn && decide > 0) set(el.bidGlow, { cx: top.x, cy: top.y, r: 9 * base.s, opacity: decide * (1 - clear) });
          else el.bidGlow.setAttribute("opacity", "0");
        }
      });

      // ripples: person, AI (twice), agency on return; the end ones stay clear of the labels
      const evts: [number, number, number, number, RGB, number][] = [
        [T.morph0 + 0.2, st[PERSON].t, 0.07 * R, 1.0, ink, 0.5],
        [T.ai, st[LAST].t, Math.min(0.06 * R, END_RIPPLE), 1.2, g3, 0.65],
        [T.ai + 0.3, st[LAST].t, Math.min(0.06 * R, END_RIPPLE), 1.2, g3, 0.65],
        [T.back1, st[0].t, Math.min(0.035 * R, END_RIPPLE), 0.9, ink, 0.45],
      ];
      let slot = 0;
      for (const ev of evts) {
        if (slot >= el.ripples.length) break;
        if (ripple(el.ripples[slot], t, ...ev)) slot++;
      }
      for (; slot < el.ripples.length; slot++) el.ripples[slot].setAttribute("opacity", "0");

      // the mover: an ink square (the ad) that rounds into a data circle at the person
      if (t < T.moverIn || t > T.back0 + 0.4) {
        el.mover.setAttribute("opacity", "0");
        el.moverGlow.setAttribute("opacity", "0");
      } else {
        const p = atLen(near, (u * Ln) / LAST);
        const scaleIn = t < T.moverInEnd ? easeOutCubic((t - T.moverIn) / (T.moverInEnd - T.moverIn)) : 1;
        const mdur = T.morph1 - T.morph0;
        // scale pops first, the corners round 80ms behind, so the square visibly becomes a circle
        let size = 1;
        if (t >= T.morph0 && t < T.morph0 + 0.45 * mdur) size = lerp(1, 1.45, easeOutCubic((t - T.morph0) / (0.45 * mdur)));
        else if (t >= T.morph0 + 0.45 * mdur && t < T.morph1) size = lerp(1.45, 1.15, easeInOutSine((t - T.morph0 - 0.45 * mdur) / (0.55 * mdur)));
        else if (t >= T.morph1) size = 1.15;
        const round = clamp01((t - T.morph0 - 0.08) / (mdur - 0.08));
        const morph = easeInOutCubic(round);
        if (t >= T.etl0 && t < T.etl1) size *= 1 - 0.2 * Math.sin((Math.PI * (t - T.etl0)) / (T.etl1 - T.etl0));
        if (t >= T.ai && t < T.ai + 0.3) size = lerp(1.15, 1.6, easeOutCubic((t - T.ai) / 0.3));
        else if (t >= T.ai + 0.3 && t < T.ai + 0.8) size = lerp(1.6, 1.25, easeInOutSine((t - T.ai - 0.3) / 0.5));
        else if (t >= T.ai + 0.8) size = 1.25;
        const fade = t < T.back0 ? 1 : 1 - clamp01((t - T.back0) / 0.4);
        const side = (phone ? 9 : Math.max(12, 0.028 * R)) * p.s * scaleIn * size;
        const colour = lerpRGB(ink, colourAt(p.x), morph);
        // a slightly softened square reads as an object, not a stray pixel
        set(el.mover, { x: p.x - side / 2, y: p.y - side / 2, width: side, height: side, rx: Math.max(1.5, (side / 2) * morph), opacity: fade });
        el.mover.style.fill = css(colour);
        if (glowOn) {
          const lift = t >= T.etl0 && t < T.etl1 ? 1.4 : t >= T.ai && t < T.ai + 1.2 ? 1.6 : 1;
          set(el.moverGlow, { cx: p.x, cy: p.y, r: (phone ? 10 : 16) * p.s * Math.min(size, 1.4), opacity: Math.min(1, (0.35 + 0.65 * morph) * fade * lift) });
          el.moverGlowGrad.style.color = css(colour);
        } else el.moverGlow.setAttribute("opacity", "0");
      }

      // the return point: cyan over the far side, turning ink as it reaches the agency
      // the return: a small comet with a tapered tail, cyan, turning ink as it reaches the agency
      if (t < T.back0 || t > T.back1 + 0.3) {
        el.ret.setAttribute("opacity", "0");
        el.retGlow.setAttribute("opacity", "0");
        el.tail.forEach((d) => d.setAttribute("opacity", "0"));
      } else {
        const head = bProg * Lb;
        const p = atLen(back, head);
        const k = t < T.back1 - 0.5 ? 0 : clamp01((t - (T.back1 - 0.5)) / 0.5);
        const fade = t <= T.back1 ? clamp01((t - T.back0) / 0.25) : 1 - clamp01((t - T.back1) / 0.3);
        const colour = css(lerpRGB(g3, ink, k));
        set(el.ret, { cx: p.x, cy: p.y, r: 4 * p.s, opacity: fade });
        el.ret.style.fill = colour;
        if (glowOn) set(el.retGlow, { cx: p.x, cy: p.y, r: 16 * p.s, opacity: fade * (1 - k) });
        else el.retGlow.setAttribute("opacity", "0");
        el.tail.forEach((d, i) => {
          const w = 1 - (i + 1) / (TAIL + 1);
          const q = atLen(back!, Math.max(0, head - (i + 1) * 9));
          set(d, { cx: q.x, cy: q.y, r: 3.4 * w * q.s, opacity: 0.8 * w * fade * (head > (i + 1) * 9 ? 1 : 0) });
          d.style.fill = colour;
        });
      }

      // caption and anchors
      showCaption(captionAt(t), freeze !== null);
      const boostL = (t >= CROSS[0] && t < CROSS[0] + 1.4) || (t >= T.back1 && t < T.back1 + 1.4);
      const boostR = t >= T.ai && t < T.ai + 1.4;
      el.anchorL.style.opacity = boostL ? "1" : "";
      el.anchorR.style.opacity = boostR ? "1" : "";
    };

    // ---- the still frame (reduced motion): the whole story at once ----
    const drawStill = () => {
      if (!g || !near || !back) return;
      set(el.litF, { "stroke-dasharray": win(0, near.L, near.L) });
      set(el.litB, { "stroke-dasharray": win(0, back.L, back.L) });
      if (dataHalf) set(el.litD, { "stroke-dasharray": win(0, dataHalf.L, dataHalf.L) });
      st.forEach((p, j) => {
        const top = project(g!, p.t, pinH * dm[j] * 0.55);
        set(el.pins[j], { x2: top.x, y2: top.y });
        el.pins[j].style.opacity = "0.45";
        set(el.caps[j], { cx: top.x, cy: top.y });
        el.caps[j].style.opacity = "0.45";
      });
      for (const x of el.ticks) x.style.opacity = "0";
      el.bidGlow.setAttribute("opacity", "0");
      el.tail.forEach((d) => d.setAttribute("opacity", "0"));
      for (const x of [...el.ripples, el.mover, el.moverGlow, el.ret, el.retGlow]) x.setAttribute("opacity", "0");
      el.caption.textContent = STILL_CAPTION;
      el.caption.classList.remove("is-empty", "is-out", "is-in", "is-data");
    };

    // ---- setup ----
    readColors();
    const resetPhi = () => {
      phi0 = phiTarget = phi = breakpoint(f.clientWidth).phi0;
    };
    resetPhi();
    layout();

    const ro = new ResizeObserver(() => {
      resetPhi();
      layout();
      if (reduced) drawStill();
      else if (freeze !== null) draw(freeze);
    });
    ro.observe(f);

    const onTheme = () => {
      readColors();
      layout(false);
      if (reduced) drawStill();
      else if (freeze !== null) draw(freeze);
    };
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", onTheme);
    const mo = new MutationObserver(onTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    let gone = false;
    document.fonts?.ready.then(() => !gone && fitAnchors());

    const cleanup = () => {
      gone = true;
      ro.disconnect();
      mq.removeEventListener("change", onTheme);
      mo.disconnect();
      window.clearTimeout(swapTimer);
    };

    if (reduced) {
      f.classList.add("is-ready", "anchors-in");
      drawStill();
      return cleanup;
    }
    if (freeze !== null) {
      f.classList.add("is-ready", "anchors-in", "is-frozen");
      draw(freeze);
      return cleanup;
    }

    // ---- intro (once): the near half draws out from the front, then the far half closes ----
    let raf = 0;
    let running = true;
    let introStart = -1;
    let filmStart = -1;
    let pausedAt = -1;

    const intro = (ms: number) => {
      const ti = ms / 1000;
      const pn = easeInOutCubic(clamp01(ti / 0.6));
      const pf = easeInOutCubic(clamp01((ti - 0.45) / 0.65));
      el.nearL.setAttribute("stroke-dasharray", win(0, pn * nearHalf, nearHalf));
      el.nearR.setAttribute("stroke-dasharray", win(0, pn * nearHalf, nearHalf));
      el.farL.setAttribute("stroke-dasharray", win(0, pf * farHalf, farHalf));
      el.farR.setAttribute("stroke-dasharray", win(0, pf * farHalf, farHalf));
      el.dots.forEach((d, j) => {
        const delay = Math.abs(j - PERSON) * 0.04 + 0.35;
        d.style.opacity = clamp01((ti - delay) / 0.3).toFixed(3); // multiplies the CSS fill-opacity
      });
      f.classList.toggle("anchors-in", ti >= 0.8);
      return ti >= 1.3;
    };

    const frame = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      if (!running) return;
      if (introStart < 0) introStart = now;
      if (filmStart < 0) {
        if (!intro(now - introStart)) return;
        rails.forEach((r) => r.removeAttribute("stroke-dasharray"));
        el.dots.forEach((d) => (d.style.opacity = ""));
        f.classList.add("anchors-in");
        filmStart = now;
      }
      // gentle camera tip toward the pointer; the ring keeps its size
      if (Math.abs(phi - phiTarget) > 0.02) {
        phi += (phiTarget - phi) * 0.06;
        layout(false);
      }
      draw((((now - filmStart) / 1000 + START_AT) % CYCLE + CYCLE) % CYCLE);
    };

    const pause = () => {
      if (!running) return;
      running = false;
      pausedAt = performance.now();
    };
    const resume = () => {
      if (running) return;
      running = true;
      const gap = performance.now() - pausedAt;
      if (filmStart >= 0) filmStart += gap;
      if (introStart >= 0) introStart += gap;
    };
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? resume() : pause()));
    io.observe(f);
    const vis = () => (document.hidden ? pause() : resume());
    document.addEventListener("visibilitychange", vis);

    // pointer: tip the camera down a little, never past the band
    const hero = f.parentElement;
    const canHover = window.matchMedia("(hover: hover)").matches;
    const onMove = (ev: PointerEvent) => {
      if (!hero || f.clientWidth < 1024) return;
      const r = hero.getBoundingClientRect();
      const ty = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      phiTarget = phi0 - 0.5 + 0.5 * ty; // range [phi0 − 1°, phi0]
    };
    const onLeave = () => (phiTarget = phi0);
    if (canHover && hero) {
      hero.addEventListener("pointermove", onMove);
      hero.addEventListener("pointerleave", onLeave);
    }

    let started = false;
    let disposed = false;
    const start = () => {
      if (started || disposed) return;
      started = true;
      if (import.meta.env.DEV) (window as Loops).__afLoops = ((window as Loops).__afLoops ?? 0) + 1;
      rails.forEach((r) => r.setAttribute("stroke-dasharray", win(0, 0, 1)));
      el.dots.forEach((d) => (d.style.opacity = "0"));
      f.classList.add("is-ready");
      raf = requestAnimationFrame(frame);
    };
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const startTimer = window.setTimeout(start, 1200); // never wait forever on fonts
    let fontTimer = 0;
    fontsReady.then(() => {
      if (!disposed) fontTimer = window.setTimeout(start, 150);
    });

    return () => {
      // React may mount twice in development; a disposed instance must never start a loop
      disposed = true;
      if (import.meta.env.DEV && started) (window as Loops).__afLoops = ((window as Loops).__afLoops ?? 1) - 1;
      window.clearTimeout(fontTimer);
      cleanup();
      cancelAnimationFrame(raf);
      window.clearTimeout(startTimer);
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
      if (hero) {
        hero.removeEventListener("pointermove", onMove);
        hero.removeEventListener("pointerleave", onLeave);
      }
    };
  }, [reduced]);

  return (
    <figure ref={fig} className={`adflow${reduced ? " is-still" : ""}`}>
      <svg aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="af-split-rest" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: "var(--af-ink)", stopOpacity: 0.55 }} />
            <stop offset="0.47" style={{ stopColor: "var(--af-ink)", stopOpacity: 0.55 }} />
            <stop offset="0.53" style={{ stopColor: "var(--af-g1)" }} />
            <stop offset="0.765" style={{ stopColor: "var(--af-g2)" }} />
            <stop offset="1" style={{ stopColor: "var(--af-g3)" }} />
          </linearGradient>
          <linearGradient id="af-split-lit" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: "var(--af-ink)", stopOpacity: "var(--af-lit-ink)" }} />
            <stop offset="0.47" style={{ stopColor: "var(--af-ink)", stopOpacity: "var(--af-lit-ink)" }} />
            <stop offset="0.53" style={{ stopColor: "var(--af-g1)" }} />
            <stop offset="0.765" style={{ stopColor: "var(--af-g2)" }} />
            <stop offset="1" style={{ stopColor: "var(--af-g3)" }} />
          </linearGradient>
          {/* the far side of the ring recedes: a vertical luminance mask */}
          <linearGradient id="af-depth" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <mask id="af-depth-mask" maskUnits="userSpaceOnUse">
            <rect fill="url(#af-depth)" />
          </mask>
          <radialGradient id="af-floor-g">
            <stop offset="0" style={{ stopColor: "var(--af-floor-c)", stopOpacity: "var(--af-floor)" }} />
            <stop offset="1" style={{ stopColor: "var(--af-floor-c)", stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id="af-mglow">
            <stop offset="0" style={{ stopColor: "currentColor", stopOpacity: "var(--af-glow)" }} />
            <stop offset="1" style={{ stopColor: "currentColor", stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id="af-bglow">
            <stop offset="0" style={{ stopColor: "var(--af-g1)", stopOpacity: "var(--af-glow)" }} />
            <stop offset="1" style={{ stopColor: "var(--af-g1)", stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id="af-rglow">
            <stop offset="0" style={{ stopColor: "var(--af-g3)", stopOpacity: "var(--af-glow)" }} />
            <stop offset="1" style={{ stopColor: "var(--af-g3)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>

        <ellipse className="af-floor" />
        <path className="af-plinth" />
        <g className="af-rail" mask="url(#af-depth-mask)">
          <path className="af-far af-far-l" />
          <path className="af-far af-far-r" />
          <path className="af-near af-near-l" />
          <path className="af-near af-near-r" />
        </g>
        <path className="af-lit-b" strokeDasharray="0 1" />
        <path className="af-lit-f" strokeDasharray="0 1" />
        <path className="af-lit-d" strokeDasharray="0 1" />
        {STATIONS.map((s) => (
          <circle key={`d${s}`} className="af-dot" />
        ))}
        {STATIONS.map((s) => (
          <line key={s} className="af-pin" style={{ opacity: 0 }} />
        ))}
        {STATIONS.map((s) => (
          <circle key={`c${s}`} className="af-cap" style={{ opacity: 0 }} />
        ))}
        <circle className="af-bid-glow" opacity="0" />
        <line className="af-tick" style={{ opacity: 0 }} />
        <line className="af-tick" style={{ opacity: 0 }} />
        <line className="af-tick" style={{ opacity: 0 }} />
        <ellipse className="af-ripple" opacity="0" />
        <ellipse className="af-ripple" opacity="0" />
        <ellipse className="af-ripple" opacity="0" />
        <path className="af-chevron" />
        <rect className="af-still-sq" />
        <circle className="af-still-dot" />
        <circle className="af-mover-glow" opacity="0" />
        <rect className="af-mover" opacity="0" />
        <circle className="af-ret-glow" opacity="0" />
        {Array.from({ length: TAIL }, (_, i) => (
          <circle key={`t${i}`} className="af-tail" opacity="0" />
        ))}
        <circle className="af-ret" opacity="0" />
      </svg>
      <span className="af-anchor af-anchor-l" aria-hidden="true">
        Agency
      </span>
      <span className="af-anchor af-anchor-r" aria-hidden="true">
        AI
      </span>
      <p className="af-caption is-empty" aria-hidden="true" />
      <p className="sr-only">{SR_TEXT}</p>
    </figure>
  );
}
