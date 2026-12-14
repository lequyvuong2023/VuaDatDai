import { describe, expect, it } from "vitest";
import { buildFarmVillage, villageSlot } from "@/components/game/farm-village";
describe("Vietnamese farm scenery", () => {
  it("keeps all twelve original slots distinct, with nine crop beds and three animal pens", () => {
    const points = Array.from({length:12}, (_,slot)=>villageSlot(slot));
    expect(new Set(points.map(p=>p.join(','))).size).toBe(12);
    expect(points.slice(0,9).every(p=>p[0]<2)).toBe(true);
    expect(points.slice(9).every(p=>p[0]===3.15)).toBe(true);
  });
  it("batches finite scenery into at most twelve palette meshes", () => {
    const scene=buildFarmVillage();
    expect(scene.length).toBeGreaterThan(5);expect(scene.length).toBeLessThanOrEqual(12);
    let triangles=0;
    for(const part of scene){const p=part.geometry.getAttribute('position');expect(Array.from(p.array).every(Number.isFinite)).toBe(true);triangles+=p.count/3;part.geometry.dispose();}
    expect(triangles).toBeGreaterThan(1000);expect(triangles).toBeLessThan(50000);
  });
});
