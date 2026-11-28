export type TitleCategory = "fishing" | "assets" | "sam";
export type WeeklyAward = { category: TitleCategory; user_id: string; username: string; score: number };
export type WeeklyBoard = { week: string; ends_at: string; server_now: string; awards: WeeklyAward[]; scores: (WeeklyAward & { rank: number })[] };
export const TITLE_CATEGORY: Record<string, TitleCategory> = { can_thu: "fishing", can_thu_huyen_thoai: "fishing", dai_gia: "assets", chu_nha_dinh_cao: "assets", cao_thu_sam: "sam" };
export const TITLE_BOARDS: { key: TitleCategory; label: string; icon: string }[] = [{ key: "fishing", label: "Câu cá", icon: "🎣" }, { key: "assets", label: "Đất & doanh nghiệp", icon: "🏘️" }, { key: "sam", label: "Sâm lốc", icon: "🃏" }];

export function titleWeek(at: number) {
  const local = new Date(at + 7 * 60 * 60 * 1000);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  local.setUTCDate(local.getUTCDate() - daysSinceMonday);
  return local.toISOString().slice(0, 10);
}
export function canWearWeeklyTitle(board: WeeklyBoard | undefined, user: string, title: string | null | undefined, at = Date.now()) {
  const category = title ? TITLE_CATEGORY[title] : undefined;
  return !!board && !!category && titleWeek(at) === board.week && at < Date.parse(board.ends_at) && board.awards.some(a => a.user_id === user && a.category === category);
}