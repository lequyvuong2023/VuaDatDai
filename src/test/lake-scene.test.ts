import { describe, expect, it } from "vitest";
import { buildLakeScenery } from "@/components/game/lake-scene";

describe("Batched camping lake scenery", () => {
  it("builds finite low-poly scenery under the geometry budget", () => {
    const parts = buildLakeScenery();
    let triangles = 0;
    for (const { geometry } of parts) {
      expect(geometry).not.toBeNull();
      if (!geometry) continue;
      const positions = geometry.getAttribute("position");
      expect(positions.count).toBeGreaterThan(0);
      for (let i = 0; i < positions.count; i++) {
        expect(Number.isFinite(positions.getX(i))).toBe(true);
        expect(Number.isFinite(positions.getY(i))).toBe(true);
        expect(Number.isFinite(positions.getZ(i))).toBe(true);
      }
      triangles += positions.count / 3;
      geometry.dispose();
    }
    expect(parts.length).toBeLessThanOrEqual(14);
    expect(triangles).toBeLessThan(50000);
    expect(triangles).toBeGreaterThan(1000);
  });
});
