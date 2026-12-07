import { describe, expect, it } from "vitest";
import { GRAPHICS, graphicsQuality } from "@/lib/graphics";
describe("shared graphics presets", () => {
  it("opens high quality by default and rejects unknown saved presets", () => {
    expect(graphicsQuality(null)).toBe("high"); expect(graphicsQuality("ultra")).toBe("high");
  });
  it("caps high resolution at 2 and uses 2048 soft shadow maps", () => {
    expect(GRAPHICS.high.dpr).toEqual([1,2]); expect(GRAPHICS.high.shadowSize).toBe(2048); expect(GRAPHICS.high.bloom).toBe(true);
  });
  it("battery mode disables shadows and bloom and caps resolution at 1", () => {
    expect(graphicsQuality("battery")).toBe("battery");expect(GRAPHICS.battery.dpr).toEqual([1,1]);expect(GRAPHICS.battery.shadows).toBe(false);expect(GRAPHICS.battery.bloom).toBe(false);
  });
});