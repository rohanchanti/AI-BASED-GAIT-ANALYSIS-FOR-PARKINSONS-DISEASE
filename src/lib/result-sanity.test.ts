import { describe, it, expect } from "vitest";
import { validateGaitResults, isStaleRun } from "./result-sanity";

const engine = (cadence: number, intervals = 12) => ({
  parameters: [
    { key: "cadence", value: cadence },
    { key: "strideTime", value: 1.1 },
    { key: "stepTime", value: 0.55 },
  ],
  qualitySummary: { intervalFiltering: { left: { step: { remaining: intervals } }, right: { step: { remaining: intervals } } } },
});

describe("validateGaitResults", () => {
  it("passes plausible values", () => {
    expect(validateGaitResults(engine(110), 30).ok).toBe(true);
  });
  it("fails cadence 240", () => {
    const r = validateGaitResults(engine(240), 30);
    expect(r.ok).toBe(false);
    expect(r.failures).toContain("Cadence outside plausible range: 240 steps/min");
  });
  it("fails with 5 intervals per foot", () => {
    const r = validateGaitResults(engine(110, 5), 30);
    expect(r.ok).toBe(false);
    expect(r.checks.find((c) => c.name === "left_valid_intervals")?.passed).toBe(false);
  });
  it("fails when fps is missing", () => {
    const r = validateGaitResults(engine(110), null);
    expect(r.ok).toBe(false);
    expect(r.failures).toContain("Frame rate missing or invalid");
  });
});

describe("isStaleRun", () => {
  const now = Date.parse("2026-12-12T12:00:00Z");
  it("marks processing runs idle for more than 15 minutes", () => {
    expect(isStaleRun({ status: "processing", heartbeat_at: "2026-12-12T11:44:00Z" }, now)).toBe(true);
    expect(isStaleRun({ status: "queued", heartbeat_at: null, updated_at: "2026-12-12T11:40:00Z" }, now)).toBe(true);
  });
  it("keeps recent or finished runs", () => {
    expect(isStaleRun({ status: "processing", heartbeat_at: "2026-12-12T11:50:00Z" }, now)).toBe(false);
    expect(isStaleRun({ status: "completed", heartbeat_at: "2026-12-12T10:00:00Z" }, now)).toBe(false);
  });
});
