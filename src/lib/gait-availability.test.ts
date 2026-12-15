import { describe, expect, it } from "vitest";
import type { GaitEvent, PoseAnalysisFull } from "@/types/gait";
import { analysisFromEngine, generateMockAnalysis, unavailableGaitAnalysis } from "./mock-analysis";
import { computeGaitParameters } from "./gait-engine/parameters";
import { computePoseGaitParameters } from "./gait-engine/frames";
import { TIMING_FEATURE_KEYS } from "./gait-engine/frame-rate";

function syntheticWalk(durationSec: number, cadence: number): PoseAnalysisFull {
  const stepSec = 60 / cadence;
  const heelStrikes: GaitEvent[] = Array.from({ length: Math.floor(durationSec / stepSec) + 1 }, (_, index) => ({
    timestamp: index * stepSec,
    frameNumber: Math.round(index * stepSec * 30),
    side: index % 2 ? "right" as const : "left" as const,
    type: "heel_strike" as const,
    confidence: 0.9,
  }));
  const events = heelStrikes.flatMap((event): GaitEvent[] => {
    const toeOffTime = event.timestamp + stepSec * 1.2;
    if (toeOffTime > durationSec) return [event];
    return [event, {
      ...event,
      timestamp: toeOffTime,
      frameNumber: Math.round(toeOffTime * 30),
      type: "toe_off",
    }];
  });
  return {
    frames: Array.from({ length: durationSec * 30 + 1 }, (_, frameNumber) => ({
      timestamp: frameNumber / 30,
      frameNumber,
      landmarks: null,
      peopleDetected: 0,
    })),
    events,
  } as unknown as PoseAnalysisFull;
}

describe("gait values without invented replacements", () => {
  it("never generates random gait measurements", () => {
    for (const seed of ["one", "two"]) {
      const result = generateMockAnalysis("gait", "normal", seed);
      expect(result.parameters.every((p) => p.patient === null)).toBe(true);
      expect(result.probability).toBeNull();
      expect(result.confidence).toBeNull();
    }
  });

  it("preserves unavailable values through JSON persistence", () => {
    const result = JSON.parse(JSON.stringify(unavailableGaitAnalysis("normal")));
    expect(result.parameters[0].patient).toBeNull();
    expect(result.parameters[0].status).toBe("unavailable");
    expect(result.summary.overallGaitHealth).toBeNull();
  });

  it("retains measured engine cadence without inventing speed or risk", () => {
    const events = Array.from({ length: 24 }, (_, i) => ({
      timestamp: i * 0.5, frameNumber: i * 15,
      side: i % 2 ? "right" as const : "left" as const,
      type: "heel_strike" as const, confidence: 0.9,
    }));
    const result = analysisFromEngine(computeGaitParameters({ events }), "normal");
    expect(result.parameters.find((p) => p.key === "cadence")?.patient).toBe(120);
    expect(result.parameters.find((p) => p.key === "walking_speed")?.patient).toBeNull();
    expect(result.summary.parkinsonsRisk).toBeNull();
  });
  it("retains the calibration-required reason for uncalibrated spatial measures", () => {
    const result = analysisFromEngine(computeGaitParameters({ events: [], walkingDistanceM: 10 }), "normal");
    for (const key of ["walking_speed", "stride_length"]) {
      const parameter = result.parameters.find((p) => p.key === key);
      expect(parameter?.patient).toBeNull();
      expect(parameter?.interpretation).toBe("Not available - calibration required");
    }
  });
});

describe("full gait analysis timing path", () => {
  it("computes a clean 30-second, 30 fps walk at 110 steps/min without unreliable timing", () => {
    const result = computePoseGaitParameters(syntheticWalk(30, 110));
    const cadence = result.parameters.find((parameter) => parameter.key === "cadence");
    const strideTimeCV = result.parameters.find((parameter) => parameter.key === "strideTimeCV");
    const timing = result.parameters.filter((parameter) => TIMING_FEATURE_KEYS.has(parameter.key));

    expect(result.qualitySummary.frameRate.fps).toBeCloseTo(30, 8);
    expect(result.qualitySummary.frameRate.status).toBe("measured");
    expect(cadence?.value).not.toBeNull();
    expect(Math.abs((cadence?.value ?? 0) - 110)).toBeLessThanOrEqual(3);
    expect(strideTimeCV?.value).not.toBeNull();
    expect(strideTimeCV?.value ?? Infinity).toBeLessThan(5);
    expect(timing).toHaveLength(TIMING_FEATURE_KEYS.size);
    expect(timing.filter((parameter) => parameter.status === "unreliable")).toEqual([]);
  });

  it("marks supported timing features unreliable for the same walk only 6 seconds long", () => {
    const result = computePoseGaitParameters(syntheticWalk(6, 110));
    const timing = result.parameters.filter((parameter) =>
      TIMING_FEATURE_KEYS.has(parameter.key) && parameter.key !== "doubleSupport"
    );

    expect(result.qualitySummary.frameRate.status).toBe("measured");
    expect(timing.length).toBeGreaterThan(0);
    for (const parameter of timing) {
      expect(parameter).toMatchObject({
        value: null,
        status: "unreliable",
        reason: "too few valid intervals",
      });
    }
  });
});
