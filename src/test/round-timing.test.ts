import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DICE_SECONDS, RESULT_SECONDS } from "@/lib/betting";
import { ROUNDS, roundState } from "@/lib/game";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(readFileSync("drizzle/migrations/0049_dice_bowls_twenty_second_betting.sql", "utf8"));
});
afterAll(async () => { await db.close(); });

describe("Nhịp Tài xỉu và Bầu cua", () => {
  it.each(["taixiu", "baucua"] as const)("đặt cửa đúng 20 giây trong %s", (game) => {
    expect(ROUNDS[game]).toEqual({ len: 40, bet: 20 });
    const start = Math.floor(Date.now() / 1000 / 40) * 40 * 1000;
    expect(roundState(game, start + 19_999).betting).toBe(true);
    expect(roundState(game, start + 20_000).betting).toBe(false);
  });

  it("xúc xắc lắc đúng 5 giây trước khi được mở", () => {
    expect(DICE_SECONDS).toBe(5);
    expect(RESULT_SECONDS).toBe(5);
  });

  it("giữ nguyên nhịp Đua ngựa", () => {
    expect(ROUNDS.horse).toEqual({ len: 90, bet: 60 });
  });

  it.each([
    ["taixiu", 40, 20],
    ["baucua", 40, 20],
    ["horse", 90, 60],
  ] as const)("máy chủ dùng cùng nhịp cho %s", async (game, len, betw) => {
    const q = await db.query<{ len: number; betw: number }>("SELECT * FROM public.g_round_cfg($1)", [game]);
    expect(q.rows[0]).toEqual({ len, betw });
  });
});
