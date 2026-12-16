export const COMPLETED_ANALYSIS_STATUSES = ["complete", "completed"] as const;

export type DashboardQualityIssue = {
  message: string;
  advice: string;
};

export function isCompletedAnalysis(status: string | undefined) {
  return COMPLETED_ANALYSIS_STATUSES.includes(status as (typeof COMPLETED_ANALYSIS_STATUSES)[number]);
}

export function qualityIssues(value: unknown): DashboardQualityIssue[] {
  if (!value || typeof value !== "object" || !("issues" in value)) return [];
  const issues = (value as { issues?: unknown }).issues;
  if (!Array.isArray(issues)) return [];
  return issues.flatMap((issue) => {
    if (!issue || typeof issue !== "object") return [];
    const candidate = issue as { message?: unknown; advice?: unknown };
    if (typeof candidate.message !== "string" || !candidate.message.trim()) return [];
    return [{
      message: candidate.message.trim(),
      advice: typeof candidate.advice === "string" ? candidate.advice.trim() : "",
    }];
  });
}

function plainReasonPart(reason: string) {
  const intervals = reason.match(
    /^Too few valid (left|right)-foot intervals: (\d+|none recorded) \(at least (\d+) needed\)$/i,
  );
  if (intervals) {
    const [, side, count, needed] = intervals;
    const found = count === "none recorded" ? "no" : `only ${count}`;
    return `Video too short or tracking too unstable: ${found} ${side}-foot steps found, at least ${needed} needed`;
  }
  if (/^Frame rate missing or invalid$/i.test(reason)) {
    return "The video frame rate could not be measured reliably";
  }
  return reason;
}

/** Turns saved technical failures into concise, user-facing Dashboard explanations. */
export function plainLanguageReason(errorMessage: string | null | undefined) {
  const reason = errorMessage?.trim();
  if (!reason) return "No reason recorded";
  return reason.split(/;\s*/).filter(Boolean).map(plainReasonPart).join("; ") || "No reason recorded";
}

export function firstReason(errorMessage: string | null | undefined) {
  return plainLanguageReason(errorMessage).split(/;\s*/)[0] ?? "No reason recorded";
}

export function gaitTileState(
  latest: { status?: string; created_at: string; error_message?: string | null } | undefined,
  hasCompletedGait: boolean,
) {
  const date = latest ? new Date(latest.created_at).toLocaleDateString() : null;
  if (latest?.status === "needs_better_video") {
    return {
      available: false,
      label: "Needs better video",
      detail: `${date} · ${firstReason(latest.error_message)}`,
    };
  }
  if (latest?.status === "failed") {
    return {
      available: false,
      label: "Failed",
      detail: `${date} · ${firstReason(latest.error_message)}`,
    };
  }
  if (latest && hasCompletedGait && isCompletedAnalysis(latest.status)) {
    return { available: true, label: "Available", detail: null };
  }
  return { available: false, label: "Not available", detail: null };
}
