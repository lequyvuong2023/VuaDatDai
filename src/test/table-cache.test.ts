import { describe, expect, it } from "vitest";
import { mergeTableRow, removeTableRow } from "@/lib/table-cache";

describe("shared table updates", () => {
  const row = { id: "a", updated_at: "2026-11-29T09:00:00Z", turn: 0 };
  it("updates only the changed table without duplicating it", () => {
    const other = { ...row, id: "b" };
    const result = mergeTableRow([row, other], { ...row, turn: 1, updated_at: "2026-11-29T09:00:01Z" });
    expect(result).toEqual([{ ...row, turn: 1, updated_at: "2026-11-29T09:00:01Z" }, other]);
    expect(result[1]).toBe(other);
  });
  it("does not rewind a table when an older event arrives", () => {
    const rows = [{ ...row, turn: 2 }];
    expect(mergeTableRow(rows, { ...row, updated_at: "2026-11-29T08:59:59Z" })).toBe(rows);
  });
  it("bounds the lobby to 30 rows", () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ ...row, id: String(i) }));
    const result = mergeTableRow(rows, row);
    expect(result).toHaveLength(30);
    expect(result[0]?.id).toBe("a");
    expect(result.some(t => t.id === "29")).toBe(false);
  });
  it("removes closed tables and preserves the others", () => {
    expect(removeTableRow([row, { ...row, id: "b" }], "a")).toEqual([{ ...row, id: "b" }]);
  });
});