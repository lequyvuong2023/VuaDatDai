import { describe, expect, it } from "vitest";
import { followingSeat, skipCardTurn, turnExpired, turnLeft, turnStart } from "@/lib/turns";
describe("giới hạn lượt", () => {
  for (const game of ["tienlen", "sam", "xiangqi", "ludo"] as const) {
    it(`${game}: chỉ hết giờ ở đúng hạn`, () => {
      const duration = game === "tienlen" || game === "sam" ? 45_000 : 60_000;
      expect(turnExpired(game, 1000, 1000 + duration - 1)).toBe(false);
      expect(turnExpired(game, 1000, 1000 + duration)).toBe(true);
      expect(turnLeft(game, 1000, 1000 + duration + 500)).toBe(0);
    });
  }
  it("hết giờ đi đầu: giữ nguyên bài, chuyển người kế tiếp", () => {
    expect(skipCardTurn(0, ["a", "b", "c", null], [], null)).toEqual({ turn: 1, passed: [], last_play: null });
  });
  it("hết giờ chặn: bỏ lượt mà không đánh bài thay", () => {
    const last = { seat: 0, cards: [4] };
    expect(skipCardTurn(1, ["a", "b", "c", null], [], last)).toEqual({ turn: 2, passed: [1], last_play: last });
  });
  it("mọi người bỏ lượt: trả vòng mới cho người đánh cuối", () => {
    expect(skipCardTurn(2, ["a", "b", "c", null], [1], { seat: 0, cards: [4] })).toEqual({ turn: 0, passed: [], last_play: null });
  });
  it("cờ chuyển qua ghế trống, không tự đi quân", () => { expect(followingSeat(1, ["a", "b", null, "d"])).toBe(3); });
  it("gieo xúc xắc không gia hạn lượt", () => { expect(turnStart("2026-01-01T00:01:00Z", { turnStartedAt: 1000, dice: 6 })).toBe(1000); });
});