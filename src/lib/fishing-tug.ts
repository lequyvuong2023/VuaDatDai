export type TugState = { tension: number; stamina: number; slack: number; elapsed: number };
export type TugResult = "fighting" | "won" | "snapped" | "escaped";
export const needsTug = (rarity: number, sizeTier: number) => rarity >= 3 || sizeTier >= 3;
export const tugStart = (): TugState => ({ tension: 0.35, stamina: 1, slack: 0, elapsed: 0 });
/** Fish thrashes periodically; stronger fish thrash longer. */
export const tugRage = (elapsed: number, rarity: number, seed: number) =>
  Math.sin(elapsed * (1.6 + rarity * 0.15) + seed * 6) > 0.75 - rarity * 0.08;
export function tugStep(s: TugState, holding: boolean, dt: number, rarity: number, rod: number, seed: number) {
  const d = Math.min(0.1, Math.max(0, dt));
  const rage = tugRage(s.elapsed, rarity, seed);
  const pull = (0.32 + rod * 0.04) / (1 + rarity * 0.18);
  const tension = Math.max(0, Math.min(1, s.tension + (holding ? (rage ? 1.1 : 0.42) : rage ? -0.25 : -0.6) * d));
  const stamina = Math.max(0, Math.min(1, s.stamina + (holding ? -(rage ? pull * 0.3 : pull) : 0.04) * d));
  const slack = tension < 0.1 ? s.slack + d : 0;
  const next = { tension, stamina, slack, elapsed: s.elapsed + d };
  const result: TugResult = stamina <= 0 ? "won" : tension >= 1 ? "snapped" : slack >= 2.5 ? "escaped" : "fighting";
  return { state: next, rage, result };
}
