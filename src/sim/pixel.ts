// The identity-resolution lab's "pixel": what a tag can read from a browser with plain
// JavaScript, plus a small identity graph that resolves this browser and some made-up
// devices into one person.
//
// Nothing here makes a network request or stores anything. A real pixel would send the
// payload to a collector; this one only shows it.

export type SignalGroup = "Device" | "Screen" | "Browser" | "Locale" | "Network" | "Privacy" | "Visit";

export interface Signal {
  group: SignalGroup;
  key: string;
  label: string;
  value: string;
  /** Stable signals feed the device ID; volatile ones (time, viewport) don't. */
  stable: boolean;
}

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------

/** 32-bit FNV-1a, hex. Deterministic and fast; fine for a demo ID, not for security. */
export function fnv1a(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** A device ID built only from stable signals, so it survives a resize or a reload. */
export function deviceId(signals: Signal[]): string {
  const basis = signals
    .filter((s) => s.stable)
    .map((s) => `${s.key}=${s.value}`)
    .sort()
    .join("|");
  return `dev_${fnv1a(basis)}${fnv1a(basis.split("").reverse().join(""))}`;
}

/** Turns a user-agent string into a readable browser and OS. Rough on purpose. */
export function parseUserAgent(ua: string): { browser: string; os: string; type: "Phone" | "Tablet" | "Desktop" } {
  const os = /Windows NT/.test(ua)
    ? "Windows"
    : /iPhone|iPod/.test(ua)
      ? "iOS"
      : /iPad/.test(ua)
        ? "iPadOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Android/.test(ua)
            ? "Android"
            : /CrOS/.test(ua)
              ? "ChromeOS"
              : /Linux/.test(ua)
                ? "Linux"
                : "Unknown";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Unknown";
  const type = /iPad|Tablet/.test(ua) ? "Tablet" : /Mobi|iPhone|Android.*Mobile/.test(ua) ? "Phone" : "Desktop";
  return { browser, os, type };
}

/** The query string a real pixel would put on its request. Short keys, like real tags. */
export function pixelUrl(signals: Signal[], id: string, event = "pageview"): string {
  const pick = (k: string) => signals.find((s) => s.key === k)?.value ?? "";
  const params = new URLSearchParams({
    e: event,
    did: id,
    sr: pick("screen").replace("×", "x"),
    vp: pick("viewport").replace("×", "x"),
    dpr: pick("dpr"),
    tz: pick("timezone"),
    lang: pick("language"),
    os: pick("os"),
    br: pick("browser"),
    dt: pick("deviceType"),
    gpc: pick("gpc"),
  });
  return `https://collect.example/px.gif?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Identity graph (synthetic apart from "this browser")
// ---------------------------------------------------------------------------

export type MatchKind = "deterministic" | "probabilistic";

export interface GraphNode {
  id: string;
  label: string;
  detail: string;
  /** "you" is this browser, built from real signals. Everything else is made up. */
  real: boolean;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: MatchKind;
  confidence: number;
  reason: string;
  /** A probabilistic guess later backed by a deterministic path. */
  confirmed?: boolean;
}

export interface Graph {
  personId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** Probabilistic match score from shared household-style signals, 0..1. */
export function probabilisticScore(shared: { ipHousehold: boolean; timezone: boolean; language: boolean; activeHours: boolean }): number {
  const w = { ipHousehold: 0.55, timezone: 0.15, language: 0.1, activeHours: 0.12 };
  const score = (Object.keys(w) as (keyof typeof w)[]).reduce((acc, k) => acc + (shared[k] ? w[k] : 0), 0);
  return Math.round(score * 100) / 100;
}

export const STEPS = ["fire", "phone", "login"] as const;
export type Step = (typeof STEPS)[number];

/**
 * Builds the graph after each step:
 *  fire  → just this browser.
 *  phone → a made-up phone seen on the same household network: probabilistic link.
 *  login → the person signs in on both with the same (hashed) email: deterministic links,
 *          which also confirm the phone.
 */
export function buildGraph(you: { id: string; os: string; browser: string; timezone: string }, step: Step): Graph {
  const personId = `person_${fnv1a(you.id).slice(0, 6)}`;
  const nodes: GraphNode[] = [{ id: you.id, label: "This browser", detail: `${you.browser} on ${you.os}`, real: true }];
  const edges: GraphEdge[] = [];
  const at = STEPS.indexOf(step);

  if (at >= 1) {
    const phone = "dev_phone_synthetic";
    nodes.push({ id: phone, label: "A phone", detail: "Safari on iOS · made up", real: false });
    edges.push({
      from: you.id,
      to: phone,
      kind: "probabilistic",
      confidence: probabilisticScore({ ipHousehold: true, timezone: true, language: true, activeHours: false }),
      reason: `Same home network, same timezone (${you.timezone}), same language`,
    });
  }
  if (at >= 2) {
    const email = "hem_" + fnv1a("jordan@example.com") + fnv1a("moc.elpmaxe@nadroj");
    nodes.push({ id: email, label: "Signed-in email", detail: "Hashed, never the address · made up", real: false });
    edges.push({ from: you.id, to: email, kind: "deterministic", confidence: 1, reason: "Signed in on this browser" });
    edges.push({ from: "dev_phone_synthetic", to: email, kind: "deterministic", confidence: 1, reason: "Signed in on the phone" });
    // a deterministic path confirms the earlier probabilistic guess
    edges[0] = { ...edges[0], confirmed: true };
  }
  return { personId, nodes, edges };
}

// ---------------------------------------------------------------------------
// Browser collection (runs only when the visitor presses the button)
// ---------------------------------------------------------------------------

function gpuRenderer(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return "Not available";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    // "ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)" → "Apple M4"
    const inner = r.match(/Renderer: ([^,)]+)/)?.[1] ?? r.match(/^ANGLE \([^,]+, ([^,(]+)/)?.[1] ?? r;
    return inner.replace(/\s*\(0x[0-9A-Fa-f]+\)/, "").replace(/Direct3D.*$/, "").trim().slice(0, 60);
  } catch {
    return "Not available";
  }
}

function canvasHash(): string {
  try {
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 40;
    const ctx = c.getContext("2d");
    if (!ctx) return "Not available";
    ctx.textBaseline = "top";
    ctx.font = "16px Arial";
    ctx.fillStyle = "#f60";
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = "#069";
    ctx.fillText("identity · 😃 · 0123", 2, 15);
    return fnv1a(c.toDataURL());
  } catch {
    return "Not available";
  }
}

type NavExtras = Navigator & {
  deviceMemory?: number;
  connection?: { effectiveType?: string; downlink?: number; saveData?: boolean };
  globalPrivacyControl?: boolean;
  userAgentData?: { platform?: string; mobile?: boolean; brands?: { brand: string; version: string }[] };
};

export function collectSignals(pageStart: number): Signal[] {
  const n = navigator as NavExtras;
  const ua = parseUserAgent(n.userAgent);
  const mq = (q: string) => window.matchMedia(q).matches;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offsetMin = -new Date().getTimezoneOffset();
  const offset = `UTC${offsetMin >= 0 ? "+" : "−"}${Math.floor(Math.abs(offsetMin) / 60)}${Math.abs(offsetMin) % 60 ? ":" + String(Math.abs(offsetMin) % 60).padStart(2, "0") : ""}`;
  const conn = n.connection;
  const yesNo = (b: boolean | undefined) => (b === undefined ? "Not exposed" : b ? "Yes" : "No");

  const s: Signal[] = [
    { group: "Device", key: "deviceType", label: "Device type", value: ua.type, stable: true },
    { group: "Device", key: "os", label: "Operating system", value: n.userAgentData?.platform || ua.os, stable: true },
    { group: "Device", key: "cores", label: "CPU cores", value: n.hardwareConcurrency ? String(n.hardwareConcurrency) : "Not exposed", stable: true },
    { group: "Device", key: "memory", label: "Memory (rounded)", value: n.deviceMemory ? `${n.deviceMemory} GB` : "Not exposed", stable: true },
    { group: "Device", key: "gpu", label: "Graphics card", value: gpuRenderer(), stable: true },
    { group: "Device", key: "touch", label: "Touch points", value: String(n.maxTouchPoints ?? 0), stable: true },
    { group: "Screen", key: "screen", label: "Screen", value: `${screen.width}×${screen.height}`, stable: true },
    { group: "Screen", key: "viewport", label: "Window", value: `${window.innerWidth}×${window.innerHeight}`, stable: false },
    { group: "Screen", key: "dpr", label: "Pixel ratio", value: `${window.devicePixelRatio}x`, stable: true },
    { group: "Screen", key: "color", label: "Colour depth", value: `${screen.colorDepth}-bit`, stable: true },
    { group: "Screen", key: "scheme", label: "Theme", value: mq("(prefers-color-scheme: dark)") ? "Dark" : "Light", stable: false },
    { group: "Browser", key: "browser", label: "Browser", value: ua.browser, stable: true },
    { group: "Browser", key: "canvas", label: "Canvas fingerprint", value: canvasHash(), stable: true },
    { group: "Browser", key: "cookies", label: "Cookies enabled", value: yesNo(n.cookieEnabled), stable: true },
    { group: "Browser", key: "motion", label: "Reduced motion", value: mq("(prefers-reduced-motion: reduce)") ? "On" : "Off", stable: false },
    { group: "Locale", key: "timezone", label: "Timezone", value: tz, stable: true },
    { group: "Locale", key: "offset", label: "UTC offset", value: offset, stable: false },
    { group: "Locale", key: "language", label: "Language", value: n.language, stable: true },
    { group: "Locale", key: "languages", label: "All languages", value: (n.languages || []).join(", ") || n.language, stable: true },
    { group: "Network", key: "conn", label: "Connection", value: conn?.effectiveType ? conn.effectiveType.toUpperCase() : "Not exposed", stable: false },
    { group: "Network", key: "downlink", label: "Bandwidth", value: conn?.downlink ? `~${conn.downlink} Mbps` : "Not exposed", stable: false },
    { group: "Network", key: "online", label: "Online", value: yesNo(n.onLine), stable: false },
    { group: "Privacy", key: "gpc", label: "Global Privacy Control", value: n.globalPrivacyControl ? "On" : "Off", stable: true },
    { group: "Privacy", key: "dnt", label: "Do Not Track", value: n.doNotTrack === "1" ? "On" : "Off", stable: true },
    { group: "Visit", key: "page", label: "Page", value: location.pathname, stable: false },
    { group: "Visit", key: "referrer", label: "Came from", value: document.referrer ? new URL(document.referrer).hostname : "Direct", stable: false },
    { group: "Visit", key: "time", label: "Local time", value: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), stable: false },
    { group: "Visit", key: "dwell", label: "Time on page", value: `${Math.max(1, Math.round((performance.now() - pageStart) / 1000))} s`, stable: false },
  ];
  return s;
}
