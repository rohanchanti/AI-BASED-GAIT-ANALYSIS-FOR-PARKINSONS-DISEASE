import { describe, expect, it } from "vitest";
import {
  firstReason,
  gaitTileState,
  isCompletedAnalysis,
  plainLanguageReason,
  qualityIssues,
} from "./dashboard-presentation";

describe("Dashboard analysis status presentation", () => {
  it("counts only complete and completed runs as completed analyses", () => {
    expect(isCompletedAnalysis("complete")).toBe(true);
    expect(isCompletedAnalysis("completed")).toBe(true);
    expect(isCompletedAnalysis("completed_with_warnings")).toBe(false);
    expect(isCompletedAnalysis("needs_better_video")).toBe(false);
    expect(isCompletedAnalysis("failed")).toBe(false);
  });

  it("explains too few valid intervals in plain language", () => {
    expect(plainLanguageReason("Too few valid left-foot intervals: 4 (at least 10 needed)")).toBe(
      "Video too short or tracking too unstable: only 4 left-foot steps found, at least 10 needed",
    );
  });

  it("uses the first saved reason for the Gait tile and supplies an empty-reason fallback", () => {
    const latest = {
      status: "needs_better_video",
      created_at: "2026-12-16T00:00:00Z",
      error_message: "Too few valid right-foot intervals: 4 (at least 10 needed); Frame rate missing or invalid",
    };
    expect(firstReason(latest.error_message)).toContain("only 4 right-foot steps found");
    expect(gaitTileState(latest, false)).toMatchObject({ available: false, label: "Needs better video" });
    expect(gaitTileState({ ...latest, status: "failed", error_message: null }, false)).toMatchObject({
      available: false,
      label: "Failed",
    });
    expect(firstReason(null)).toBe("No reason recorded");
  });

  it("never marks the Gait tile available without a completed gait analysis", () => {
    expect(gaitTileState(undefined, false).available).toBe(false);
    expect(gaitTileState({ status: "completed_with_warnings", created_at: "2026-12-16T00:00:00Z" }, false).available).toBe(false);
    expect(gaitTileState({ status: "completed", created_at: "2026-12-16T00:00:00Z" }, true).available).toBe(true);
  });

  it("reads only saved quality issue messages and advice", () => {
    expect(qualityIssues({ issues: [{ message: "Low light", advice: "Add front lighting.", severity: "blocking" }] })).toEqual([
      { message: "Low light", advice: "Add front lighting." },
    ]);
    expect(qualityIssues({ issues: [{ severity: "blocking" }] })).toEqual([]);
  });
});
