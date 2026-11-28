import { describe, expect, it } from "vitest";
import { canWearWeeklyTitle, titleWeek, type WeeklyBoard } from "@/lib/weekly-titles";

const board: WeeklyBoard = { week: "2026-11-23", ends_at: "2026-11-29T17:00:00Z", server_now: "2026-11-28T09:00:00Z", awards: [{ category: "fishing", user_id: "winner", username: "Quý", score: 30 }], scores: [{ category: "fishing", user_id: "challenger", username: "Lan", score: 40, rank: 1 }] };
describe("weekly top 1 title ownership", () => {
  it("uses Monday midnight in Vietnam", () => {
    expect(titleWeek(Date.parse("2026-11-29T16:59:59Z"))).toBe("2026-11-23");
    expect(titleWeek(Date.parse("2026-11-29T17:00:00Z"))).toBe("2026-11-30");
  });
  it("lets the finalized top 1 wear the title", () => expect(canWearWeeklyTitle(board,"winner","can_thu",Date.parse("2026-11-28T09:00:00Z"))).toBe(true));
  it("does not award the unfinished week's leader", () => expect(canWearWeeklyTitle(board,"challenger","can_thu",Date.parse("2026-11-28T09:00:00Z"))).toBe(false));
  it("keeps each category independent", () => expect(canWearWeeklyTitle(board,"winner","cao_thu_sam",Date.parse("2026-11-28T09:00:00Z"))).toBe(false));
  it("confiscates titles at the exact end of the week", () => expect(canWearWeeklyTitle(board,"winner","can_thu",Date.parse("2026-11-29T17:00:00Z"))).toBe(false));
  it("transfers the title to the next winner", () => {
    const next: WeeklyBoard = { ...board, week: "2026-11-30", ends_at: "2026-12-06T17:00:00Z", awards: [{ category: "fishing", user_id: "challenger", username: "Lan", score: 40 }] };
    expect(canWearWeeklyTitle(next,"winner","can_thu",Date.parse("2026-11-30T00:00:00Z"))).toBe(false);
    expect(canWearWeeklyTitle(next,"challenger","can_thu",Date.parse("2026-11-30T00:00:00Z"))).toBe(true);
  });
});