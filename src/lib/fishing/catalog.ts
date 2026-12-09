export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";
export type FishSpecies = {
  id: string;
  name: string;
  sizeTier: number;
  rarity: Rarity;
  basePrice: number;
  minCm: number;
  maxCm: number;
  biteWindowMs: number;
  colorPalette: readonly string[];
  shape: string;
  spot: "lake" | "river";
  trash?: boolean;
};
const entry = (
  id: string,
  name: string,
  sizeTier: number,
  rarity: Rarity,
  basePrice: number,
  minCm: number,
  maxCm: number,
  biteWindowMs: number,
  shape: string,
  spot: "lake" | "river",
  colorPalette: readonly string[],
  trash = false,
): FishSpecies => ({
  id,
  name,
  sizeTier,
  rarity,
  basePrice,
  minCm,
  maxCm,
  biteWindowMs,
  shape,
  spot,
  colorPalette,
  trash,
});
// Palette entries refer to semantic art tokens, resolved by the renderer, not external images.
export const FISH_CATALOG: readonly FishSpecies[] = [
  entry("guppy", "Cá Bảy Màu", 1, "Common", 60, 4, 8, 1500, "fan", "lake", [
    "fish-orange",
    "fish-aqua",
  ]),
  entry("sardine", "Cá Mòi", 1, "Common", 75, 10, 18, 1450, "slender", "river", [
    "fish-silver",
    "fish-aqua",
  ]),
  entry("prawn", "Tôm Sú", 1, "Rare", 180, 12, 22, 1200, "prawn", "river", [
    "fish-orange",
    "fish-aqua",
  ]),
  entry("clownfish", "Cá Hề", 2, "Common", 120, 15, 30, 1400, "clown", "lake", [
    "fish-orange",
    "playing-card",
  ]),
  entry("baby-turtle", "Rùa Con", 2, "Rare", 260, 18, 32, 1200, "turtle", "lake", [
    "fish-green",
    "fish-aqua",
  ]),
  entry("mackerel", "Cá Thu", 2, "Rare", 290, 35, 55, 1150, "stripe", "river", [
    "fish-aqua",
    "fish-silver",
  ]),
  entry("koi", "Cá Chép Koi", 3, "Rare", 380, 45, 75, 1150, "koi", "lake", [
    "playing-card",
    "fish-orange",
  ]),
  entry("tuna", "Cá Ngừ", 3, "Epic", 620, 70, 120, 950, "tuna", "river", [
    "fish-blue",
    "fish-silver",
  ]),
  entry("squid", "Mực Ống", 3, "Epic", 680, 40, 85, 950, "squid", "river", [
    "fish-pink",
    "fish-violet",
  ]),
  entry("stingray", "Cá Đuối", 4, "Epic", 850, 80, 150, 900, "ray", "lake", [
    "fish-violet",
    "fish-silver",
  ]),
  entry("hammerhead", "Cá Mập Đầu Búa", 4, "Epic", 950, 140, 230, 880, "hammer", "river", [
    "fish-silver",
    "fish-blue",
  ]),
  entry("swordfish", "Cá Kiếm", 4, "Legendary", 1650, 160, 260, 780, "sword", "river", [
    "fish-blue",
    "fish-silver",
  ]),
  entry("great-white", "Cá Mập Trắng", 5, "Epic", 1250, 220, 380, 850, "shark", "river", [
    "fish-silver",
    "playing-card",
  ]),
  entry("orca", "Cá Voi Sát Thủ", 5, "Legendary", 2100, 250, 420, 760, "orca", "river", [
    "piece-black",
    "playing-card",
  ]),
  entry("golden-arowana", "Cá Rồng Vàng", 5, "Legendary", 2500, 90, 140, 750, "dragon", "lake", [
    "gold",
    "fish-orange",
  ]),
  entry(
    "sea-dragon",
    "Hải Long Pha Lê",
    5,
    "Legendary",
    3200,
    110,
    180,
    720,
    "sea-dragon",
    "lake",
    ["fish-aqua", "gold"],
  ),
  entry(
    "old-boot",
    "Ủng Rách",
    1,
    "Common",
    10,
    20,
    28,
    1500,
    "boot",
    "lake",
    ["table-wood", "piece-black"],
    true,
  ),
  entry("pink-dolphin", "Cá Heo Hồng", 4, "Epic", 1100, 140, 260, 900, "dolphin", "river", ["fish-pink", "playing-card"]),
  entry("humpback-whale", "Cá Voi Lưng Gù", 5, "Legendary", 2800, 600, 1500, 740, "whale", "river", ["fish-blue", "fish-silver"]),
  entry("ocean-sunfish", "Cá Mặt Trăng", 4, "Epic", 1050, 100, 250, 900, "sunfish", "river", ["fish-silver", "fish-blue"]),
  entry("megalodon", "Cá Mập Megalodon", 5, "Legendary", 3500, 800, 1800, 720, "megalodon", "river", ["fish-blue", "playing-card"]),
  entry("axolotl", "Kỳ Nhông Axolotl", 2, "Rare", 300, 15, 35, 1200, "axolotl", "lake", ["fish-pink", "fish-violet"]),
  entry("electric-eel", "Cá Chình Điện", 3, "Epic", 750, 80, 200, 950, "eel", "lake", ["fish-green", "gold"]),
  entry(
    "empty-can",
    "Lon Rỗng",
    2,
    "Common",
    5,
    8,
    12,
    1500,
    "can",
    "river",
    ["fish-silver", "fish-orange"],
    true,
  ),
];
export const FISHING_RODS = [
  {
    id: "bamboo",
    name: "Cần Tre",
    price: 0,
    level: 1,
    largeBonus: 0,
    rodBonusMs: 0,
    token: "gold",
  },
  {
    id: "yellow-duck",
    name: "Cần Vịt Vàng",
    price: 600,
    level: 2,
    largeBonus: 12,
    rodBonusMs: 120,
    token: "gold",
  },
  {
    id: "carbon",
    name: "Cần Carbon",
    price: 1800,
    level: 3,
    largeBonus: 22,
    rodBonusMs: 220,
    token: "piece-black",
  },
  {
    id: "royal-gold",
    name: "Cần Hoàng Gia",
    price: 4500,
    level: 4,
    largeBonus: 35,
    rodBonusMs: 320,
    token: "playing-card",
  },
] as const;
export const RARITY_NAMES: Record<Rarity, string> = {
  Common: "Phổ biến",
  Rare: "Hiếm",
  Epic: "Sử thi",
  Legendary: "Huyền thoại",
};
export function reactionWindow(fish: FishSpecies, level: number) {
  return fish.biteWindowMs + (FISHING_RODS.find((r) => r.level === level)?.rodBonusMs ?? 0);
}
export function modernHook(
  now: number,
  biteAt: number,
  windowMs: number,
): "waiting" | "caught" | "missed" {
  return now < biteAt ? "waiting" : now <= biteAt + windowMs ? "caught" : "missed";
}
export function roundedSize(fish: FishSpecies, draw: number) {
  return (
    Math.round((fish.minCm + Math.max(0, Math.min(1, draw)) * (fish.maxCm - fish.minCm)) * 10) / 10
  );
}
export function nibbleTimes(biteAt: number, count: number) {
  return Array.from(
    { length: Math.max(1, Math.min(4, count)) },
    (_, i) => biteAt - (Math.max(1, Math.min(4, count)) - i) * 1050,
  );
}
