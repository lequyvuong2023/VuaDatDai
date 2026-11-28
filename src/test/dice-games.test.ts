import { describe, expect, it } from "vitest";
import { baucuaGross, taixiuResult } from "@/lib/game";

describe("bầu cua payout", () => {
  it("one matching die returns stake x2", () => expect(baucuaGross(100, "cua", ["cua", "ca", "ga"])).toBe(200));
  it("two matching dice return x3", () => expect(baucuaGross(100, "cua", ["cua", "cua", "ga"])).toBe(300));
  it("three matching dice return x4", () => expect(baucuaGross(100, "nai", ["nai", "nai", "nai"])).toBe(400));
  it("no match loses the stake", () => expect(baucuaGross(100, "bau", ["cua", "ca", "ga"])).toBe(0));
});
describe("tài xỉu", () => {
  it("11-17 is tài", () => expect(taixiuResult([5, 4, 2])).toBe("tai"));
  it("4-10 is xỉu", () => expect(taixiuResult([1, 4, 5])).toBe("xiu"));
  it("triple is house win", () => expect(taixiuResult([6, 6, 6])).toBe("bo3"));
});
