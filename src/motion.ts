import { useEffect } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Fades `[data-reveal]` elements in as they scroll into view. Content stays visible
 * if JS never runs or the visitor prefers reduced motion: the hidden state is
 * only applied once the `reveal-ready` class is on <html>.
 * `deps` re-scans when the set of elements changes (for example a new lens).
 */
export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    if (reducedMotion() || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    root.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    document.querySelectorAll("[data-reveal]:not(.is-in)").forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => () => document.documentElement.classList.remove("reveal-ready"), []);
}

/** Moves the spotlight on any `.card` under the pointer (--mx / --my), and gives its relative position (--px / --py) for the lab cards' tilt. */
export function useSpotlight() {
  useEffect(() => {
    if (window.matchMedia("(hover: none)").matches) return;
    const onMove = (ev: PointerEvent) => {
      const card = (ev.target as Element | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
      card.style.setProperty("--px", ((ev.clientX - r.left) / r.width).toFixed(3));
      card.style.setProperty("--py", ((ev.clientY - r.top) / r.height).toFixed(3));
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);
}
