import { describe, expect, it } from "vitest";
import { CHARACTER_FEEL, damping, jumpPose, turnTowards, blinkScale } from "@/lib/character-motion";

describe("character motion", () => {
  it("closes briefly then reopens, without leaving eyes shut", () => {
    expect(blinkScale(0.1)).toBeCloseTo(0.06);
    expect(blinkScale(0.3)).toBe(1);
    expect(blinkScale(4.8)).toBeCloseTo(0.06);
    expect(blinkScale(0.1, 1)).toBe(1);
  });
  it("turns across the angle seam by the shortest path", () => {
    const current = Math.PI - 0.05;
    const next = turnTowards(current, -Math.PI + 0.05, 0.016);
    expect(next).toBeGreaterThan(current);
    expect(next - current).toBeLessThan(0.1);
  });
  it("follow is equivalent across frame rates", () => {
    const a = 1 - (1 - damping(8, 1 / 60)) ** 60;
    const b = 1 - (1 - damping(8, 1 / 30)) ** 30;
    expect(a).toBeCloseTo(b, 10);
  });
  it("jump lands and cannot remain elevated after expiry", () => {
    expect(jumpPose(CHARACTER_FEEL.jumpDuration)).toEqual({ height: 0, squash: 1, tuck: 0, active: false });
    expect(jumpPose(-1).active).toBe(false);
  });
  it("jump has anticipation, a raised apex and landing compression", () => {
    expect(jumpPose(0.08).squash).toBeLessThan(1);
    expect(jumpPose(0.47 * CHARACTER_FEEL.jumpDuration).height).toBeCloseTo(0.3);
    expect(jumpPose(0.9 * CHARACTER_FEEL.jumpDuration).squash).toBeLessThan(1);
  });
});