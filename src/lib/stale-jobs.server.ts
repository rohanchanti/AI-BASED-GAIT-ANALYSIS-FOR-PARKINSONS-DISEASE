import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { STALE_RUN_MESSAGE, STALE_RUN_MINUTES, STALE_STATUSES, isStaleRun } from "./result-sanity";

/** Marks the user's stale queued/processing runs as failed. Never deletes runs. */
export async function recoverStaleRuns(supabase: SupabaseClient<Database>, userId: string) {
  const cutoff = new Date(Date.now() - STALE_RUN_MINUTES * 60_000).toISOString();
  const { data } = await supabase.from("analysis_runs").select("id, status, heartbeat_at, updated_at")
    .eq("owner_id", userId).in("status", [...STALE_STATUSES])
    .or(`heartbeat_at.lt.${cutoff},and(heartbeat_at.is.null,updated_at.lt.${cutoff})`).limit(200);
  const ids = (data ?? []).filter((r) => isStaleRun(r)).map((r) => r.id);
  if (!ids.length) return 0;
  const now = new Date().toISOString();
  const { error } = await supabase.from("analysis_runs")
    .update({ status: "failed", error_message: STALE_RUN_MESSAGE, completed_at: now, updated_at: now })
    .in("id", ids).in("status", [...STALE_STATUSES]);
  if (error) console.error("recoverStaleRuns", error.message);
  return error ? 0 : ids.length;
}
