import { describe, expect, it } from "vitest";
import { EMPTY_LOOK, wear } from "@/lib/fashion";

describe("try-on", () => {
  it("wearing an item only changes its own slot", () => {
    const l = wear({ ...EMPTY_LOOK, outfit: "vest" }, "hat", "tai_meo");
    expect(l).toEqual({ ...EMPTY_LOOK, outfit: "vest", hat: "tai_meo" });
  });
  it("null takes the item off", () => expect(wear({ ...EMPTY_LOOK, pet: "pet_meo" }, "pet", null).pet).toBeNull());
});
