export type GraphicsQuality = "high" | "battery";
export const GRAPHICS_KEY = "game-graphics-quality-v1";
export function graphicsQuality(value: unknown): GraphicsQuality {
  return value === "battery" ? "battery" : "high";
}
export const GRAPHICS = {
  high: { dpr: [1, 2] as [number, number], shadows: true, shadowSize: 2048, bloom: true, particles: 64, environment: 128 },
  battery: { dpr: [1, 1] as [number, number], shadows: false, shadowSize: 512, bloom: false, particles: 16, environment: 32 },
} as const;