export type FarmItem = { id: string; name: string; kind: string; price: number; sell_price: number; duration_sec: number; sprites: number[]; ingredients: unknown };
export type FarmBed = { slot: number; item_id: string; planted_at: string; ready_at: string; watered: boolean; fertilized: boolean; pests_cleared: boolean; remaining: number };
export function farmProgress(bed: FarmBed, now: number) {
  const start = Date.parse(bed.planted_at), end = Date.parse(bed.ready_at);
  return Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
}
export function canHarvest(bed: FarmBed, item: FarmItem, now: number) {
  return now >= Date.parse(bed.ready_at) && bed.watered && (item.kind === "animal" || bed.pests_cleared);
}
export function canStealProduce(bed: FarmBed, item: FarmItem, now: number, stolenToday: number) {
  return item.kind === "crop" && canHarvest(bed, item, now) && bed.remaining > 2 && stolenToday < 2;
}
export function farmSprite(bed: FarmBed, item: FarmItem, now: number) {
  const stages = item.sprites.slice(0, -1);
  return stages[Math.min(stages.length - 1, Math.floor(farmProgress(bed, now) * stages.length))] ?? item.sprites[0] ?? 1;
}