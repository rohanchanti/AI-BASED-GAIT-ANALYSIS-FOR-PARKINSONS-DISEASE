import { mean, median } from "./reference-timing";

export interface RefRow { id: string; group: string | null; strideMean: number | null; cv: number | null; status: string; note: string | null; walkNo?: number | null }
export interface RefGroup { group: string; records: number; meanStride: number | null; medianCv: number | null }

const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const hasNote = (r: RefRow) => !!r.note && r.note.trim() !== "";

/** gaitpdb feature row: stride mean from left foot; CV is the mean of available left/right CVs. */
export function fromFeature(f: Record<string, unknown>): RefRow {
  const cvs = [n(f.stride_time_left_cv_pct), n(f.stride_time_right_cv_pct)].filter((v): v is number => v !== null);
  return { id: String(f.file_name), group: (f.group_name as string) ?? null, strideMean: n(f.stride_time_left_mean_s), cv: cvs.length ? mean(cvs) : null, status: String(f.status), note: (f.note as string) ?? null, walkNo: n(f.walk_no) };
}
export function fromTiming(t: Record<string, unknown>): RefRow {
  return { id: String(t.record_id), group: (t.group_name as string) ?? null, strideMean: n(t.stride_mean_s), cv: n(t.stride_cv_pct), status: String(t.status), note: (t.note as string) ?? null };
}

/** Per-dataset summary. `usualWalkOnly` restricts group statistics to walk_no = 1. Rows with a note never enter group statistics. */
export function summarizeReference(rows: RefRow[], usualWalkOnly = false) {
  const scope = usualWalkOnly ? rows.filter((r) => r.walkNo === 1) : rows;
  const excluded = scope.filter(hasNote).length;
  const used = scope.filter((r) => !hasNote(r));
  const by = new Map<string, RefRow[]>();
  for (const r of used) by.set(r.group ?? "unspecified", [...(by.get(r.group ?? "unspecified") ?? []), r]);
  const groups: RefGroup[] = [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([group, rs]) => ({
    group, records: rs.length,
    meanStride: mean(rs.map((r) => r.strideMean).filter((v): v is number => v !== null)),
    medianCv: median(rs.map((r) => r.cv).filter((v): v is number => v !== null)),
  }));
  const perGroup = new Map<string, number>();
  for (const r of rows) perGroup.set(r.group ?? "unspecified", (perGroup.get(r.group ?? "unspecified") ?? 0) + 1);
  return {
    records: rows.length,
    recordsPerGroup: [...perGroup.entries()].sort(([a], [b]) => a.localeCompare(b)),
    unreliable: rows.filter((r) => r.status === "unreliable").length,
    scopeCount: scope.length, excluded, groups,
    notes: rows.filter(hasNote).map((r) => ({ id: r.id, note: r.note!.trim() })),
  };
}
