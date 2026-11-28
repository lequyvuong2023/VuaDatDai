import { describe, expect, it } from "vitest";
import { RENAME_FEE, renameValidation } from "@/lib/rename";

describe("character rename", () => {
  it("charges exactly five million", () => expect(RENAME_FEE).toBe(5_000_000));
  it("rejects insufficient cash", () => expect(renameValidation("Tên mới", "Tên cũ", 4_999_999).error).toBeTruthy());
  it("accepts exactly the fee", () => expect(renameValidation("Tên mới", "Tên cũ", 5_000_000).error).toBeNull());
  it("rejects empty names", () => expect(renameValidation("   ", "Tên cũ", 5_000_000).error).toBeTruthy());
  it("accepts 2–18 characters only", () => {
    expect(renameValidation("A", "Tên cũ", 5_000_000).error).toBeTruthy();
    expect(renameValidation("Ab", "Tên cũ", 5_000_000).error).toBeNull();
    expect(renameValidation("A".repeat(18), "Tên cũ", 5_000_000).error).toBeNull();
    expect(renameValidation("A".repeat(19), "Tên cũ", 5_000_000).error).toBeTruthy();
  });
  it("trims and rejects the current name", () => expect(renameValidation("  Tên cũ  ", "Tên cũ", 5_000_000).error).toBeTruthy());
  it("allows Vietnamese letters and rejects special characters", () => {
    expect(renameValidation("  Quý Vương  ", "Tên cũ", 5_000_000)).toEqual({ name: "Quý Vương", error: null });
    expect(renameValidation("<script>", "Tên cũ", 5_000_000).error).toBeTruthy();
  });
});