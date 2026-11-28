import { describe, expect, it } from "vitest";
import { beats, classify } from "@/lib/cards";

const c = (r: number, s: number) => r * 4 + s; // rank index, suit index

describe("tiến lên miền Bắc", () => {
  it("a single must follow the same suit", () => {
    expect(beats(classify([c(2, 0)]), classify([c(5, 0)])!, "tienlen")).toBe(true);
    expect(beats(classify([c(2, 0)]), classify([c(5, 3)])!, "tienlen")).toBe(false);
  });
  it("a quad chops a single 2", () => {
    expect(beats(classify([c(12, 3)]), classify([c(4, 0), c(4, 1), c(4, 2), c(4, 3)])!, "tienlen")).toBe(true);
  });
  it("three consecutive pairs chop a single 2", () => {
    expect(beats(classify([c(12, 0)]), classify([c(0, 0), c(0, 1), c(1, 0), c(1, 1), c(2, 0), c(2, 1)])!, "tienlen")).toBe(true);
  });
  it("a straight cannot contain a 2", () => {
    expect(classify([c(10, 0), c(11, 0), c(12, 0)])).toBeNull();
  });
});

describe("sâm lốc", () => {
  it("compares by rank only, ignoring suit", () => {
    expect(beats(classify([c(2, 3)]), classify([c(5, 0)])!, "sam")).toBe(true);
    expect(beats(classify([c(5, 3)]), classify([c(5, 0)])!, "sam")).toBe(false);
  });
});

import { playableCards as _pc } from "@/lib/cards";
describe("playable card hints", () => {
  // card id = rank*4 + suit; rank 0 = "3", rank 12 = "2"
  it("sâm: only higher singles can beat a single", () => {
    const prev = { type: "single" as const, len: 1, top: 5 * 4, cards: [5 * 4] }; // an 8
    const p = _pc([0, 4 * 4, 6 * 4 + 1, 12 * 4], prev, "sam");
    expect([...p].sort((a, b) => a - b)).toEqual([6 * 4 + 1, 12 * 4]);
  });
  it("sâm: a quad can chop a lone 2", () => {
    const prev = { type: "single" as const, len: 1, top: 12 * 4 + 3, cards: [12 * 4 + 3] };
    const quad = [8, 9, 10, 11];
    expect([...(_pc([...quad, 0], prev, "sam"))].sort((a, b) => a - b)).toEqual(quad);
  });
});
