import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChartLine, Download, Mail, Sparkles } from "lucide-react";
import { AdFlow } from "../components/AdFlow";
import { HeroBackdrop } from "../components/HeroBackdrop";
import { LinkedInIcon } from "../components/LinkedInIcon";
import { PanelPreview, PixelPreview } from "../components/LabPreviews";
import { AI_WORK, EDUCATION, EXPERIENCE, LENSES, LENS_IDS, PROFILE, SKILLS, WORK, type AiWorkKind, type Lens } from "../content";
import { useReveal, useSpotlight } from "../motion";

// One message, said plainly: I build the data behind the ads, and the AI that reads it.
// Every block below supports that line; anything that didn't was cut. Product work leads;
// the AI work, the labs and the engineering rows are the proof underneath it.

const DEFAULT_LEDE = "Nearly seven years in software, data and AI, now leading product in ad tech.";

/** Big figures: the prefix and unit are set smaller and lighter than the digits. */
const NUMBERS: { pre?: string; value: string; unit?: string; label: string; lens: Lens | null }[] = [
  { pre: "<", value: "48", unit: "h", label: "to ship a new client report, down from 1–2 weeks", lens: "product" },
  { value: "87.5", unit: "%", label: "time saved on a recurring reporting task with AI", lens: "innovation" },
  { pre: "~", value: "7", unit: "M", label: "records processed a day", lens: "data" },
  { value: "5", label: "engineers on the team I lead", lens: "leadership" },
];

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

/** Tiny "A → MCP → B" diagram used on the MCP cards. */
function Flow({ from, to }: { from: string[]; to: string[] }) {
  return (
    <div className="flow" aria-hidden="true">
      <div className="flow-col">
        {from.map((f) => (
          <span key={f} className="flow-node">
            {f}
          </span>
        ))}
      </div>
      <span className="flow-line" />
      <span className="flow-node flow-hub">MCP</span>
      <span className="flow-line" />
      <div className="flow-col">
        {to.map((t) => (
          <span key={t} className="flow-node">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function AiVisual({ kind }: { kind: AiWorkKind }) {
  switch (kind) {
    case "sprint":
      return (
        <p className="ai-big" aria-hidden="true">
          <span className="grad-text">4</span>
          <span>teams, each with its own curriculum</span>
        </p>
      );
    case "engine":
      return <Sparkles className="ai-icon" size={28} strokeWidth={1.5} aria-hidden="true" />;
    case "reporting":
      return <ChartLine className="ai-icon" size={28} strokeWidth={1.5} aria-hidden="true" />;
    case "dsp-mcp":
      return <Flow from={["AI assistant"]} to={["Campaigns"]} />;
    case "client-mcp":
      return <Flow from={["Claude", "ChatGPT"]} to={["Campaign data"]} />;
  }
}

function Kicker({ n, children }: { n: string; children: string }) {
  return (
    <p className="section-index">
      <span className="section-num">{n}</span>
      {children}
    </p>
  );
}

export function Home() {
  const [params] = useSearchParams();
  const raw = params.get("lens");
  const lens: Lens | null = raw && (LENS_IDS as string[]).includes(raw) ? (raw as Lens) : null;
  const active = LENSES.find((l) => l.id === lens) ?? null;
  // A tailored link never hides anything: it adds one line to the intro and moves the most
  // relevant work and skills to the top. Everything else stays on the page.
  const first = <T,>(xs: T[], hit: (x: T) => boolean) => (lens ? [...xs.filter(hit), ...xs.filter((x) => !hit(x))] : xs);
  const work = first(WORK, (w) => w.lenses.includes(lens!));
  const skills = first(SKILLS, (g) => g.lens === lens);

  useReveal([lens]);
  useSpotlight();

  const lensLabel = (id: Lens) => LENSES.find((l) => l.id === id)!.label;

  return (
    <>
      <section className="hero">
        <HeroBackdrop />
        <div className="wrap hero-inner">
          <h1 className="display">
            I build the data behind the&nbsp;ads, <span className="grad-text">and the AI that reads&nbsp;it.</span>
          </h1>

          <p className="hero-lede" aria-live="polite" key={lens ?? "all"}>
            {DEFAULT_LEDE}
            {active && (
              <>
                {" "}
                <strong>{active.summary}</strong>
              </>
            )}
          </p>

          <div className="hero-actions">
            <a href={PROFILE.resume} className="btn btn-primary" download>
              <Download size={16} aria-hidden="true" /> Résumé
            </a>
            <a href={PROFILE.linkedin} className="btn" target="_blank" rel="noreferrer">
              <LinkedInIcon /> LinkedIn
            </a>
          </div>
        </div>
        <AdFlow />
      </section>

      <section className="wrap" aria-label="At a glance">
        <dl className="numbers" data-reveal>
          {NUMBERS.map((n) => (
            <div key={n.label} className={lens !== null && lens === n.lens ? "is-on" : ""}>
              <dt>{n.label}</dt>
              <dd>
                {n.pre && <span className="num-pre">{n.pre}</span>}
                {n.value}
                {n.unit && <span className="num-unit">{n.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="work" className="wrap section">
        <div className="section-head" data-reveal>
          <Kicker n="01">Selected work</Kicker>
          <h2>
            From discovery <span className="grad-text">to adoption.</span>
          </h2>
        </div>
        <ul className="work-list">
          {work.map((w, i) => {
            // Say the date once per run of rows that share it; screen readers still hear every one.
            const repeat = i > 0 && work[i - 1].when === w.when;
            return (
              <li key={w.title} className="work-row" data-reveal style={delay(i * 50)}>
                <h3>{w.title}</h3>
                <p>{w.line}</p>
                <span className={repeat ? "work-when sr-only" : "work-when"}>{w.when}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="ai" className="wrap section">
        <div className="section-head" data-reveal>
          <Kicker n="02">AI work</Kicker>
          <h2>
            Putting AI <span className="grad-text">to work.</span>
          </h2>
        </div>
        <ul className="ai-grid">
          {AI_WORK.map((a, i) => (
            <li key={a.kind} className={`ai-card ai-${a.kind} card`} data-reveal style={delay((i % 3) * 80)}>
              <AiVisual kind={a.kind} />
              <h3>{a.title}</h3>
              <p>{a.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="labs" className="wrap section">
        <div className="section-head" data-reveal>
          <Kicker n="03">Try it</Kicker>
          <h2>
            Two labs you can <span className="grad-text">use right now.</span>
          </h2>
        </div>
        <div className="lab-cards">
          <Link to="/lab/identity" className="lab-card card" data-reveal>
            <div className="lab-art">
              <PixelPreview />
            </div>
            <div className="lab-body">
              <p className="lab-meta">
                <span className="sim-badge">Runs on your device</span>
              </p>
              <h3>Identity resolution</h3>
              <p>Fire a tracking pixel on your own browser and see what it reads, then how devices resolve into one person.</p>
              <span className="lab-link">
                Fire the pixel <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </div>
          </Link>
          <Link to="/lab/echo-panel" className="lab-card card" data-reveal style={delay(100)}>
            <div className="lab-art">
              <PanelPreview />
            </div>
            <div className="lab-body">
              <p className="lab-meta">
                <span className="sim-badge">Simulation</span>
              </p>
              <h3>Echo Panel</h3>
              <p>Ask a synthetic audience how they’d react to an ad, and watch them answer on a 3D globe.</p>
              <span className="lab-link">
                Open Echo Panel <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </div>
          </Link>
        </div>
      </section>

      <section id="experience" className="wrap section">
        <div className="section-head" data-reveal>
          <Kicker n="04">Experience</Kicker>
          <h2>
            Nearly seven years, <span className="grad-text">two countries.</span>
          </h2>
        </div>
        <div className="cv" data-reveal>
          <div className="cv-main">
            <ol className="timeline">
              {EXPERIENCE.map((e, idx) => (
                <li key={e.role + e.when} style={{ "--i": idx } as React.CSSProperties}>
                  <p className="t-when">{e.when}</p>
                  <p className="t-role">{e.role}</p>
                  <p className="t-org">{e.org}</p>
                </li>
              ))}
            </ol>
            <h3 className="cv-head cv-head-edu">Education</h3>
            <ul className="edu">
              {EDUCATION.map((e) => (
                <li key={e.what}>
                  <span className="t-role">{e.what}</span>
                  <span className="t-org">
                    {e.where} · {e.when}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="cv-side">
            <h3 className="cv-head">Skills</h3>
            <dl className="skill-rows">
              {skills.map((g) => (
                <div key={g.lens}>
                  <dt>{lensLabel(g.lens)}</dt>
                  <dd>
                    <ul className="skill-list">
                      {g.items.slice(0, 5).map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section id="contact" className="wrap section contact">
        <div className="contact-card" data-reveal>
          <div className="hero-glow" aria-hidden="true" />
          <h2 className="contact-title">
            Let’s <span className="grad-text">talk.</span>
          </h2>
          <a className="contact-email" href={`mailto:${PROFILE.email}`}>
            <Mail size={24} aria-hidden="true" />
            {PROFILE.email}
          </a>
          <div className="contact-actions">
            <a className="btn btn-primary" href={PROFILE.resume} download>
              <Download size={16} aria-hidden="true" /> Résumé
            </a>
            <a className="btn" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
              LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            <a className="btn" href={PROFILE.github} target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
