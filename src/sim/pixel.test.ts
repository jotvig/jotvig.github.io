import { describe, expect, it } from "vitest";
import { buildGraph, deviceId, fnv1a, parseUserAgent, pixelUrl, probabilisticScore, type Signal } from "./pixel";

const sig = (key: string, value: string, stable = true): Signal => ({ group: "Device", key, label: key, value, stable });

describe("pixel helpers", () => {
  it("hashes deterministically", () => {
    expect(fnv1a("hello")).toBe(fnv1a("hello"));
    expect(fnv1a("hello")).not.toBe(fnv1a("hellp"));
    expect(fnv1a("")).toMatch(/^[0-9a-f]{8}$/);
  });

  it("builds the device ID from stable signals only, in any order", () => {
    const a = [sig("os", "macOS"), sig("screen", "1512x982"), sig("viewport", "800x600", false)];
    const b = [sig("viewport", "1440x900", false), sig("screen", "1512x982"), sig("os", "macOS")];
    expect(deviceId(a)).toBe(deviceId(b));
    expect(deviceId(a)).not.toBe(deviceId([sig("os", "Windows"), sig("screen", "1512x982")]));
  });

  it("reads common user agents", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
    const edge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 Edg/124.0";
    expect(parseUserAgent(mac)).toEqual({ browser: "Safari", os: "macOS", type: "Desktop" });
    expect(parseUserAgent(iphone)).toEqual({ browser: "Safari", os: "iOS", type: "Phone" });
    expect(parseUserAgent(edge)).toEqual({ browser: "Edge", os: "Windows", type: "Desktop" });
  });

  it("points the pixel at a placeholder collector", () => {
    const url = pixelUrl([sig("screen", "1512x982")], "dev_1");
    expect(url.startsWith("https://collect.example/px.gif?")).toBe(true);
    expect(url).toContain("did=dev_1");
  });
});

describe("identity graph", () => {
  const you = { id: "dev_abc", os: "macOS", browser: "Safari", timezone: "America/Edmonton" };

  it("weights household signals most", () => {
    expect(probabilisticScore({ ipHousehold: true, timezone: true, language: true, activeHours: true })).toBe(0.92);
    expect(probabilisticScore({ ipHousehold: false, timezone: true, language: true, activeHours: true })).toBe(0.37);
  });

  it("starts with just this browser", () => {
    const g = buildGraph(you, "fire");
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0].real).toBe(true);
    expect(g.edges).toHaveLength(0);
  });

  it("links the phone probabilistically, then confirms it with a login", () => {
    const phone = buildGraph(you, "phone");
    expect(phone.edges[0].kind).toBe("probabilistic");
    expect(phone.edges[0].confidence).toBeLessThan(1);
    const login = buildGraph(you, "login");
    expect(login.edges.filter((e) => e.kind === "deterministic")).toHaveLength(2);
    expect(login.edges[0].kind).toBe("probabilistic");
    expect(login.edges[0].confirmed).toBe(true);
    expect(phone.edges[0].confirmed).toBeUndefined();
    expect(login.nodes.filter((n) => n.real)).toHaveLength(1);
    expect(login.personId).toBe(phone.personId);
  });
});
