/** Immutable equipment arithmetic shared by inventory previews and attribute editing. */
export const STAT_TYPES = ["attack", "defense", "crit", "maxHp", "speed", "crit_dmg", "pen", "dodge", "lifesteal", "resist"] as const;
export type StatType = typeof STAT_TYPES[number];
export type EquipmentStat = { id: string; type: StatType; value: number; isPercentage?: boolean };
export type CharacterStats = Record<StatType, number>;
export type EquipmentWithStats = { stats?: readonly EquipmentStat[] };
/** Percent bonuses add together and multiply (base + flat), never each other. */
export function calculateTotalStats(baseStats: Partial<CharacterStats>, equippedItems: readonly EquipmentWithStats[]): CharacterStats {
  const flat = Object.fromEntries(STAT_TYPES.map(t => [t, 0])) as CharacterStats;
  const percent = { ...flat };
  for (const item of equippedItems) {
    for (const stat of item.stats ?? []) {
      if (!STAT_TYPES.includes(stat.type) || !Number.isFinite(stat.value)) continue;
      const target = stat.isPercentage ? percent : flat;
      target[stat.type] += stat.value;
    }
  }
  return Object.fromEntries(STAT_TYPES.map(type => [type, Math.max(0, ((baseStats[type] ?? 0) + flat[type]) * (1 + percent[type] / 100))])) as CharacterStats;
}
export function addAttribute(lines: readonly EquipmentStat[], line: EquipmentStat): EquipmentStat[] {
  return [...lines.map(s => ({ ...s })), { ...line }];
}
export function removeAttribute(lines: readonly EquipmentStat[], id: string): EquipmentStat[] {
  return lines.filter(s => s.id !== id).map(s => ({ ...s }));
}
export function updateAttribute(lines: readonly EquipmentStat[], id: string, patch: Partial<Omit<EquipmentStat,"id">>): EquipmentStat[] {
  return lines.map(s => s.id === id ? { ...s, ...patch } : { ...s });
}
