import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

const db = new PGlite();
const A = "00000000-0000-0000-0000-000000000001";
const B = "00000000-0000-0000-0000-000000000002";
type Res = { result?: string; faces?: string[]; winner?: string; dice?: number[] };
const base = { taixiu: { dice: [6, 6, 5], sum: 17, result: "tai" }, baucua: { dice: [1, 1, 1], faces: ["bau", "bau", "bau"] }, horse: { order: [1, 2, 3, 4, 5], winner: "1" } };
type Game = keyof typeof base;

async function pick(game: Game, bets: unknown[], rAllIn: number, rStake = 0.5, draw = 0.5): Promise<Res> {
  const q = await db.query<{ r: Res }>("SELECT public.g_controlled_result($1,$2::jsonb,$3::jsonb,$4,$5,$6) r", [game, JSON.stringify(bets), JSON.stringify(base[game]), rAllIn, rStake, draw]);
  return q.rows[0]!.r;
}
const payout = async (game: Game, p: string, res: unknown) => Number((await db.query<{ p: number }>("SELECT public.g_round_payout($1,$2,1000,$3::jsonb,true) p", [game, p, JSON.stringify(res)])).rows[0]!.p);

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, coins bigint NOT NULL);
    CREATE TABLE public.game_rounds(game text, round bigint, result jsonb, PRIMARY KEY(game,round));
    CREATE TABLE public.round_bets(id bigserial PRIMARY KEY,game text,round bigint,user_id uuid,pick text,amount bigint,
      all_in boolean DEFAULT false,settled boolean DEFAULT false,payout bigint DEFAULT 0,bonus bigint DEFAULT 0);
    CREATE FUNCTION public.g_round_cfg(_game text,OUT len integer,OUT betw integer) RETURNS record LANGUAGE sql IMMUTABLE AS $$SELECT 60,45$$;
    CREATE FUNCTION public.g_income_tax(_user uuid,_source text,_profit bigint) RETURNS bigint LANGUAGE sql AS $$SELECT 0::bigint$$;
    CREATE FUNCTION public.g_tax(_user uuid,_source text,_amount bigint) RETURNS bigint LANGUAGE sql AS $$SELECT _amount$$;
  `);
  await db.exec(readFileSync("drizzle/migrations/0048_all_in_result_matches_dice.sql", "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("All-in: xúc xắc luôn khớp tiền thưởng", () => {
  it("ra đúng cửa All-in thì được trả thưởng", async () => {
    expect(await payout("taixiu", "tai", base.taixiu)).toBe(2000);
  });
  it.each([["taixiu", "tai"], ["baucua", "bau"], ["horse", "1"]] as const)("99%% ván: kết quả %s ra cửa làm All-in thua", async (game, p) => {
    for (const draw of [0, 0.3, 0.7, 0.999]) {
      const res = await pick(game, [{ user_id: A, pick: p, amount: 1000, all_in: true }], 0.5, 0.5, draw);
      expect(await payout(game, p, res)).toBe(0);
    }
  });
  it("1% còn lại giữ kết quả ngẫu nhiên gốc", async () => {
    expect(await pick("taixiu", [{ user_id: A, pick: "tai", amount: 1000, all_in: true }], 0.995)).toEqual(base.taixiu);
  });
  it("không có All-in hay cược lớn thì không can thiệp", async () => {
    expect(await pick("taixiu", [{ user_id: A, pick: "tai", amount: 1000, all_in: false }], 0)).toEqual(base.taixiu);
  });
  it("All-in hai cửa Tài và Xỉu chỉ cùng thua khi ra bộ ba", async () => {
    const res = await pick("taixiu", [{ user_id: A, pick: "tai", amount: 1, all_in: true }, { user_id: B, pick: "xiu", amount: 1, all_in: true }], 0);
    expect(res.result).toBe("bo3");
  });
});
