import { describe, expect, it } from "vitest";
import { canWearLiveTitle, liveTitleKey, titleVisual, type LiveBoard } from "@/lib/live-titles";
const board: LiveBoard = { refreshed_at: "2026-12-14T05:02:00Z", next_at: "2026-12-14T05:07:00Z", server_now: "2026-12-14T05:02:00Z", scores: [
  { category: "farm", rank: 1, user_id: "one", username: "Một", score: 50 },
  { category: "farm", rank: 2, user_id: "two", username: "Hai", score: 40 },
  { category: "farm", rank: 3, user_id: "three", username: "Ba", score: 30 },
  { category: "farm", rank: 4, user_id: "four", username: "Bốn", score: 20 },
] };
describe("danh hiệu Top mỗi 5 phút", () => {
  it("Top 1–3 được đeo đúng hạng của mình", () => {
    for (const [user,rank] of [["one",1],["two",2],["three",3]] as const) expect(canWearLiveTitle(board,user,`live_farm_${rank}`,Date.parse(board.server_now))).toBe(true);
    expect(canWearLiveTitle(board,"four","live_farm_3",Date.parse(board.server_now))).toBe(false);
  });
  it("không đeo hạng hoặc bảng khác", () => {
    expect(canWearLiveTitle(board,"two","live_farm_1",Date.parse(board.server_now))).toBe(false);
    expect(canWearLiveTitle(board,"one","live_pool_1",Date.parse(board.server_now))).toBe(false);
  });
  it("không giữ danh hiệu của ảnh chốt đã hết hạn", () => expect(canWearLiveTitle(board,"one","live_farm_1",Date.parse(board.next_at))).toBe(false));
  it("chuyển quyền khi thứ hạng thay đổi", () => {
    const next = { ...board, next_at: "2026-12-14T05:12:00Z", scores: [{ ...board.scores[0]!, user_id:"two" }] };
    expect(canWearLiveTitle(next,"one","live_farm_1",Date.parse(board.next_at))).toBe(false);
    expect(canWearLiveTitle(next,"two","live_farm_1",Date.parse(board.next_at))).toBe(true);
  });
  it("không có danh hiệu Top 4; Top 1 dùng vương miện và các hạng khác dùng ngọc", () => {
    expect(liveTitleKey("farm",4)).toBeNull();
    expect(titleVisual("🌾 Thần Nông Đại Lục").ornament).toBe("crown");
    expect(titleVisual("live_farm_2").ornament).toBe("gem");
  });
});
