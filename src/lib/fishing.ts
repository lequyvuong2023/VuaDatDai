export type Spot = "lake" | "river";
export type FishingStage =
  "idle" | "casting" | "waiting" | "bite" | "reeling" | "caught" | "missed";
export type FishCatch = {
  id: string;
  fish_id: string;
  size_cm: number;
  size_decimal?: number | null;
  new_record?: boolean;
  value: number;
  kept: boolean;
  sold: boolean;
  session_id: string;
  bait_cost?: number;
};
export type FishingSession = {
  id: string;
  stage: FishingStage;
  bite_at: string;
  hook_at: string | null;
  cursor: number;
  progress: number;
  tension: number;
  seed: number;
  rarity: number;
  rod_level: number;
  size_tier?: number;
  nibble_count?: number;
  hook_window_ms?: number;
  server_now: string;
  catch: FishCatch | null;
};
export type FishingInventory = {
  gear: {
    rod_level: number;
    worms: number;
    shrimp: number;
    equipped_rod?: string;
    owned_rods?: string[];
    held_catch_id?: string | null;
  };
  held?: FishCatch | null;
  bag: FishCatch[];
  book: { fish_id: string; count: number; biggest: number; catch_id?: string }[];
};
export const fishSize = (fish: FishCatch) => Number(fish.size_decimal ?? fish.size_cm);
export const FISH = [
  { id: "ro_phi", name: "Cá rô phi", rarity: 1, spot: "lake", shape: "round" },
  { id: "chep", name: "Cá chép", rarity: 1, spot: "lake", shape: "round" },
  { id: "tram", name: "Cá trắm", rarity: 2, spot: "lake", shape: "long" },
  { id: "loc", name: "Cá lóc", rarity: 2, spot: "lake", shape: "long" },
  { id: "bong_tuong", name: "Cá bống tượng", rarity: 3, spot: "lake", shape: "round" },
  { id: "tre", name: "Cá trê", rarity: 1, spot: "river", shape: "long" },
  { id: "me", name: "Cá mè", rarity: 1, spot: "river", shape: "round" },
  { id: "tra", name: "Cá tra", rarity: 2, spot: "river", shape: "long" },
  { id: "lang", name: "Cá lăng", rarity: 3, spot: "river", shape: "long" },
  { id: "chinh", name: "Cá chình", rarity: 4, spot: "river", shape: "eel" },
] as const;
export const RARITY = ["", "Phổ biến", "Không thường gặp", "Hiếm", "Đặc biệt"];
export const HOOK_WINDOW_MS = 2400;
export function hookStage(now: number, biteAt: number): "caught" | "missed" {
  return now >= biteAt && now <= biteAt + HOOK_WINDOW_MS ? "caught" : "missed";
}
export function targetZone(elapsed: number, rarity: number, rod: number, seed: number) {
  return {
    center: 0.5 + Math.sin(elapsed * (0.75 + rarity * 0.12) + seed) * 0.26,
    width: 0.34 - rarity * 0.025 + (rod - 1) * 0.025,
  };
}
export function reelStep(
  state: { cursor: number; progress: number; tension: number },
  holding: boolean,
  delta: number,
  elapsed: number,
  rarity: number,
  rod: number,
  seed: number,
) {
  const dt = Math.min(0.6, Math.max(0, delta));
  const cursor = Math.max(0, Math.min(1, state.cursor + (holding ? 0.85 : -0.55) * dt));
  const zone = targetZone(elapsed, rarity, rod, seed);
  const inside = Math.abs(cursor - zone.center) <= zone.width / 2;
  return {
    cursor,
    progress: Math.max(0, state.progress + (inside ? 0.14 : -0.045) * dt),
    tension: Math.max(0, Math.min(1, state.tension + (holding && !inside ? 0.25 : -0.32) * dt)),
  };
}
export const upgradeCost = (level: number) => Math.round(250000 * level * level);
