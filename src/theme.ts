import { useCallback, useEffect, useState } from "react";

// The site follows the device's light/dark setting unless the visitor picks one.
// The choice is a per-visitor convenience, so a failed storage read just falls back.

export type ThemePref = "system" | "light" | "dark";
export type Theme = "light" | "dark";

const KEY = "theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function apply(pref: ThemePref) {
  const root = document.documentElement;
  if (pref === "system") delete root.dataset.theme;
  else root.dataset.theme = pref;
  try {
    if (pref === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* storage unavailable: the choice lasts for this page view */
  }
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(readPref);
  const [system, setSystem] = useState<Theme>(() => (media().matches ? "dark" : "light"));

  useEffect(() => {
    const m = media();
    const on = () => setSystem(m.matches ? "dark" : "light");
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  // Keep every useTheme() caller in sync when one of them changes the preference.
  useEffect(() => {
    const on = () => setPref(readPref());
    window.addEventListener("themechange", on);
    return () => window.removeEventListener("themechange", on);
  }, []);

  const choose = useCallback((next: ThemePref) => {
    apply(next);
    setPref(next);
    window.dispatchEvent(new Event("themechange"));
  }, []);

  const resolved: Theme = pref === "system" ? system : pref;
  return { pref, resolved, choose };
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}
