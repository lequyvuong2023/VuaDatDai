import { describe, expect, it } from "vitest";
import { FISH, hookStage, reelStep, targetZone, upgradeCost } from "@/lib/fishing";
import { fishingSale } from "@/lib/tax";
describe("fishing rules", () => {
  it("early hooks miss", () => expect(hookStage(999, 1000)).toBe("missed"));
  it("classic hook catches fish immediately inside the 2.4 second window", () => expect(hookStage(3400, 1000)).toBe("caught"));
  it("late hooks miss", () => expect(hookStage(3401, 1000)).toBe("missed"));
  it("only progress in the target can reach 100 percent", () => {
    const z = targetZone(0, 1, 1, 0);
    const step = reelStep({ cursor: z.center - 0.085, progress: 0.95, tension: 0 }, true, 0.1, 0, 1, 1, 0);
    expect(step.progress).toBeCloseTo(0.964);
    expect(reelStep({ cursor: 1, progress: 0.95, tension: 0 }, true, 0.1, 0, 1, 1, 0).progress).toBeLessThan(0.95);
  });
  it("large rare fish have narrower targets", () => expect(targetZone(0, 4, 1, 0).width).toBeLessThan(targetZone(0, 1, 1, 0).width));
  it("rod upgrades widen the valid zone", () => expect(targetZone(0, 4, 4, 0).width).toBeGreaterThan(targetZone(0, 4, 1, 0).width));
  it("low income fish sales exempt, with doubled merchant price", () => expect(fishingSale(18000,1000,undefined)).toEqual({gross:36000,tax:0,net:36000}));
  it("first upgrade is purchase-tax exempt", () => expect(upgradeCost(1)).toBe(250000));
  it("collection contains ten Vietnamese fish", () => expect(FISH.map(f => f.id)).toEqual(["ro_phi", "chep", "tram", "loc", "bong_tuong", "tre", "me", "tra", "lang", "chinh"]));
});