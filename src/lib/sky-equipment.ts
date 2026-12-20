import { flightSpeed, skyMaxHp, skyPlayerMaxHp, type SkyClass, type SkyState } from "./sky-rpg";
import type { EquipmentStat } from "./equipment-stats";
export { calculateTotalStats } from "./equipment-stats";
export type { EquipmentStat, StatType, CharacterStats } from "./equipment-stats";
export type SkyItem = {
  id: string;
  item_key: string;
  name: string;
  rarity: string;
  upgrade_plus: number;
  locked: boolean;
  source: string;
  acquired_at: string;
  listing_id?: string | null;
  stats: EquipmentStat[];
};
export type GearLines = Partial<Record<"crit" | "crit_dmg" | "pen" | "dodge" | "lifesteal" | "resist", number>>;
export type GearStats = GearLines & {
  attack?: number;
  defense?: number;
  maxHp?: number;
  speed_multiplier?: number;
  appearance?: import("./zodiac").ZodiacAppearance;
  sets?: { set_key: string; name: string; count: number; active: string[] }[];
};
export type GearSet = { set_key: string; name: string; level: number; bonuses: { pieces: number; label: string; pending?: boolean; partial?: boolean }[] };
export type WornSlot = "offhand" | "helmet" | "armor" | "wings" | "necklace" | "gloves" | "boots" | "ring1" | "ring2";
export type SkyEquipment = {
  item_key: string;
  name: string;
  slot: "weapon" | "outfit" | "material" | "offhand" | "helmet" | "armor" | "wings" | "necklace" | "gloves" | "boots" | "ring";
  class_id: string;
  rarity: string;
  attack: number;
  description: string;
  req_level?: number;
  set_key?: string | null;
  defense?: number;
};
export type SkyInventory = {
  items: SkyItem[];
  catalog: SkyEquipment[];
  stones: number;
  has_more: boolean;
  gear?: Partial<Record<WornSlot, SkyItem>>;
  sets?: GearSet[];
};
export type ForgeReceipt = {
  player: SkyState;
  event: string;
  success: boolean;
  from_plus: number;
  to_plus: number;
  chance: number;
  cost: number;
  stones: number;
};
export const FORGE_CHANCES = [100, 100, 100, 70, 50, 35, 25, 15, 10, 3] as const;
export function forgeChance(plus: number) {
  return FORGE_CHANCES[plus] ?? 0;
}
export function forgeStones(plus: number) {
  return plus < 3 ? 0 : plus < 6 ? 1 : plus < 9 ? 2 : 3;
}
/** Stones returned when an item is dismantled: one per current level, never the stones lost to failures. */
export function dismantleStones(plus: number) {
  return Math.max(0, Math.min(10, Math.trunc(plus) || 0));
}
export type DismantleReceipt = {
  player: SkyState;
  event: string;
  item_id: string;
  name: string;
  plus: number;
  stones: number;
  unequipped: boolean;
};
export function forgeNext(plus: number, success: boolean) {
  return Math.max(0, Math.min(10, plus + (success ? 1 : -1)));
}
export function equipmentStats(
  p: SkyState,
  attack = p.equipment_attack ?? 0,
  plus = p.weapon_plus,
) {
  const atk = (p.total_stats?.attack ?? 22 + p.level * 6 + p.weapon_plus * 9 + (p.equipment_attack ?? 0) + (p.gear_stats?.attack ?? 0)) + attack-(p.equipment_attack??0)+(plus-p.weapon_plus)*9,
    hp = skyPlayerMaxHp(p);
  // CP is a presentation score of actual attack and maximum HP, not an extra damage multiplier.
  return { attack: atk, hp, speed: p.total_stats?.speed ?? flightSpeed(p.mount_plus), cp: Math.round(atk * 10 + hp * 0.2 + (p.gear_stats?.defense ?? 0) * 6) };
}
export function canEquip(c: SkyEquipment | undefined, cls: SkyClass) {
  return !!c && c.slot !== "material" && (c.class_id === "any" || c.class_id === cls);
}
export function rarityName(r: string) {
  return r === "mythic" ? "Thần thoại" : r === "epic" ? "Sử thi" : r === "rare" ? "Hiếm" : "Thường";
}
export function starterName(c: SkyClass) {
  return c === "magician" ? "Trượng tập sự" : c === "acrobat" ? "Cung tập sự" : "Kiếm tập sự";
}

export const WORN_SLOTS: { slot: WornSlot; label: string; side: "left" | "right" }[] = [
  { slot: "helmet", label: "Mũ", side: "left" },
  { slot: "armor", label: "Giáp", side: "left" },
  { slot: "offhand", label: "Khiên / Khí phụ", side: "left" },
  { slot: "wings", label: "Cánh", side: "left" },
  { slot: "necklace", label: "Dây chuyền", side: "right" },
  { slot: "gloves", label: "Găng tay", side: "right" },
  { slot: "boots", label: "Giày", side: "right" },
  { slot: "ring1", label: "Nhẫn 1", side: "right" },
  { slot: "ring2", label: "Nhẫn 2", side: "right" },
];
export const STAT_LABELS: Record<string, { label: string; percent: boolean }> = {
  maxHp: { label: "HP tối đa", percent: false },
  speed: { label: "Tốc độ", percent: false },
  attack: { label: "Công", percent: false },
  defense: { label: "Thủ", percent: false },
  crit: { label: "Bạo kích", percent: true },
  crit_dmg: { label: "ST bạo kích", percent: true },
  pen: { label: "Xuyên giáp", percent: true },
  dodge: { label: "Né tránh", percent: true },
  lifesteal: { label: "Hút máu", percent: true },
  resist: { label: "Kháng hiệu ứng", percent: true },
};
/** Non-zero stat lines in display order, e.g. "+3% Bạo kích". */
export function statLines(stats: Record<string, unknown> | readonly EquipmentStat[] | undefined) {
  if (Array.isArray(stats)) return (stats as EquipmentStat[]).filter(s=>Number.isFinite(s.value)&&s.value!==0).map(s=>`${s.value>=0?"+":""}${s.value}${s.isPercentage || STAT_LABELS[s.type]?.percent ? "%" : ""} ${STAT_LABELS[s.type]?.label ?? s.type}`);
  const record = stats as Record<string, unknown> | undefined;
  return Object.keys(STAT_LABELS)
    .filter((k) => typeof record?.[k] === "number" && (record![k] as number) > 0)
    .map((k) => `+${record![k] as number}${STAT_LABELS[k]!.percent ? "%" : ""} ${STAT_LABELS[k]!.label}`);
}
export function isWornGear(c: SkyEquipment | undefined) {
  return !!c && !["weapon", "outfit", "material"].includes(c.slot);
}
export function meetsLevel(c: SkyEquipment | undefined, level: number) {
  return (c?.req_level ?? 1) <= level;
}
