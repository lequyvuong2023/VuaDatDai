export type LiveCategory = "farm" | "fishing" | "pool" | "assets";
export type LiveRow = { category: LiveCategory; rank: number; user_id: string; username: string; score: number };
export type LiveBoard = { refreshed_at: string; next_at: string; server_now: string; scores: LiveRow[] };
export const LIVE_BOARDS: { key: LiveCategory; label: string; icon: string; rule: string }[] = [
  { key: "farm", label: "Nông trại", icon: "🌾", rule: "Tổng nông sản đưa vào kho từ thu hoạch; không tính đồ chế biến hay hái trộm." },
  { key: "fishing", label: "Câu cá", icon: "🎣", rule: "Tổng điểm cá đã câu: mỗi cá bằng độ hiếm 1–4; cá sổng không tính." },
  { key: "pool", label: "Bida", icon: "🎱", rule: "Số trận thắng phòng Bida từ khi mở bảng mới; không tính tập luyện." },
  { key: "assets", label: "Tài sản", icon: "💎", rule: "Tiền mặt, tiết kiệm, giá đất/nhà và vốn doanh nghiệp đang sở hữu." },
];
export const LIVE_NAMES: Record<LiveCategory, readonly [string, string, string]> = {
  farm: ["Thần Nông Đại Lục", "Phú Nông Xứ Sở", "Bậc Thầy Canh Tác"],
  fishing: ["Hải Vương Huyền Thoại", "Thợ Săn Thủy Quái", "Cần Thủ Lừng Danh"],
  pool: ["Cơ Thủ Thần Cơ", "Bậc Thầy Cơ Bida", "Tay Cơ Bất Bại"],
  assets: ["Vua Đất Đai", "Trùm Bất Động Sản", "Tài Phiệt Thành Phố"],
};
export const MILESTONE_TITLES: Record<string, { name: string; icon: string; how: string }> = {
  farm_20: { name: "Nông Dân Chăm Chỉ", icon: "🍃", how: "Thu hoạch 20 nông sản" },
  farm_100: { name: "Bàn Tay Vàng", icon: "🌻", how: "Thu hoạch 100 nông sản" },
  farm_500: { name: "Hồn Quê Việt", icon: "🌾", how: "Thu hoạch 500 nông sản" },
  fish_10: { name: "Sát Cá Ven Hồ", icon: "🐟", how: "Câu được 10 cá" },
  fish_50: { name: "Thợ Câu Lão Luyện", icon: "🐠", how: "Câu được 50 cá" },
  fish_100: { name: "Huyền Thoại Bờ Hồ", icon: "🔱", how: "Câu được 100 cá" },
  pool_1: { name: "Tay Cơ Triển Vọng", icon: "🎱", how: "Thắng 1 trận trong phòng Bida" },
  pool_10: { name: "Đường Cơ Nghệ Thuật", icon: "🎯", how: "Thắng 10 trận trong phòng Bida" },
  pool_50: { name: "Huyền Thoại Bàn Nỉ", icon: "🏆", how: "Thắng 50 trận trong phòng Bida" },
};
export const LIVE_TITLES: Record<string, { name: string; icon: string; how: string }> = Object.fromEntries(
  LIVE_BOARDS.flatMap(b => LIVE_NAMES[b.key].map((name, i) => [`live_${b.key}_${i + 1}`, { name, icon: b.icon, how: `Top ${i + 1} ${b.label} · cập nhật mỗi 5 phút` }]))
);
export const PERMANENT_TITLE_KEYS = new Set([...Object.keys(MILESTONE_TITLES), "dia_chu", "ty_phu", "cham_chi"]);
export function liveTitleKey(category: LiveCategory, rank: number) { return rank >= 1 && rank <= 3 ? `live_${category}_${rank}` : null; }
export function canWearLiveTitle(board: LiveBoard | undefined, user: string, title: string, at = Date.now()) {
  return !!board && at < Date.parse(board.next_at) && board.scores.some(r => r.user_id === user && liveTitleKey(r.category,r.rank) === title);
}
export function titleVisual(title: string | null | undefined) {
  const key = title && LIVE_TITLES[title] ? title : Object.entries(LIVE_TITLES).find(([,v]) => title?.includes(v.name))?.[0];
  const rank = key ? Number(key.slice(-1)) : 0;
  const category = key?.split("_")[1] ?? (title?.includes("Nông") || title?.includes("Quê") ? "farm" : title?.includes("Cá") || title?.includes("Câu") || title?.includes("Hồ") ? "fishing" : "assets");
  return { rank, category, ornament: rank === 1 ? "crown" as const : "gem" as const };
}
