import type { Stance } from "../sim/panel";
import type { Theme } from "../theme";

/**
 * Stance colours per theme, from the original Echo Panel: a diverging scale with a blue
 * positive arm, a grey midpoint and a terracotta negative arm (validated for colour-blind
 * separation there). The light ends sit under 3:1 contrast, so every answer is always
 * labelled by name too, never colour alone.
 */
export const STANCE_HEX: Record<Theme, Record<Stance, string>> = {
  light: {
    would_act: "#0040B5",
    already_customer: "#2F72E8",
    try_later: "#8AB2F6",
    maybe: "#6B7280",
    not_relevant: "#DCA084",
    would_not: "#B35A38",
    put_off: "#6A2614",
  },
  dark: {
    would_act: "#8CB8FF",
    already_customer: "#3D82F5",
    try_later: "#224A8F",
    maybe: "#8A94A6",
    not_relevant: "#7A3E2A",
    would_not: "#B9654A",
    put_off: "#EBA78A",
  },
};

/** The 3D scene's few elements: people, the sphere they stand on, its shadow. Tuned for white and black pages. */
export const SCENE: Record<
  Theme,
  { neutral: string; sphere: string; sphereOpacity: number; shadow: string; shadowOpacity: number; fog: string; bystanderOpacity: number }
> = {
  light: {
    neutral: "#5B6678",
    sphere: "#FFFFFF",
    sphereOpacity: 0.72,
    shadow: "#0B1220",
    shadowOpacity: 0.1,
    fog: "#FFFFFF",
    bystanderOpacity: 0.26,
  },
  dark: {
    neutral: "#C3CEDF",
    sphere: "#20242C",
    sphereOpacity: 0.6,
    shadow: "#000000",
    shadowOpacity: 0.5,
    fog: "#000000",
    bystanderOpacity: 0.22,
  },
};
