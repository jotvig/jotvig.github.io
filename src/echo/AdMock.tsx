import {
  Car,
  Drumstick,
  Dumbbell,
  Gamepad2,
  Headphones,
  Landmark,
  Megaphone,
  Mic,
  Play,
  Plane,
  ShoppingBasket,
  Sparkles,
  Tent,
  Thermometer,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { Brief, Category, Channel } from "../sim/panel";

// A concept mock of the ad, drawn from the brief's structured fields by a fixed template.
// Brand as plain text, never a logo; words only from the question and details.

const ICON: Record<Category, LucideIcon> = {
  fitness: Dumbbell,
  food: Drumstick,
  tech: Headphones,
  finance: Landmark,
  travel: Plane,
  sports: Trophy,
  family: Tent,
  auto: Car,
  beauty: Sparkles,
  gaming: Gamepad2,
  home: Thermometer,
  grocery: ShoppingBasket,
};

const HUE: Record<Category, number> = {
  fitness: 150,
  food: 28,
  tech: 220,
  finance: 200,
  travel: 195,
  sports: 0,
  family: 95,
  auto: 250,
  beauty: 330,
  gaming: 275,
  home: 40,
  grocery: 120,
};

export const FORMAT: Record<Channel, { label: string; kind: "landscape" | "video" | "portrait" | "text" | "script" }> = {
  billboard: { label: "Digital billboard · 1920×1080", kind: "landscape" },
  ctv: { label: "CTV spot · still frame", kind: "video" },
  social: { label: "Social feed · 1080×1350", kind: "portrait" },
  news: { label: "Native ad · 1200×627", kind: "landscape" },
  search: { label: "Search ad", kind: "text" },
  podcast: { label: "Podcast read · script", kind: "script" },
  radio: { label: "Radio spot · script", kind: "script" },
};

export function AdMock({ brief, caption = true }: { brief: Brief; caption?: boolean }) {
  const f = FORMAT[brief.channel];
  const Icon = brief.category ? ICON[brief.category] : Megaphone;
  const hue = brief.category ? HUE[brief.category] : 220;
  const { headline, body, cta, fine } = brief.copy;
  const brand = brief.details.brand.trim() || "Your brand";

  return (
    <figure className="mock-wrap">
      <div className={`mock mock-${f.kind}`} style={{ ["--hue" as string]: hue }} role="img" aria-label={`Concept mock: ${brand}. ${headline}.`}>
        {f.kind === "text" ? (
          <div className="mock-search">
            <p className="ms-sponsored">Sponsored · {brand.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example</p>
            <p className="ms-title">
              {brand}: {headline}
            </p>
            {body && <p className="ms-body">{body}</p>}
            {fine && <p className="ms-fine">{fine}</p>}
          </div>
        ) : f.kind === "script" ? (
          <div className="mock-script">
            <p className="msc-head">
              {brief.channel === "podcast" ? <Mic size={14} aria-hidden="true" /> : <Megaphone size={14} aria-hidden="true" />}
              Host read · about 30 s
            </p>
            <p className="msc-line">
              “This episode is brought to you by <strong>{brand}</strong>. {headline}.{body ? ` ${body}.` : ""}”
            </p>
            {fine && <p className="msc-fine">{fine}</p>}
          </div>
        ) : (
          <>
            <div className="mock-image">
              <Icon className="mock-icon" aria-hidden="true" strokeWidth={1.5} />
              <span className="mock-ph">Picture placeholder</span>
              {f.kind === "video" && (
                <span className="mock-play" aria-hidden="true">
                  <Play size={14} fill="currentColor" />
                </span>
              )}
            </div>
            <div className="mock-copy">
              <p className="mock-brand">{brand}</p>
              <p className="mock-headline">{headline}</p>
              {body && <p className="mock-body">{body}</p>}
              <span className="mock-cta">{cta}</span>
              {fine && <p className="mock-fine">{fine}</p>}
            </div>
          </>
        )}
      </div>
      {caption && <figcaption className="mock-caption">{f.label} · concept mock</figcaption>}
    </figure>
  );
}
