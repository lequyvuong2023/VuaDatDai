export function progressiveTax(income: number) {
  return Math.round(Math.max(0, Math.min(income - 10_000_000, 40_000_000)) * 0.025 + Math.max(0, Math.min(income - 50_000_000, 150_000_000)) * 0.05 + Math.max(0, income - 200_000_000) * 0.09);
}
export function incrementalTax(before: number, profit: number, newcomer = false, reliefMultiplier = 1) {
  if (profit <= 0 || newcomer) return 0;
  return Math.min(profit, Math.max(0, Math.round((progressiveTax(before + profit) - progressiveTax(before)) * reliefMultiplier)));
}
export type EconomyPolicy = { wage_multiplier: number; fish_multiplier: number; rent_multiplier: number; relief_multiplier: number; note: string; paused: boolean; pause_reason: string | null; fish_goal: number; work_goal: number; fish_contract: string; work_contract: string; updated_at: string };
export type EconomySummary = { income: number; tax: number; relief: number; net_worth: number; newcomer: boolean; rate: number; vip: boolean; fish_hour: boolean; policy: EconomyPolicy };
export function fishingSale(value: number, baitCost: number, summary: EconomySummary | undefined) {
  const multiplier = (summary?.policy.fish_multiplier ?? 2) * (summary?.fish_hour ? 1.25 : 1);
  const gross = Math.round(value * multiplier);
  const tax = incrementalTax(summary?.income ?? 0, Math.max(0, gross - baitCost), summary?.newcomer ?? false, summary?.policy.relief_multiplier ?? 0.8);
  return { gross, tax, net: gross - tax };
}