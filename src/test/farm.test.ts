import { describe, expect, it } from "vitest";
import { canHarvest, canStealProduce, farmProgress, type FarmBed, type FarmItem } from "@/lib/farm";
const bed: FarmBed = { slot: 0, item_id: "corn", planted_at: "2026-11-29T00:00:00Z", ready_at: "2026-11-29T00:05:00Z", watered: true, fertilized: false, pests_cleared: true, remaining: 4 };
const item: FarmItem = { id: "corn", name: "Bắp ngô", kind: "crop", price: 20000, sell_price: 10000, duration_sec: 300, sprites: [1,3,4,5,6,8], ingredients: {} };
const ready = Date.parse(bed.ready_at);
describe("nông trại thời gian thực", () => {
  it("vụ bắp đạt 100% sau đúng 5 phút", () => { expect(farmProgress(bed, ready-1)).toBeLessThan(1); expect(farmProgress(bed, ready)).toBe(1); });
  it("không thu hoạch trước giờ hoặc chưa chăm", () => { expect(canHarvest(bed,item,ready-1)).toBe(false); expect(canHarvest({...bed,watered:false},item,ready)).toBe(false); expect(canHarvest(bed,item,ready)).toBe(true); });
  it("khách chỉ hái tối đa hai nông sản và giữ hai cho chủ", () => { expect(canStealProduce(bed,item,ready,1)).toBe(true); expect(canStealProduce(bed,item,ready,2)).toBe(false); expect(canStealProduce({...bed,remaining:2},item,ready,0)).toBe(false); });
});