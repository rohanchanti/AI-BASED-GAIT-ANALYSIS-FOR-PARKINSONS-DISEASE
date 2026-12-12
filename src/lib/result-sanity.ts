/** Server-side plausibility checks for saved gait results. Pure and client-safe. */
export const SANITY_LIMITS = {
  cadence: [20, 200] as const,
  strideTime: [0.4, 3.0] as const,
  stepTime: [0.3, 1.5] as const,
  minIntervalsPerFoot: 10,
};

export const STALE_RUN_MINUTES = 15;
export const STALE_RUN_MESSAGE = "Analysis did not finish (interrupted)";
export const STALE_STATUSES = ["queued", "processing"] as const;

export type SanityCheck = { name: string; passed: boolean; detail: string };

type Param = { key?: string; value?: number | null };
type SideQ = { step?: { remaining?: number }; stride?: { remaining?: number } };

const RANGES: Array<{ keys: string[]; label: string; unit: string; range: readonly [number, number] }> = [
  { keys: ["cadence"], label: "Cadence", unit: "steps/min", range: SANITY_LIMITS.cadence },
  { keys: ["strideTime", "strideTimeLeft", "strideTimeRight"], label: "Stride time", unit: "s", range: SANITY_LIMITS.strideTime },
  { keys: ["stepTime", "stepTimeLeft", "stepTimeRight"], label: "Step time", unit: "s", range: SANITY_LIMITS.stepTime },
];

/** Missing (null) values are not checked against ranges; they stay unavailable/unreliable as reported. */
export function validateGaitResults(engine: unknown, fps: number | null | undefined) {
  const e = (engine ?? {}) as { parameters?: Param[]; qualitySummary?: { intervalFiltering?: Record<string, SideQ> } };
  const params = Array.isArray(e.parameters) ? e.parameters : [];
  const checks: SanityCheck[] = [];

  for (const r of RANGES) {
    for (const key of r.keys) {
      const v = params.find((p) => p.key === key)?.value;
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      const passed = v >= r.range[0] && v <= r.range[1];
      const name = key === r.keys[0] ? r.label : `${r.label} (${key.endsWith("Left") ? "left" : "right"})`;
      checks.push({
        name: `${key}_range`,
        passed,
        detail: passed ? `${name} within ${r.range[0]}–${r.range[1]} ${r.unit}`
          : `${name} outside plausible range: ${+v.toFixed(2)} ${r.unit}`,
      });
    }
  }

  const filtering = e.qualitySummary?.intervalFiltering;
  for (const side of ["left", "right"] as const) {
    const n = filtering?.[side]?.step?.remaining;
    const passed = typeof n === "number" && n >= SANITY_LIMITS.minIntervalsPerFoot;
    checks.push({
      name: `${side}_valid_intervals`,
      passed,
      detail: passed ? `${n} valid ${side} intervals`
        : `Too few valid ${side}-foot intervals: ${typeof n === "number" ? n : "none recorded"} (at least ${SANITY_LIMITS.minIntervalsPerFoot} needed)`,
    });
  }

  const fpsOk = typeof fps === "number" && Number.isFinite(fps) && fps > 0;
  checks.push({ name: "fps_present", passed: fpsOk, detail: fpsOk ? `Frame rate ${+fps!.toFixed(2)} fps` : "Frame rate missing or invalid" });

  const failures = checks.filter((c) => !c.passed).map((c) => c.detail);
  return { ok: failures.length === 0, checks, failures };
}

/** A queued/processing run is stale when its heartbeat (or last update) is older than 15 minutes. */
export function isStaleRun(run: { status: string; heartbeat_at?: string | null; updated_at?: string | null }, now = Date.now()) {
  if (!(STALE_STATUSES as readonly string[]).includes(run.status)) return false;
  const last = run.heartbeat_at ?? run.updated_at;
  if (!last) return false;
  const t = Date.parse(last);
  return Number.isFinite(t) && now - t > STALE_RUN_MINUTES * 60_000;
}
