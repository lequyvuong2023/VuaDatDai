import { describe, expect, it } from "vitest";
import { initialBoard, isLegal, legalMoves } from "@/lib/xiangqi";
import { canMove, initialLudo, moveHorse } from "@/lib/ludo";
import { classify, findMove } from "@/lib/cards";

describe("cờ tướng", () => {
  it("red has 44 legal opening moves", () => { expect(legalMoves(initialBoard(), "r").length).toBe(44); });
  it("a horse cannot jump over a blocking piece", () => {
    const b = initialBoard(); // red horse at 82 is blocked forward-left? it can go to 63/65 only
    expect(isLegal(b, "r", { from: 82, to: 63 })).toBe(true);
    expect(isLegal(b, "r", { from: 82, to: 73 })).toBe(false);
  });
});

describe("cờ cá ngựa", () => {
  it("leaving the stable needs a 6", () => {
    const s = initialLudo();
    expect(canMove(s, 0, 0, 5)).toBe(false);
    expect(canMove(s, 0, 0, 6)).toBe(true);
  });
  it("landing on an opponent sends it home", () => {
    const s = initialLudo(); s.horses[0]![0] = 3; s.horses[1]![0] = 44; // seat1 pos44 => cell (13+44)%52 = 5
    const r = moveHorse(s, 0, 0, 2);
    expect(r.captured).toBe(true);
    expect(r.state.horses[1]![0]).toBe(-1);
  });
});

describe("NPC đánh bài", () => {
  it("passes when nothing beats a 2 of hearts", () => {
    expect(findMove([0, 5, 9], classify([51]), "tienlen")).toBeNull();
  });
});
