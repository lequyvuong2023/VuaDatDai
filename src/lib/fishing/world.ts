import type { FishCatch, FishingSession, FishingStage } from "../fishing";
export type WorldFishing = {
  stage: FishingStage;
  session: FishingSession | null;
  rod: string;
  clockOffset: number;
  blocked: boolean;
  castId: number;
};
export type WaterPoint = { x: number; z: number };
export type ShowcaseFish = Pick<FishCatch, "id" | "fish_id" | "size_cm" | "size_decimal" | "new_record">;
export type Showcase = { player_id: string; fish: ShowcaseFish };
export function nearestWater(position: WaterPoint, water: readonly WaterPoint[]) {
  let best: WaterPoint | null = null;
  let distance = Infinity;
  for (const point of water) {
    const d = Math.hypot(point.x - position.x, point.z - position.z);
    if (d < distance) { best = point; distance = d; }
  }
  return best;
}
export function cancelsFishing(stage: FishingStage) {
  return ["casting", "waiting", "bite", "reeling"].includes(stage);
}
export const SHOWCASE_CHANGED = "fishing-showcase-changed";
export const FISHING_MOVE = "fishing-world-move";