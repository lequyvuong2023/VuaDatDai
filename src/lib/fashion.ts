// Visual data for wearable items (three.js needs literal colors). Rules about owning/equipping live on the server.
export type Style = "cute" | "street" | "royal" | "edgy";
export const STYLES: Record<Style, { name: string; icon: string }> = {
  cute: { name: "Dễ thương", icon: "🎀" }, street: { name: "Năng động", icon: "🛹" },
  royal: { name: "Hoàng gia", icon: "👑" }, edgy: { name: "Cá tính", icon: "⚡" },
};
export const WEAR_KINDS = [
  { kind: "outfit", name: "Áo", icon: "👕" }, { kind: "pants", name: "Quần/váy", icon: "👖" }, { kind: "shoes", name: "Giày", icon: "👟" },
  { kind: "hat", name: "Mũ/tai", icon: "🐱" }, { kind: "glasses", name: "Kính", icon: "👓" }, { kind: "jewelry", name: "Trang sức", icon: "💍" },
  { kind: "wings", name: "Cánh", icon: "🧚" }, { kind: "backpack", name: "Balo", icon: "🎒" }, { kind: "pet", name: "Thú cưng", icon: "🐈" },
] as const;
export type WearKind = (typeof WEAR_KINDS)[number]["kind"];

export const OUTFIT_COLOR: Record<string, string> = {
  ao_thun: "#f4f4f4", ao_ba_ba: "#b07a45", hoodie: "#4a6bb0", dong_phuc: "#2fa84f", ao_dai: "#d81e3c", vest: "#2a2a35",
  ao_no_hong: "#ff8fb8", ao_soc_thuy_thu: "#ffffff", ao_khoac_caro: "#d9534f", ao_tui_hop: "#6b8e4e", ao_choang_sao: "#5b3fc4", ao_da_dinh: "#2a2a2e",
};
export type Pattern = "plain" | "stripe" | "plaid" | "star";
export const OUTFIT_PATTERN: Record<string, Pattern> = { ao_soc_thuy_thu: "stripe", ao_khoac_caro: "plaid", ao_choang_sao: "star" };
export const PANTS_COLOR: Record<string, string> = { quan_jean: "#3a5f9a", quan_kaki: "#c9ac78", quan_au: "#25252c", vay: "#e0304a" };
export const SHOES_COLOR: Record<string, string> = {
  dep_to_ong: "#4a90d9", giay_the_thao: "#f4f4f4", giay_da: "#6a3c1e", cao_got: "#d81e3c", giay_sneaker: "#ffffff", bot_da: "#4a2c1a", dep_tho: "#ffd1dc",
};
export const VEHICLE_SPEED: Record<string, number> = { xe_dap: 1.4, xe_may: 2, xe_ga: 2.2, o_to: 2.8, sieu_xe: 3.5 };

export interface Look {
  outfit: string | null; pants: string | null; shoes: string | null; jewelry: string | null;
  hat: string | null; glasses: string | null; wings: string | null; backpack: string | null; pet: string | null;
}
export const EMPTY_LOOK: Look = { outfit: null, pants: null, shoes: null, jewelry: null, hat: null, glasses: null, wings: null, backpack: null, pet: null };
export const EMOTES = [
  { key: "heart", icon: "❤️" }, { key: "star", icon: "⭐" }, { key: "wow", icon: "❗" }, { key: "laugh", icon: "😆" }, { key: "wave", icon: "👋" }, { key: "jump", icon: "🦘" },
] as const;
export type Emote = (typeof EMOTES)[number]["key"];

/** Equip `item` of `kind` on a look (null takes it off). Pure, used for instant try-on preview. */
export function wear(look: Look, kind: WearKind, item: string | null): Look {
  return { ...look, [kind]: item };
}
