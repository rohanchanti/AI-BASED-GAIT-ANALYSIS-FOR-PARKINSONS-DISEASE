import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fromFeature, fromTiming, summarizeReference } from "@/lib/reference-datasets";

const LABEL = "Force-sensor reference data. Values are estimates from an unvalidated heel-strike detection method on unfiltered source series. Not video data, and not a validation of camera-derived measurements.";
const TEACHING = "Teaching collection, not intended for research or publication; shown for demonstration only and excluded from any combined statistics.";
const fmt = (v: number | null, d: number) => (v === null ? "Not available" : v.toFixed(d));
const isGaitdb = (name: string) => /\bgaitdb\b/i.test(name);
const isGaitpdb = (name: string) => /gaitpdb|Gait in Parkinson's Disease Database/i.test(name);

async function load() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { allowed: false as const };
  const roles = await supabase.from("user_roles").select("role").eq("user_id", auth.user.id);
  if (roles.error) throw roles.error;
  if (!(roles.data ?? []).some((r) => r.role === "researcher" || r.role === "admin")) return { allowed: false as const };
  const [ds, feats, tim, subs, files] = await Promise.all([
    supabase.from("reference_datasets").select("id,name,version,source_url,licence,description,pipeline_version,parameters").order("name"),
    supabase.from("reference_features").select("dataset_id,file_name,group_name,study,task,walk_no,stride_time_left_mean_s,stride_time_left_cv_pct,stride_time_right_cv_pct,status,note"),
    supabase.from("reference_timing_summaries").select("dataset_id,record_id,group_name,stride_mean_s,stride_cv_pct,status,note"),
    supabase.from("reference_subjects").select("dataset_id"),
    supabase.from("reference_files").select("dataset_id"),
  ]);
  for (const r of [ds, feats, tim, subs, files]) if (r.error) throw r.error;
  return {
    allowed: true as const,
    datasets: (ds.data ?? []).map((d) => {
      const pdb = isGaitpdb(d.name);
      const rows = pdb
        ? (feats.data ?? []).filter((f) => f.dataset_id === d.id).map((f) => fromFeature(f as Record<string, unknown>))
        : (tim.data ?? []).filter((t) => t.dataset_id === d.id).map((t) => fromTiming(t as Record<string, unknown>));
      return {
        ...d, pdb, summary: summarizeReference(rows, pdb),
        subjects: (subs.data ?? []).filter((s) => s.dataset_id === d.id).length,
        files: (files.data ?? []).filter((f) => f.dataset_id === d.id).length,
      };
    }),
  };
}

export function ReferenceDatasetsSection() {
  const q = useQuery({ queryKey: ["reference-datasets-section"], queryFn: load });
  return (
    <section className="mt-10" aria-labelledby="ref-datasets-h">
      <div className="text-xs uppercase tracking-[0.2em] text-cyan">Reference datasets</div>
      <h2 id="ref-datasets-h" className="mt-2 font-display text-2xl font-semibold">Reference datasets</h2>
      <p className="mt-2 text-xs text-warning">{LABEL}</p>
      {q.isLoading && <p className="mt-3 text-sm text-muted-foreground">Loading reference datasets…</p>}
      {q.isError && <p className="mt-3 text-sm text-destructive">Reference datasets could not be loaded. Please refresh the page or try again later.</p>}
      {q.data && !q.data.allowed && <p className="mt-3 text-sm text-muted-foreground">Reference datasets are available to researchers and administrators.</p>}
      {q.data?.allowed && q.data.datasets.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No reference datasets have been added yet.</p>}
      {q.data?.allowed && q.data.datasets.length > 0 && (
        <div className="mt-4 space-y-4">
          {q.data.datasets.map((d) => {
            const s = d.summary;
            return (
              <div key={d.id} className="glass rounded-2xl p-5 text-sm">
                <div className="font-medium">{d.name} <span className="text-muted-foreground">v{d.version}</span></div>
                {isGaitdb(d.name) && <p className="mt-1 text-xs text-warning">{TEACHING}</p>}
                <div className="mt-1 text-xs text-muted-foreground">Licence: {d.licence} · <a className="underline" href={d.source_url} target="_blank" rel="noreferrer">Source</a></div>
                {d.description && <p className="mt-2 text-xs text-muted-foreground">{d.description}</p>}
                <div className="mt-2 text-xs">
                  Records: {s.records}{s.recordsPerGroup.length > 0 && <> ({s.recordsPerGroup.map(([g, c]) => `${g}: ${c}`).join(", ")})</>} · Rows with status "unreliable": {s.unreliable}
                  {(d.subjects > 0 || d.files > 0) && <> · Subjects: {d.subjects} · Files: {d.files}</>}
                </div>
                {s.records === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No records are stored for this dataset yet.</p>
                ) : (
                  <>
                    {d.pdb && <p className="mt-2 text-xs text-muted-foreground">Group summary uses the usual-walk task only (walk_no = 1; {s.scopeCount} rows). Stride time is the left-foot mean; CV is the mean of left and right CVs per row.</p>}
                    <div className="overflow-x-auto">
                      <table className="mt-2 w-full min-w-[420px] text-xs">
                        <thead className="text-muted-foreground"><tr><th className="text-left py-1">Group</th><th className="text-right">Records used</th><th className="text-right">Mean stride time (s)</th><th className="text-right">Median stride-time CV (%)</th></tr></thead>
                        <tbody>
                          {s.groups.map((g) => (
                            <tr key={g.group} className="border-t border-white/10"><td className="py-1">{g.group}</td><td className="text-right">{g.records}</td><td className="text-right">{fmt(g.meanStride, 3)}</td><td className="text-right">{fmt(g.medianCv, 2)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{s.excluded} row{s.excluded === 1 ? " was" : "s were"} excluded from the group summary because they carry a data quality note.</p>
                  </>
                )}
                {s.notes.length > 0 && (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-cyan">Data quality notes ({s.notes.length})</summary>
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">{s.notes.map((n, i) => <li key={i}><b>{n.id}:</b> {n.note}</li>)}</ul>
                  </details>
                )}
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-cyan">Processing parameters</summary>
                  <div className="mt-1 text-muted-foreground">Pipeline version: {d.pipeline_version}</div>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-black/30 p-2">{JSON.stringify(d.parameters, null, 2)}</pre>
                </details>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
