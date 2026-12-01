import { describe, expect, it } from "vitest";
import {
  EMPTY_DETAILS,
  IDEAS,
  STANCES,
  filterPanel,
  generatePanel,
  marginOfError,
  pickCohort,
  readBrief,
  runPanel,
} from "./panel";

describe("persona panel simulator", () => {
  const panel = generatePanel();
  const briefs = IDEAS.map((i) => readBrief(i.question, i.details));

  it("generates the same panel from the same seed, with unique names", () => {
    expect(generatePanel()).toEqual(panel);
    expect(new Set(panel.map((p) => p.name)).size).toBe(panel.length);
  });

  it("replays answers identically", () => {
    for (const b of briefs) expect(runPanel(panel, b, "likely", 30)).toEqual(runPanel(panel, b, "likely", 30));
  });

  it("shares add up to 100% and everyone answers", () => {
    for (const b of briefs) {
      const run = runPanel(panel, b, "random", 60);
      const total = Object.values(run.shares).reduce((a, n) => a + n, 0);
      expect(total).toBeCloseTo(1, 6);
      expect(run.answers).toHaveLength(60);
    }
  });

  it("likely audience caps each city at two while other cities remain", () => {
    const cohort = pickCohort(panel, briefs[0], "likely", 30);
    const perCity = new Map<string, number>();
    for (const p of cohort) perCity.set(p.city, (perCity.get(p.city) ?? 0) + 1);
    expect(Math.max(...perCity.values())).toBeLessThanOrEqual(2);
  });

  it("the likely audience leans more positive than a random cross-section", () => {
    let likelier = 0;
    for (const b of briefs) {
      const positive = (s: Record<string, number>) => s.would_act + s.try_later + s.maybe;
      if (positive(runPanel(panel, b, "likely", 60).shares) >= positive(runPanel(panel, b, "random", 60).shares)) likelier++;
    }
    expect(likelier).toBeGreaterThanOrEqual(briefs.length - 1);
  });

  it("produces a spread of answers, not one stance for everyone", () => {
    for (const b of briefs) {
      const run = runPanel(panel, b, "random", 60);
      expect(STANCES.filter((s) => run.shares[s.id] > 0).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("filters by area and segment", () => {
    const canadianParents = filterPanel(panel, "canada", "parents");
    expect(canadianParents.length).toBeGreaterThan(10);
    expect(canadianParents.every((p) => p.region === "canada" && p.kids)).toBe(true);
  });

  it("reads a typed question with no details", () => {
    const b = readBrief("Would a podcast ad for a new gym with a free first month get you to sign up?", EMPTY_DETAILS);
    expect(b.category).toBe("fitness");
    expect(b.channel).toBe("podcast");
    expect(b.offerStrength).toBeGreaterThan(0.5);
  });

  it("never invents an offer: mock copy comes only from the question and details", () => {
    const b = readBrief("Would you try a new coffee shop?", EMPTY_DETAILS);
    expect(b.copy.body).toBe("");
    expect(b.copy.fine).toBe("");
  });

  it("margin of error matches the usual 95% worst case", () => {
    expect(marginOfError(8)).toBe(35);
    expect(marginOfError(30)).toBe(18);
    expect(marginOfError(60)).toBe(13);
  });
});
