import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePref } from "../theme";

const NEXT: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemePref, string> = { system: "Match device", light: "Light", dark: "Dark" };

/** One button that cycles: match device → light → dark. */
export function ThemeToggle({ className = "icon-btn" }: { className?: string }) {
  const { pref, resolved, choose } = useTheme();
  const Icon = pref === "system" ? Monitor : pref === "light" ? Sun : Moon;
  const label = `Theme: ${LABEL[pref]}${pref === "system" ? ` (${resolved})` : ""}. Switch to ${LABEL[NEXT[pref]].toLowerCase()}.`;
  return (
    <button type="button" className={className} onClick={() => choose(NEXT[pref])} aria-label={label} title={label}>
      <Icon size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
