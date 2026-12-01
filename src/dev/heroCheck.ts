// Development-only QA helper (never shipped): window.__chk() measures the hero film against
// the headline, lede and buttons and reports collisions, clipping, label clashes and fold fit.

type Box = { left: number; right: number; top: number; bottom: number };

function check() {
  const hero = document.querySelector(".hero");
  const fig = hero?.querySelector<HTMLElement>(".adflow");
  if (!hero || !fig) return { error: "no hero film on this page" };
  const pad = 8;
  const grow = (r: Box, p: number): Box => ({ left: r.left - p, right: r.right + p, top: r.top - p, bottom: r.bottom + p });
  const hit = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const textBox = (el: Element) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return r;
  };
  const blocks: { name: string; r: Box }[] = [];
  const h1 = hero.querySelector(".display");
  if (h1) for (const rr of Array.from(textBox(h1).getClientRects())) blocks.push({ name: "headline", r: grow(rr, pad) });
  const lede = hero.querySelector(".hero-lede");
  if (lede) blocks.push({ name: "lede", r: grow(textBox(lede).getBoundingClientRect(), pad) });
  hero.querySelectorAll(".hero-actions > *").forEach((b, i) => blocks.push({ name: `button${i}`, r: grow(b.getBoundingClientRect(), pad) }));

  const visible = (el: Element) => {
    let e: Element | null = el;
    let op = 1;
    while (e && e !== document.body) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      op *= parseFloat(cs.opacity || "1");
      const a = e.getAttribute("opacity");
      if (a) op *= parseFloat(a);
      e = e.parentElement;
    }
    return op;
  };
  const parts = Array.from(fig.querySelectorAll("line,circle,ellipse,rect,path,span,p"))
    .filter((el) => !el.classList.contains("sr-only") && !el.classList.contains("af-floor"))
    .map((el) => ({ el, r: el.getBoundingClientRect(), op: visible(el) }))
    .filter((p) => p.op > 0.06 && p.r.width > 0 && p.r.height > 0);
  const label = (el: Element) =>
    ["SPAN", "P"].includes(el.tagName) ? `"${(el.textContent ?? "").trim().slice(0, 26)}"` : `${el.tagName}.${el.getAttribute("class") ?? ""}`;
  const collisions = new Set<string>();
  for (const p of parts) for (const b of blocks) if (hit(p.r, b.r)) collisions.add(`${label(p.el)} × ${b.name}`);
  const W = document.documentElement.clientWidth;
  const clipped = new Set(parts.filter((p) => p.r.left < 2 || p.r.right > W - 2).map((p) => `${label(p.el)} @${Math.round(p.r.left)}..${Math.round(p.r.right)}`));
  const texts = parts.filter((p) => ["SPAN", "P"].includes(p.el.tagName));
  const marks = parts.filter((p) => !["SPAN", "P", "path"].includes(p.el.tagName));
  const clash = new Set<string>();
  for (const t of texts) for (const o of marks) if (hit(grow(t.r, 1), o.r)) clash.add(`${label(t.el)} × ${label(o.el)}`);
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) if (hit(grow(texts[i].r, 2), texts[j].r)) clash.add(`${label(texts[i].el)} × ${label(texts[j].el)}`);
  const fb = fig.getBoundingClientRect();
  const act = hero.querySelector(".hero-actions")?.getBoundingClientRect();
  const ring = fig.querySelector(".af-near-l")?.getBoundingClientRect();
  const cap = fig.querySelector<HTMLElement>(".af-caption");
  return {
    viewport: `${W}x${innerHeight}`,
    gapToButtons: act ? Math.round(fb.top - act.bottom) : null,
    ringBottom: ring ? Math.round(ring.bottom) : null,
    ringBelowFold: ring ? ring.bottom > innerHeight : null,
    scrollX: document.documentElement.scrollWidth > W,
    captionFits: cap ? cap.scrollWidth <= cap.clientWidth + 1 : null,
    anchors: Array.from(fig.querySelectorAll(".af-anchor")).map((a) => getComputedStyle(a).visibility),
    collisions: [...collisions],
    clipped: [...clipped],
    clash: [...clash],
  };
}

(window as unknown as { __chk: typeof check }).__chk = check;

export {};
