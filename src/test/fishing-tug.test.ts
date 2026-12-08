import { describe, expect, it } from "vitest";
import { needsTug, tugStart, tugStep } from "@/lib/fishing-tug";
const run = (policy: (t: number, tension: number) => boolean) => {
  let s = tugStart();
  for (let i = 0; i < 2000; i++) {
    const r = tugStep(s, policy(s.elapsed, s.tension), 0.05, 4, 3, 0.2);
    s = r.state;
    if (r.result !== "fighting") return r.result;
  }
  return "fighting";
};
describe("kéo giằng", () => {
  it("chỉ cá lớn hoặc hiếm mới phải giằng", () => {
    expect(needsTug(1, 2)).toBe(false);
    expect(needsTug(3, 1)).toBe(true);
    expect(needsTug(1, 3)).toBe(true);
  });
  it("giữ nút liên tục làm đứt cước", () => expect(run(() => true)).toBe("snapped"));
  it("thả trôi quá lâu làm cá sổng", () => expect(run(() => false)).toBe("escaped"));
  it("nhấp nhả giữ vùng xanh thì thắng", () => expect(run((_, t) => t < 0.7)).toBe("won"));
});
