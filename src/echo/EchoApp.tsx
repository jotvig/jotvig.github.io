import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Image as ImageIcon,
  Info,
  Lightbulb,
  MapPin,
  MessageSquare,
  PenSquare,
  Send,
  Shuffle,
  Square,
  Target,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { AudienceScene, type ScenePhase } from "./AudienceScene";
import { AdMock } from "./AdMock";
import { STANCE_HEX } from "./palette";
import { ThemeToggle } from "../components/ThemeToggle";
import { useReducedMotion, useTheme } from "../theme";
import {
  AREAS,
  CATEGORY_LABEL,
  CHANNEL_LABEL,
  EMPTY_DETAILS,
  IDEAS,
  PEOPLE_SIZES,
  SEGMENTS,
  STANCES,
  STANCE_LABEL,
  askCohort,
  filterPanel,
  generatePanel,
  marginOfError,
  pickCohort,
  readBrief,
  type AdDetails,
  type Answer,
  type Area,
  type Channel,
  type Idea,
  type PanelRun,
  type Persona,
  type Pick,
  type SegmentId,
  type Stance,
} from "../sim/panel";
import "./echo.css";

type Preview = "skeleton" | "none";
interface Step {
  label: string;
  ms: number;
  phase?: ScenePhase;
}
interface Asking {
  run: PanelRun;
  preview: Preview;
  steps: Step[];
  current: number;
  startedAt: number;
}
interface Exchange {
  run: PanelRun;
  preview: Preview;
  question: string;
}

const TOTAL_MS = (steps: Step[]) => steps.reduce((a, s) => a + s.ms, 0);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const detailsFilled = (d: AdDetails) => Object.values(d).some((v) => String(v).trim() !== "");

export function EchoApp() {
  const panel = useMemo(() => generatePanel(), []);
  const { resolved: theme } = useTheme();
  const reduced = useReducedMotion();

  // Who answers (fixed once a chat starts, like the original)
  const [area, setArea] = useState<Area>("all");
  const [segment, setSegment] = useState<SegmentId>("everyone");
  const [size, setSize] = useState(30);
  const [pick, setPick] = useState<Pick>("likely");

  // Composer
  const [text, setText] = useState("");
  const [details, setDetails] = useState<AdDetails>(EMPTY_DETAILS);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [chipSeed, setChipSeed] = useState(0);

  // Conversation
  const [chatCohort, setChatCohort] = useState<Persona[] | null>(null);
  const [thread, setThread] = useState<Exchange | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [phase, setPhase] = useState<ScenePhase>("idle");
  const [collapsed, setCollapsed] = useState(false);
  const [previewChoice, setPreviewChoice] = useState<Preview | null>(null);

  // Overlays
  const [modal, setModal] = useState<{ question: string; details: AdDetails } | null>(null);
  const [rememberChoice, setRememberChoice] = useState(false);
  const [modalPick, setModalPick] = useState<Preview>("skeleton");
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [person, setPerson] = useState<Persona | null>(null);
  const [hovered, setHovered] = useState<Persona | null>(null);
  const [bigMock, setBigMock] = useState(false);

  const timers = useRef<number[]>([]);
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const pool = useMemo(() => filterPanel(panel, area, segment), [panel, area, segment]);
  const areaLabel = AREAS.find((a) => a.id === area)!.label;
  const segLabel = SEGMENTS.find((s) => s.id === segment)!.label;
  const poolLabel = segment === "everyone" ? areaLabel : `${segLabel.replace(/ \(.+\)$/, "").toLowerCase()} in ${areaLabel}`;

  // Close the top overlay with Escape.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (bigMock) setBigMock(false);
      else if (modal) setModal(null);
      else if (person) setPerson(null);
      else if (ideasOpen) setIdeasOpen(false);
      else if (aboutOpen) setAboutOpen(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [bigMock, modal, person, ideasOpen, aboutOpen]);

  const start = useCallback(
    (question: string, d: AdDetails, preview: Preview) => {
      clearTimers();
      const brief = readBrief(question, d);
      const cohort = chatCohort ?? pickCohort(pool, brief, pick, size);
      const run = askCohort(cohort, brief, pick, pool.length, poolLabel);
      if (!chatCohort) setChatCohort(cohort);

      const typed = !IDEAS.some((i) => i.question === question);
      const steps: Step[] = [
        ...(typed ? [{ label: "Reading the question and ad details", ms: 700 }] : []),
        ...(preview === "skeleton" ? [{ label: "Drawing the ad from the template", ms: 900 }] : []),
        { label: "Working out how each person reacts", ms: 1900, phase: "thinking" as const },
        { label: "Comparing notes", ms: 2400, phase: "discussing" as const },
        { label: "Tallying what they said", ms: 500, phase: "discussing" as const },
      ];
      setThread(null);
      setCollapsed(false);
      setNote(null);
      setText("");

      if (reduced) {
        setThread({ run, preview, question });
        setPhase("settled");
        return;
      }

      setAsking({ run, preview, steps, current: 0, startedAt: performance.now() });
      setPhase("idle");
      let t = 0;
      steps.forEach((s, i) => {
        timers.current.push(
          window.setTimeout(() => {
            setAsking((a) => (a ? { ...a, current: i } : a));
            if (s.phase) setPhase(s.phase);
          }, t),
        );
        t += s.ms;
      });
      timers.current.push(
        window.setTimeout(() => {
          setAsking(null);
          setThread({ run, preview, question });
          setPhase("settled");
        }, t),
      );
    },
    [chatCohort, pool, pick, size, poolLabel, reduced],
  );

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const q = text.trim();
    if (!q) {
      setNote("Type a question, or pick one of the ideas above.");
      return;
    }
    if (pool.length === 0) {
      setNote("Nobody on the panel matches that area and audience. Widen one of them.");
      return;
    }
    if (!thread && !chatCohort && previewChoice === null) {
      setModalPick("skeleton");
      setRememberChoice(false);
      setModal({ question: q, details });
      return;
    }
    start(q, details, previewChoice ?? (thread?.preview ?? "skeleton"));
  };

  const stop = () => {
    clearTimers();
    setAsking(null);
    setPhase(thread ? "settled" : "idle");
    if (!thread) setChatCohort(null);
  };

  const newChat = () => {
    clearTimers();
    setAsking(null);
    setThread(null);
    setChatCohort(null);
    setPhase("idle");
    setText("");
    setDetails(EMPTY_DETAILS);
    setNote(null);
    setPerson(null);
  };

  const useIdea = (idea: Idea) => {
    setText(idea.question);
    setDetails(idea.details);
    setIdeasOpen(false);
    setNote(null);
  };

  // Scene inputs
  const live = asking?.run ?? thread?.run ?? null;
  const cohortIds = useMemo(() => new Set(live ? live.cohort.map((p) => p.id) : []), [live]);
  const stances = useMemo(() => {
    if (!live || phase === "idle" || phase === "thinking") return null;
    return new Map<string, Stance>(live.answers.map((a) => [a.persona.id, a.stance]));
  }, [live, phase]);
  const changed = useMemo(
    () => new Set(live && phase !== "idle" ? live.answers.filter((a) => a.changedFrom).map((a) => a.persona.id) : []),
    [live, phase],
  );

  const chips = useMemo(() => {
    const order = [...IDEAS].sort((a, b) => ((a.id.length * 31 + chipSeed * 17) % 7) - ((b.id.length * 31 + chipSeed * 17) % 7) || a.id.localeCompare(b.id));
    const start = (chipSeed * 2) % IDEAS.length;
    return [order[start % order.length], order[(start + 1) % order.length]];
  }, [chipSeed]);

  const fixed = chatCohort !== null;
  const answerFor = (p: Persona) => thread?.run.answers.find((a) => a.persona.id === p.id) ?? null;
  const presentStances = thread ? STANCES.filter((s) => thread.run.shares[s.id] > 0) : [];
  const swatch = (s: Stance) => STANCE_HEX[theme][s];

  return (
    <div className="echo">
      <div className="echo-wash" aria-hidden="true" />
      <div className={`scene-wrap ${modal || bigMock ? "is-receded" : ""}`}>
        <AudienceScene
          personas={panel}
          stances={stances}
          cohortIds={cohortIds}
          changedMinds={changed}
          phase={phase}
          theme={theme}
          reducedMotion={reduced}
          onHover={setHovered}
          onSelect={(p) => setPerson(p)}
        />
      </div>

      <header className="echo-topbar">
        <div className="echo-brand">
          <Link to="/#labs" className="echo-back" aria-label="Back to the portfolio">
            <ArrowLeft size={16} aria-hidden="true" />
          </Link>
          <img src="/echo-logo.svg" alt="" className="echo-logo" width="32" height="32" />
          <div>
            <p className="echo-name">Echo Panel</p>
            <p className="echo-sub">Test an ad on a synthetic audience</p>
          </div>
        </div>
        <div className="echo-actions">
          <span className="mode-pill" title="Answers come from rules over each persona's traits. No AI model runs in this demo.">
            <span className="status-dot" aria-hidden="true" />
            Simulated answers
          </span>
          <button type="button" className="icon-btn echo-icon" onClick={() => setAboutOpen(true)} aria-label="About this demo">
            <Info size={16} aria-hidden="true" />
          </button>
          <ThemeToggle className="icon-btn echo-icon" />
        </div>
      </header>

      <div className="hud-left">
        <p className="panel-meta">
          {panel.length.toLocaleString()} people on the panel
          {live ? ` · ${live.cohort.length} asked` : pool.length !== panel.length ? ` · ${pool.length} match` : ""}
        </p>
        {asking && (
          <p className="narration" aria-live="polite">
            {asking.steps[asking.current].label}…
          </p>
        )}
        {thread && presentStances.length > 0 && (
          <ul className="legend" aria-label="Answer colours">
            {presentStances.map((s) => (
              <li key={s.id} className="legend-row">
                <span className="swatch" style={{ background: swatch(s.id) }} />
                {s.label}
              </li>
            ))}
          </ul>
        )}
      </div>

      {hovered && !person && (
        <div className="hover-card card" aria-hidden="true">
          <p className="strong">{hovered.name}</p>
          <p className="secondary small">
            {hovered.age} · {hovered.occupation} · {hovered.city}
          </p>
          {answerFor(hovered) && (
            <p className="small hover-stance">
              <span className="swatch" style={{ background: swatch(answerFor(hovered)!.stance) }} />
              {STANCE_LABEL[answerFor(hovered)!.stance]}
            </p>
          )}
          <p className="muted small">Click for their profile</p>
        </div>
      )}

      {/* Suggestions, before the first question */}
      <div className={`chips ${!thread && !asking ? "is-visible" : ""}`}>
        {chips.map((idea) => (
          <button key={idea.id} type="button" className="chip" onClick={() => useIdea(idea)} title={idea.question}>
            <span className="chip-tag">{CATEGORY_LABEL[idea.category]}</span>
            <span className="chip-text">{idea.question}</span>
          </button>
        ))}
        <button type="button" className="chip chip-tool" onClick={() => setChipSeed((s) => s + 1)}>
          <Shuffle size={14} aria-hidden="true" /> Shuffle
        </button>
        <button type="button" className="chip chip-tool" onClick={() => setIdeasOpen(true)}>
          <Lightbulb size={14} aria-hidden="true" /> More ideas
        </button>
      </div>

      {/* The conversation: loader while asking, then the results */}
      <div className={`results ${asking || thread ? "is-visible" : ""}`}>
        {asking && (
          <div className="card ask-card">
            {asking.preview === "skeleton" && asking.current >= (asking.steps[0].label.startsWith("Reading") ? 2 : 1) ? (
              <div className="ask-mock">
                <AdMock brief={asking.run.brief} />
              </div>
            ) : asking.preview === "skeleton" ? (
              <div className="ask-mock">
                <div className="mock-skeleton" aria-hidden="true">
                  <span className="sk-line w60" />
                  <span className="sk-line w90" />
                  <span className="sk-line w40" />
                  <span className="sk-pill" />
                </div>
                <p className="mock-caption">Drawing the concept mock…</p>
              </div>
            ) : null}
            <AskProgress asking={asking} />
          </div>
        )}

        {thread && (
          <>
            <div className="user-message">
              <div className="user-text">
                <p className="user-q">{thread.question}</p>
                {detailsFilled(thread.run.brief.details) && (
                  <div className="user-details">
                    {thread.run.brief.details.offer && <p>Offer: {thread.run.brief.details.offer}</p>}
                    {thread.run.brief.details.price && <p>Price: {thread.run.brief.details.price}</p>}
                    {thread.run.brief.details.finePrint && <p>Fine print: {thread.run.brief.details.finePrint}</p>}
                  </div>
                )}
              </div>
              {thread.preview === "skeleton" && (
                <button type="button" className="user-ad" onClick={() => setBigMock(true)} aria-label="View the ad larger">
                  <AdMock brief={thread.run.brief} caption={false} />
                </button>
              )}
            </div>
            <Results
              run={thread.run}
              panelSize={panel.length}
              collapsed={collapsed}
              onToggle={() => setCollapsed((c) => !c)}
              onPerson={setPerson}
              swatch={swatch}
            />
          </>
        )}
      </div>

      {/* Composer */}
      <div className="composer-wrap">
        {detailsOpen && <DetailsPanel details={details} onChange={setDetails} onClose={() => setDetailsOpen(false)} />}
        <div className="composer">
          <div className="pickers" title={fixed ? "Fixed for this chat. Start a new chat to change who answers." : undefined}>
            <label className="picker">
              <MapPin size={14} aria-hidden="true" />
              <span className="sr-only">Area</span>
              <select value={area} disabled={fixed} onChange={(e) => setArea(e.target.value as Area)}>
                {AREAS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({filterPanel(panel, a.id, "everyone").length})
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="picker-chev" />
            </label>
            <label className="picker">
              <Users size={14} aria-hidden="true" />
              <span className="sr-only">Audience</span>
              <select value={segment} disabled={fixed} onChange={(e) => setSegment(e.target.value as SegmentId)}>
                {SEGMENTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({filterPanel(panel, area, s.id).length})
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="picker-chev" />
            </label>
            <label className="picker">
              <UsersRound size={14} aria-hidden="true" />
              <span className="sr-only">How many people</span>
              <select value={size} disabled={fixed} onChange={(e) => setSize(Number(e.target.value))}>
                {PEOPLE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n} people · ~5s · ±{marginOfError(n)} pts
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="picker-chev" />
            </label>
            <label className="picker">
              <Target size={14} aria-hidden="true" />
              <span className="sr-only">Who answers</span>
              <select value={pick} disabled={fixed} onChange={(e) => setPick(e.target.value as Pick)}>
                <option value="likely">Most likely audience</option>
                <option value="random">Random cross-section</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" className="picker-chev" />
            </label>
          </div>
          <form className="composer-form" onSubmit={submit}>
            <button
              type="button"
              className="btn-ghost details-toggle"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((o) => !o)}
            >
              <FileText size={16} aria-hidden="true" />
              <span className="hide-xs">Ad details</span>
              {detailsFilled(details) && <span className="details-dot" aria-label="(filled in)" />}
            </button>
            <input
              className="input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={thread ? "Ask a follow-up…" : "If we ran this ad here, how would you react?"}
              aria-label={thread ? "Follow-up question" : "Your question"}
              disabled={!!asking}
            />
            {asking ? (
              <button type="button" className="btn-secondary" onClick={stop}>
                <Square size={14} fill="currentColor" aria-hidden="true" /> Stop
              </button>
            ) : (
              <button type="submit" className="btn-primary">
                <Send size={15} aria-hidden="true" /> <span className="hide-xs">Ask</span>
              </button>
            )}
            {(thread || chatCohort) && !asking && (
              <button type="button" className="btn-ghost" onClick={newChat}>
                <PenSquare size={15} aria-hidden="true" /> <span className="hide-xs">New chat</span>
              </button>
            )}
          </form>
        </div>
        {note ? (
          <p className="composer-note error" role="alert">
            {note}
          </p>
        ) : fixed ? (
          <p className="composer-note">Follow-ups go to the same {chatCohort!.length} people. Start a new chat to change who answers.</p>
        ) : null}
      </div>

      {/* Preview choice, before the first question */}
      {modal && (
        <div className="modal-scrim" onClick={() => setModal(null)}>
          <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="preview-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 id="preview-title">Preview this ad?</h2>
                <p className="secondary">{modal.question}</p>
              </div>
              <button type="button" className="btn-ghost icon" onClick={() => setModal(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p className="section-label">Ad preview</p>
            <div className="preview-options" role="radiogroup" aria-label="Ad preview">
              <button type="button" role="radio" aria-checked={modalPick === "skeleton"} className="preview-option" onClick={() => setModalPick("skeleton")}>
                <span className="po-title">
                  <FileText size={15} aria-hidden="true" /> Skeleton
                </span>
                <span className="secondary">Layout and words by a template, plain picture placeholder</span>
                <span className="muted">About 1 s</span>
              </button>
              <button type="button" role="radio" aria-checked={false} className="preview-option" disabled>
                <span className="po-title">
                  <ImageIcon size={15} aria-hidden="true" /> Real image
                </span>
                <span className="secondary">The same ad with a generated picture</span>
                <span className="muted">Not in this demo: it never calls an image model</span>
              </button>
              <button type="button" role="radio" aria-checked={modalPick === "none"} className="preview-option" onClick={() => setModalPick("none")}>
                <span className="po-title">
                  <MessageSquare size={15} aria-hidden="true" /> No preview
                </span>
                <span className="secondary">The panel reads the question and details only</span>
                <span className="muted">Fastest</span>
              </button>
            </div>
            <p className="modal-note muted small">The panel answers once the ad is ready, and reacts to the ad as drawn. Video and TV ads are a still frame with a play badge.</p>
            <div className="modal-foot">
              <label className="remember">
                <input type="checkbox" checked={rememberChoice} onChange={(e) => setRememberChoice(e.target.checked)} />
                Use this preview choice for the rest of this visit
              </label>
              <div className="modal-buttons">
                <button type="button" className="btn-ghost" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    if (rememberChoice) setPreviewChoice(modalPick);
                    const m = modal;
                    setModal(null);
                    start(m.question, m.details, modalPick);
                  }}
                >
                  <Send size={15} aria-hidden="true" /> {modalPick === "skeleton" ? "Draw the ad and ask" : "Ask the panel"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {bigMock && thread && (
        <div className="modal-scrim" onClick={() => setBigMock(false)}>
          <div className="modal card big-mock" role="dialog" aria-modal="true" aria-label="The ad, larger" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <p className="strong">The ad the panel saw</p>
              <button type="button" className="btn-ghost icon" onClick={() => setBigMock(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <AdMock brief={thread.run.brief} />
          </div>
        </div>
      )}

      {ideasOpen && (
        <aside className="drawer drawer-left" aria-label="Question ideas">
          <div className="drawer-head">
            <div>
              <p className="drawer-name">Ideas to try</p>
              <p className="secondary">Fictional brands with test creatives and illustrative prices.</p>
            </div>
            <button type="button" className="btn-ghost icon" onClick={() => setIdeasOpen(false)} aria-label="Close ideas">
              <X size={16} />
            </button>
          </div>
          <div className="drawer-section">
            <ul className="idea-list">
              {IDEAS.map((i) => (
                <li key={i.id}>
                  <button type="button" className="idea" onClick={() => useIdea(i)}>
                    <span className="idea-client">
                      {CATEGORY_LABEL[i.category]} · {i.details.brand} · {CHANNEL_LABEL[i.details.where as Channel]}
                    </span>
                    {i.question}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}

      {aboutOpen && (
        <aside className="drawer" aria-label="About this demo">
          <div className="drawer-head">
            <div>
              <p className="drawer-name">About this demo</p>
              <p className="secondary">A public, simulation-only version of a tool I designed.</p>
            </div>
            <button type="button" className="btn-ghost icon" onClick={() => setAboutOpen(false)} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="drawer-section prose-small">
            <p>
              <strong>The people.</strong> {panel.length} fictional personas are generated in your browser from a fixed seed: age,
              city, job, household income, kids, interests, where they see ads, what they're shopping for, how price-sensitive
              they are, how much they mind ads and how easily a group sways them.
            </p>
            <p>
              <strong>Who's asked.</strong> <em>Most likely audience</em> ranks everyone in the chosen area and audience by how likely
              the ad is to reach and matter to them, as real targeting would, with no more than two people per city.{" "}
              <em>Random cross-section</em> ignores all of that.
            </p>
            <p>
              <strong>The answers.</strong> Each person picks one of seven answers from rules over their traits and the ad's
              category, channel, price, offer and fine print. Then everyone hears how the group leaned, and easily swayed people
              far from it move one step closer.
            </p>
            <p>
              <strong>Honest numbers.</strong> Every figure on the globe is one person. The results card always says who was
              asked, why, and the margin of error, and the badge always says the answers are simulated. In the original, each
              persona answers through a language model; here, no AI model runs and nothing leaves your browser.
            </p>
            <p>
              <Link to="/#labs">Back to the portfolio</Link>
            </p>
          </div>
        </aside>
      )}

      {person && <PersonDrawer person={person} answer={answerFor(person)} onClose={() => setPerson(null)} swatch={swatch} />}
    </div>
  );
}

function AskProgress({ asking }: { asking: Asking }) {
  const [now, setNow] = useState(performance.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(id);
  }, []);
  const total = TOTAL_MS(asking.steps);
  const elapsed = now - asking.startedAt;
  // Eases toward the usual time and never claims to be finished.
  const progress = Math.min(0.94, 1 - Math.exp((-2.4 * elapsed) / total));
  return (
    <div className="ask-progress">
      <div className="progress-head">
        <span className="orbit-mark" aria-hidden="true">
          <span className="orbit-core" />
          <span className="orbit-dot" />
        </span>
        <div>
          <p className="progress-title">Asking the panel</p>
          <p className="secondary small">
            {Math.floor(elapsed / 1000)}s · usually about {Math.round(total / 1000)}s
          </p>
        </div>
      </div>
      <div className="progress-track" aria-hidden="true">
        <span className="progress-fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <ol className="step-list">
        {asking.steps.map((s, i) => (
          <li key={s.label} className={`step ${i < asking.current ? "is-done" : i === asking.current ? "is-active" : ""}`}>
            <span className="step-icon" aria-hidden="true">
              {i < asking.current ? <Check size={11} strokeWidth={3} /> : i === asking.current ? <span className="step-spinner" /> : null}
            </span>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Results({
  run,
  panelSize,
  collapsed,
  onToggle,
  onPerson,
  swatch,
}: {
  run: PanelRun;
  panelSize: number;
  collapsed: boolean;
  onToggle: () => void;
  onPerson: (p: Persona) => void;
  swatch: (s: Stance) => string;
}) {
  const present = STANCES.filter((s) => run.shares[s.id] > 0);
  const order = Object.fromEntries(STANCES.map((s, i) => [s.id, i])) as Record<Stance, number>;
  const voices = [...run.answers].sort((a, b) => order[a.stance] - order[b.stance]);
  const changedPct = Math.round((run.changedMinds / Math.max(1, run.cohort.length)) * 100);
  const readAs = run.brief.category ? CATEGORY_LABEL[run.brief.category] : "General interest";
  return (
    <section className="ai-message" aria-live="polite" aria-label="Results">
      <div className="results-head">
        <div>
          <div className="res-hero">
            <span className="res-number">{pct(run.shares[run.top])}</span>
            <span className="res-label">
              <span className="swatch" style={{ background: swatch(run.top) }} />
              {STANCE_LABEL[run.top]}
            </span>
          </div>
          <p className="meta">
            Read as {readAs} · {run.cohort.length} of {panelSize.toLocaleString()} people answered · 2 rounds · ±{run.marginOfErrorPts} pts at
            this size · {changedPct}% changed their mind
          </p>
          <p className="selection-note">
            <UsersRound size={14} aria-hidden="true" />
            <span>{run.selection}</span>
          </p>
        </div>
        <button type="button" className="btn-ghost icon" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? "Show the full results" : "Collapse the results"}>
          {collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="bars">
            {present.map((s) => (
              <div key={s.id} className="bar-row">
                <div className="bar-label">
                  <span className="swatch" style={{ background: swatch(s.id) }} />
                  {s.label}
                  <span className="bar-value">{pct(run.shares[s.id])}</span>
                </div>
                <div className="track">
                  <span className="fill" style={{ width: pct(run.shares[s.id]), background: swatch(s.id) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="voices">
            <p className="section-label">In their words</p>
            <ul className="voice-list">
              {voices.map((a) => (
                <li key={a.persona.id} className="voice">
                  <span className="swatch" style={{ background: swatch(a.stance) }} aria-label={STANCE_LABEL[a.stance]} />
                  <p>
                    “{a.reason}”
                    <button type="button" className="voice-who" onClick={() => onPerson(a.persona)}>
                      {a.persona.name}, {a.persona.city}, {a.persona.age}
                    </button>
                    {a.changedFrom && <span className="pill-highlight">changed their mind</span>}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

function DetailsPanel({ details, onChange, onClose }: { details: AdDetails; onChange: (d: AdDetails) => void; onClose: () => void }) {
  const set = (k: keyof AdDetails) => (e: { target: { value: string } }) => onChange({ ...details, [k]: e.target.value });
  return (
    <div className="details-panel card">
      <div className="details-head">
        <div>
          <p className="strong">Ad details</p>
          <p className="muted small">The panel reads these as the ad itself. Leave any blank.</p>
        </div>
        <div className="details-actions">
          <button type="button" className="btn-ghost small-btn" onClick={() => onChange(EMPTY_DETAILS)}>
            Clear
          </button>
          <button type="button" className="btn-ghost icon" onClick={onClose} aria-label="Close ad details">
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="details-grid">
        <label>
          <span>Brand</span>
          <input className="details-input" value={details.brand} onChange={set("brand")} placeholder="Stride Club" />
        </label>
        <label>
          <span>Where it runs</span>
          <select className="details-input" value={details.where} onChange={set("where")}>
            <option value="">Work it out from the question</option>
            {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => (
              <option key={c} value={c}>
                {CHANNEL_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="span-2">
          <span>Offer</span>
          <input className="details-input" value={details.offer} onChange={set("offer")} placeholder="First month free" />
        </label>
        <label>
          <span>Price</span>
          <input className="details-input" value={details.price} onChange={set("price")} placeholder="$29 a month" />
        </label>
        <label>
          <span>When</span>
          <input className="details-input" value={details.when} onChange={set("when")} placeholder="This weekend" />
        </label>
        <label className="span-2">
          <span>Fine print</span>
          <input className="details-input" value={details.finePrint} onChange={set("finePrint")} placeholder="Auto-renews; cancel anytime" />
        </label>
      </div>
    </div>
  );
}

const level = (x: number, words: [string, string, string]) => (x < 0.34 ? words[0] : x < 0.67 ? words[1] : words[2]);

function PersonDrawer({
  person: p,
  answer,
  onClose,
  swatch,
}: {
  person: Persona;
  answer: Answer | null;
  onClose: () => void;
  swatch: (s: Stance) => string;
}) {
  const a = answer;
  const traits: [string, number, [string, string, string]][] = [
    ["Price sensitivity", p.priceSensitivity, ["Low", "Medium", "High"]],
    ["Tolerance for ads", p.adTolerance, ["Low", "Medium", "High"]],
    ["Swayed by others", p.conformity, ["Rarely", "Sometimes", "Often"]],
  ];
  return (
    <aside className="drawer" aria-label={`Profile: ${p.name}`}>
      <div className="drawer-head">
        <div>
          <p className="drawer-name">{p.name}</p>
          <p className="secondary">
            {p.age} · {p.occupation} · {p.city}
          </p>
        </div>
        <button type="button" className="btn-ghost icon" onClick={onClose} aria-label="Close profile">
          <X size={16} />
        </button>
      </div>
      <ul className="tags">
        <li className="tag">Household ${p.incomeK}k</li>
        {p.kids && <li className="tag">Kids at home</li>}
        {p.interests.map((i) => (
          <li key={i} className="tag">
            {CATEGORY_LABEL[i]}
          </li>
        ))}
      </ul>
      <p className="drawer-bio">{p.bio}</p>

      {a && (
        <div className="drawer-section">
          <p className="section-label">Their answer</p>
          <p className="drawer-answer">
            <span className="swatch" style={{ background: swatch(a.stance) }} />
            <span className="strong">{STANCE_LABEL[a.stance]}</span>
          </p>
          <p>“{a.reason}”</p>
          {a.changedFrom && <p className="muted small">Round 1: {STANCE_LABEL[a.changedFrom]}. Moved after hearing the group.</p>}
        </div>
      )}

      <div className="drawer-section">
        <p className="section-label">Shopping for</p>
        <p>{p.inMarket ? CATEGORY_LABEL[p.inMarket] : "Nothing in particular right now"}</p>
      </div>
      <div className="drawer-section">
        <p className="section-label">Where they see ads</p>
        <p>{p.channels.map((c) => CHANNEL_LABEL[c]).join(", ")}</p>
      </div>
      <div className="drawer-section">
        <p className="section-label">How they decide</p>
        <dl className="traits">
          {traits.map(([label, v, words]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span className="trait-track" aria-hidden="true">
                  <span className="trait-fill" style={{ width: `${Math.round(v * 100)}%` }} />
                </span>
                <span className="small secondary">{level(v, words)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="muted small drawer-foot">A fictional person, generated for this demo.</p>
    </aside>
  );
}
