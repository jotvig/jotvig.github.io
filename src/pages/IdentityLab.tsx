import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Fingerprint, RotateCcw, ShieldCheck } from "lucide-react";
import {
  STEPS,
  buildGraph,
  collectSignals,
  deviceId,
  pixelUrl,
  type Graph,
  type Signal,
  type SignalGroup,
  type Step,
} from "../sim/pixel";
import { useReducedMotion } from "../theme";
import { PixelPreview } from "../components/LabPreviews";

// Identity resolution, on the visitor’s own browser. Pressing the button runs a tag that
// reads what plain JavaScript can see, builds a device ID, shows the pixel request it
// would send, and then resolves this browser plus made-up devices into one person.
// Nothing is sent and nothing is stored.

const GROUPS: SignalGroup[] = [
  "Device",
  "Screen",
  "Browser",
  "Locale",
  "Network",
  "Privacy",
  "Visit",
];

const STEP_LABEL: Record<Step, string> = {
  fire: "This browser",
  phone: "Seen on a phone",
  login: "They sign in",
};

const STEP_NOTE: Record<Step, string> = {
  fire: "One device ID, built from stable signals. No name, no email: just a browser.",
  phone:
    "A made-up phone shows up on the same home network, timezone and language. That’s a probabilistic match: likely, not certain.",
  login:
    "The person signs in on both devices with the same email, stored only as a hash. That’s a deterministic match, and it confirms the phone.",
};

function GraphView({ graph }: { graph: Graph }) {
  // fixed positions keep the drawing calm as nodes appear
  const pos: Record<number, { x: number; y: number }> = {
    0: { x: 100, y: 150 },
    1: { x: 440, y: 64 },
    2: { x: 440, y: 236 },
  };
  const center = { x: 280, y: 150 };
  const idx = (id: string) => graph.nodes.findIndex((n) => n.id === id);
  return (
    <svg
      viewBox="0 0 560 300"
      className="graph-svg"
      role="img"
      aria-label={`Identity graph with ${graph.nodes.length} linked records`}
    >
      <defs>
        <linearGradient id="g-edge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9358f7" />
          <stop offset="100%" stopColor="#10d7e2" />
        </linearGradient>
      </defs>
      {graph.edges.map((e) => {
        const a = pos[idx(e.from)];
        const b = pos[idx(e.to)];
        if (!a || !b) return null;
        // bend each link away from the centre so none run through the person node
        const vertical = Math.abs(a.x - b.x) < 20;
        const mx = (a.x + b.x) / 2 + (vertical ? 64 : 0);
        const my =
          (a.y + b.y) / 2 +
          (vertical ? 0 : e.kind === "probabilistic" ? -36 : 36);
        return (
          <g
            key={e.from + e.to}
            className={`g-edge ${e.kind}${e.confirmed ? " is-confirmed" : ""}`}
          >
            <path d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`} />
            <text
              x={vertical ? mx - 8 : mx}
              y={
                vertical ? my + 4 : my + (e.kind === "probabilistic" ? -6 : 16)
              }
              textAnchor="middle"
              className="g-conf"
            >
              {e.confirmed ? "confirmed" : `${Math.round(e.confidence * 100)}%`}
            </text>
          </g>
        );
      })}
      <g className="g-person">
        <circle cx={center.x} cy={center.y} r="34" />
        <text
          x={center.x}
          y={center.y - 2}
          textAnchor="middle"
          className="g-person-label"
        >
          One person
        </text>
        <text
          x={center.x}
          y={center.y + 14}
          textAnchor="middle"
          className="g-person-id"
        >
          {graph.personId}
        </text>
      </g>
      {graph.nodes.map((n, i) => (
        <g key={n.id} className={`g-node${n.real ? " is-real" : ""}`}>
          <circle cx={pos[i].x} cy={pos[i].y} r="10" />
          <text
            x={pos[i].x}
            y={pos[i].y + 30}
            textAnchor="middle"
            className="g-node-label"
          >
            {n.label}
          </text>
          <text
            x={pos[i].x}
            y={pos[i].y + 52}
            textAnchor="middle"
            className="g-node-detail"
          >
            {n.real ? "real signals" : "made up"}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function IdentityLab() {
  const reduced = useReducedMotion();
  const pageStart = useRef(performance.now());
  const [signals, setSignals] = useState<Signal[] | null>(null);
  const [logCount, setLogCount] = useState(0);
  const [step, setStep] = useState<Step>("fire");

  const id = useMemo(() => (signals ? deviceId(signals) : ""), [signals]);
  const pick = (k: string) => signals?.find((s) => s.key === k)?.value ?? "";
  const url = signals ? pixelUrl(signals, id) : "";
  const gpc = pick("gpc") === "On";

  const log = signals
    ? [
        "tag.js loaded on this page",
        "consent: you pressed the button",
        `read ${signals.length} signals with plain JavaScript`,
        `device ID ${id} (stable signals only)`,
        "GET collect.example/px.gif · not sent, this is a demo",
      ]
    : [];

  useEffect(() => {
    if (!signals) return;
    if (reduced) {
      setLogCount(log.length);
      return;
    }
    setLogCount(0);
    const t = window.setInterval(
      () => setLogCount((c) => (c >= log.length ? c : c + 1)),
      260,
    );
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signals, reduced]);

  const fire = () => {
    setStep("fire");
    setSignals(collectSignals(pageStart.current));
  };

  const graph = signals
    ? buildGraph(
        {
          id,
          os: pick("os"),
          browser: pick("browser"),
          timezone: pick("timezone"),
        },
        step,
      )
    : null;

  return (
    <div className="wrap idlab">
      <Link to="/#labs" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </Link>

      <header className={`idlab-head${signals ? "" : " is-idle"}`}>
        <div className="idlab-copy">
          <p className="lab-meta">
            <span className="sim-badge">Simulation</span>
          </p>
          <h1 className="idlab-title">
            Identity resolution,{" "}
            <span className="grad-text">on your own browser.</span>
          </h1>
          <p className="idlab-lede">
            Fire a tracking pixel, see everything it can read, then watch
            devices resolve into one person.
          </p>
          <div className="idlab-actions">
            <button type="button" className="btn btn-primary" onClick={fire}>
              {signals ? (
                <RotateCcw size={16} aria-hidden="true" />
              ) : (
                <Fingerprint size={16} aria-hidden="true" />
              )}
              {signals ? "Fire it again" : "Fire the pixel"}
            </button>
            <p className="idlab-privacy">
              <ShieldCheck size={16} aria-hidden="true" /> Runs only in your
              browser. Nothing is sent or saved.
            </p>
          </div>
        </div>
        {!signals && (
          <div className="idlab-ghost" aria-hidden="true">
            <PixelPreview
              chips={["screen ?", "tz ?", "gpu ?", "lang ?", "dpr ?"]}
            />
          </div>
        )}
      </header>

      {signals && (
        <>
          {gpc && (
            <p className="idlab-gpc" role="note">
              Your browser sends Global Privacy Control. A compliant tag would
              stop here; this one ran only because you pressed the button.
            </p>
          )}

          <section className="idlab-fire" aria-label="What the tag did">
            <ol className="taglog" aria-live="polite">
              {log.slice(0, logCount).map((l, i) => (
                <li key={l}>
                  <span className="taglog-n">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {l}
                </li>
              ))}
            </ol>
            <div className="pixel-req">
              <p className="pixel-req-head">
                The request a real pixel would send
              </p>
              <code>{url}</code>
            </div>
          </section>

          <section aria-labelledby="sig-h" className="idlab-section">
            <h2 id="sig-h" className="idlab-h2">
              What it read{" "}
              <span className="muted">· {signals.length} signals</span>
            </h2>
            <div className="sig-groups">
              {GROUPS.map((g) => (
                <div key={g} className="sig-group">
                  <h3>{g}</h3>
                  <dl>
                    {signals
                      .filter((s) => s.group === g)
                      .map((s) => (
                        <div
                          key={s.key}
                          className={s.stable ? "is-stable" : ""}
                        >
                          <dt>{s.label}</dt>
                          <dd>{s.value}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              ))}
            </div>
            <p className="sig-key">
              <span className="sig-dot" aria-hidden="true" /> Stable signals
              build the device ID; the rest change from visit to visit.
            </p>
          </section>

          {graph && (
            <section aria-labelledby="graph-h" className="idlab-section">
              <h2 id="graph-h" className="idlab-h2">
                Resolve the identity
              </h2>
              <div
                className="segmented-steps"
                role="group"
                aria-label="Identity graph step"
              >
                {STEPS.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={step === s}
                    onClick={() => setStep(s)}
                  >
                    <span className="mono">{i + 1}</span> {STEP_LABEL[s]}
                  </button>
                ))}
              </div>
              <div className="graph-card">
                <GraphView graph={graph} />
                <div className="graph-side">
                  <p className="graph-note" key={step}>
                    {STEP_NOTE[step]}
                  </p>
                  {graph.edges.length > 0 && (
                    <ul className="graph-edges">
                      {graph.edges.map((e) => (
                        <li key={e.from + e.to}>
                          <span className={`edge-kind ${e.kind}`}>
                            {e.kind}
                          </span>
                          <span className="edge-conf">
                            {e.confirmed
                              ? "✓"
                              : `${Math.round(e.confidence * 100)}%`}
                          </span>
                          <span className="edge-why">
                            {e.reason}
                            {e.confirmed && ", now confirmed by the sign-in"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="graph-legend">
                    <span className="lg-solid" aria-hidden="true" />{" "}
                    deterministic{" "}
                    <span className="lg-dash" aria-hidden="true" />{" "}
                    probabilistic
                  </p>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
