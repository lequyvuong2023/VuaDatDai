import { describe, expect, it } from "vitest";
import { characterDisplayName, nameplateOffset } from "@/lib/nameplate";

describe("character labels", () => {
  it("does not expose a full email in the scene", () => expect(characterDisplayName("Quý@example.com")).toBe("Quý"));
  it("preserves a valid short Vietnamese name", () => expect(characterDisplayName("Quý Vương")).toBe("Quý Vương"));
  it("limits legacy names to 18 characters", () => expect(Array.from(characterDisplayName("A".repeat(50))).length).toBe(18));
  it("keeps a label within the left and top edges", () => expect(nameplateOffset({ left: -30, top: -10, width: 150, height: 40 }, { left: 6, top: 6, right: 384, bottom: 838 })).toEqual({ x: 36, y: 16 }));
  it("keeps a label within the right and bottom edges", () => expect(nameplateOffset({ left: 300, top: 820, width: 150, height: 40 }, { left: 6, top: 6, right: 384, bottom: 838 })).toEqual({ x: -66, y: -22 }));
});