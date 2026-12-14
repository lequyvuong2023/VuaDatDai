import { describe, expect, it } from "vitest";
import { CAMERA_OCCLUSION, unoccludedCameraDistance } from "@/lib/camera-occlusion";

const target = { x: 0, y: 0.3, z: 0 };
const camera = { x: 0, y: 2, z: 5 };
const box = (minZ: number, maxZ: number) => ({
  min: { x: -1, y: 0, z: minZ },
  max: { x: 1, y: 3, z: maxZ },
});

describe("third-person camera occlusion", () => {
  it("keeps the full camera distance when no building blocks the view", () => {
    const distance = Math.hypot(5, 1.7);
    expect(unoccludedCameraDistance(target, camera, [])).toBe(distance);
    expect(unoccludedCameraDistance(target, camera, [box(6, 8)])).toBe(distance);
  });

  it("moves in front of an opaque house instead of making it transparent", () => {
    const distance = Math.hypot(5, 1.7);
    const entry = distance * 2 / 5;
    const result = unoccludedCameraDistance(target, camera, [box(2, 3)]);
    expect(result).toBeCloseTo(entry - CAMERA_OCCLUSION.padding, 10);
    expect(result).toBeLessThan(distance);
  });

  it("uses the obstruction nearest the character when houses overlap the ray", () => {
    const result = unoccludedCameraDistance(target, camera, [box(3, 4), box(1, 2)]);
    expect(result).toBeCloseTo(Math.hypot(5, 1.7) / 5 - CAMERA_OCCLUSION.padding, 10);
  });

  it("retains real occlusion when there is not enough room in front of a wall", () => {
    const distance = Math.hypot(5, 1.7);
    expect(unoccludedCameraDistance(target, camera, [box(0.1, 2)])).toBe(distance);
  });

  it("does not teleport the camera when the character is inside a footprint", () => {
    const distance = Math.hypot(5, 1.7);
    expect(unoccludedCameraDistance(target, camera, [box(-1, 2)])).toBe(distance);
  });

  it("ignores buildings beside the line of sight", () => {
    const beside = { min: { x: 2, y: 0, z: 1 }, max: { x: 3, y: 3, z: 4 } };
    expect(unoccludedCameraDistance(target, camera, [beside])).toBe(Math.hypot(5, 1.7));
  });
});
