import { LIVE_TITLES, MILESTONE_TITLES } from "./live-titles";
// Labels for achievement keys; unlocking is decided by public.g_achievements() on the server.
export const ACHIEVEMENTS: Record<string, { name: string; icon: string; how: string }> = {
  ...LIVE_TITLES, ...MILESTONE_TITLES,
  can_thu: { name: "Cần Thủ", icon: "🎣", how: "Top 1 bảng Câu cá tuần đã chốt" },
  can_thu_huyen_thoai: { name: "Cần Thủ Huyền Thoại", icon: "🐉", how: "Top 1 bảng Câu cá tuần đã chốt" },
  dai_gia: { name: "Đại Gia", icon: "💎", how: "Top 1 bảng Đất/Doanh nghiệp tuần đã chốt" },
  chu_nha_dinh_cao: { name: "Chủ Nhà Đỉnh Cao", icon: "🏰", how: "Top 1 bảng Đất/Doanh nghiệp tuần đã chốt" },
  cao_thu_sam: { name: "Cao Thủ Sâm Lốc", icon: "🃏", how: "Top 1 bảng Sâm lốc tuần đã chốt" },
  than_bai_sa_nga: { name: "Thần bài sa ngã", icon: "💸", how: "Thua 20 cược tài xỉu/đua ngựa" },
  vua_co_bac_bip: { name: "Vua cờ bạc bịp", icon: "🎰", how: "Thắng 20 cược tài xỉu/đua ngựa" },
  dai_gia_lo_buoc: { name: "Đại gia lỡ bước", icon: "🥲", how: "Tiền mặt dưới 1 triệu" },
  dia_chu: { name: "Địa chủ", icon: "🏘️", how: "Sở hữu 5 ô đất" },
  ty_phu: { name: "Tỷ phú", icon: "💎", how: "Có 1 tỷ tiền mặt" },
  vua_bai: { name: "Vua bài", icon: "🃏", how: "Thắng 10 ván bài/cờ" },
  cham_chi: { name: "Chăm chỉ", icon: "💪", how: "Hoàn thành 20 nhiệm vụ nghề" },
  lam_mom: { name: "Lắm mồm", icon: "🗣️", how: "Gửi 100 tin nhắn chat" },
  khach_quen_cong_an: { name: "Khách quen đồn công an", icon: "🚔", how: "Bị bắt 3 lần" },
};
export const titleLabel = (key: string | null | undefined) => {
  const a = key ? ACHIEVEMENTS[key] : undefined;
  return a ? `${a.icon} ${a.name}` : null;
};
export const WHEEL = [0, 100_000, 200_000, 500_000, 1_000_000, 5_000_000];
