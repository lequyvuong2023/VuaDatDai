import { describe, expect, it } from "vitest";
import { fishModelScale, fishPreviewDistance, fishWorldLength } from "@/lib/fishing/size";
describe("fish size follows centimetres, not size-tier display buckets", () => {
  it("a 259.2cm dolphin is 2.592 scene metres", () => {
    expect(fishWorldLength(259.2)).toBe(2.592);
  });
  it("1500cm whale stays 50 times as long as a 30cm axolotl", () => {
    expect(fishWorldLength(1500) / fishWorldLength(30)).toBe(50);
  });
  it("200cm catch is exactly twice a 100cm catch on the same model", () => {
    expect(fishModelScale(200, 0.8) / fishModelScale(100, 0.8)).toBe(2);
  });
  it("different authored models normalize to the same real length", () => {
    expect(fishModelScale(100, 0.5) * 0.5).toBe(1);
    expect(fishModelScale(100, 0.8) * 0.8).toBe(1);
  });
  it("a result camera remains fixed for smaller versus larger catches of one species", () => {
    expect(fishPreviewDistance(260)).toBe(6.5);
    expect(fishWorldLength(140) / fishWorldLength(260)).toBeCloseTo(140 / 260);
  });
});