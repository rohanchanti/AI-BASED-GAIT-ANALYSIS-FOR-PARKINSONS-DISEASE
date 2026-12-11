import { describe, it, expect } from "vitest";
import { summarizeReference, type RefRow } from "./reference-datasets";
const r = (p: Partial<RefRow>): RefRow => ({ id: "x", group: "PD", strideMean: 1, cv: 2, status: "estimated", note: null, walkNo: 1, ...p });
describe("summarizeReference", () => {
  it("excludes noted rows from group stats and counts them", () => {
    const s = summarizeReference([r({ strideMean: 1, cv: 2 }), r({ strideMean: 3, cv: 9, note: "gap" }), r({ strideMean: 2, cv: 4, status: "unreliable" })]);
    expect(s.excluded).toBe(1);
    expect(s.groups[0]).toMatchObject({ records: 2, meanStride: 1.5, medianCv: 3 });
    expect(s.unreliable).toBe(1);
    expect(s.notes).toEqual([{ id: "x", note: "gap" }]);
  });
  it("uses only walk_no 1 when requested", () => {
    const s = summarizeReference([r({ strideMean: 1 }), r({ strideMean: 5, walkNo: 2 })], true);
    expect(s.groups[0].meanStride).toBe(1);
    expect(s.records).toBe(2);
  });
});
