import { flightSpeed, skyMaxHp, type SkyClass, type SkyState } from "./sky-rpg";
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
};
export type SkyEquipment = {
  item_key: string;
  name: string;
  slot: "weapon" | "outfit" | "material";
  class_id: string;
  rarity: string;
  attack: number;
  description: string;
};
export type SkyInventory = {
  items: SkyItem[];
  catalog: SkyEquipment[];
  stones: number;
  has_more: boolean;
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
export function forgeNext(plus: number, success: boolean) {
  return Math.max(0, Math.min(10, plus + (success ? 1 : -1)));
}
export function equipmentStats(
  p: SkyState,
  attack = p.equipment_attack ?? 0,
  plus = p.weapon_plus,
) {
  const atk = 22 + p.level * 6 + plus * 9 + attack,
    hp = skyMaxHp(p.level, p.class_id);
  // CP is a presentation score of actual attack and maximum HP, not an extra damage multiplier.
  return { attack: atk, hp, speed: flightSpeed(p.mount_plus), cp: Math.round(atk * 10 + hp * 0.2) };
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
