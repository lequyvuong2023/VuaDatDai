import { describe, expect, it } from "vitest";
import { splitAllInPool } from "@/lib/all-in";

describe("chia tiền All-in", () => {
  it("chia đúng 1/3 cho người thắng theo tỷ lệ vốn cược", () => {
    expect(splitAllInPool(90_000_000, [20_000_000, 10_000_000])).toEqual({
      bonuses: [20_000_000, 10_000_000],
      treasury: 60_000_000,
    });
  });

  it("không chia tiền khi không có cửa thắng", () => {
    expect(splitAllInPool(90_000_000, [])).toEqual({ bonuses: [], treasury: 90_000_000 });
  });

  it("giữ phần lẻ do làm tròn xuống cho kho bạc", () => {
    expect(splitAllInPool(100_000_000, [1, 1, 1])).toEqual({
      bonuses: [11_111_111, 11_111_111, 11_111_111],
      treasury: 66_666_667,
    });
  });
});
