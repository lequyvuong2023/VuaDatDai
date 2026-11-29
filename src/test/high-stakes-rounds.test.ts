import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

const db = new PGlite();
const A = "00000000-0000-0000-0000-000000000001";
const B = "00000000-0000-0000-0000-000000000002";
type Game = "taixiu" | "baucua" | "horse";
type Bet = { user_id: string; pick: string; amount: number; all_in: boolean };
type Result = { dice?: number[]; sum?: number; result?: string; faces?: string[]; winner?: string; order?: number[] };
const base: Record<Game, Result> = {
  taixiu: { dice: [6, 6, 5], sum: 17, result: "tai" },
  baucua: { dice: [1, 1, 1], faces: ["bau", "bau", "bau"] },
  horse: { order: [1, 2, 3, 4, 5], winner: "1" },
};
const bet = (amount: number, pick = "tai", user_id = A, all_in = false): Bet => ({ user_id, pick, amount, all_in });

async function result(game: Game, bets: Bet[], roll = 0.5, draw = 0.5): Promise<Result> {
  const query = await db.query<{ result: Result }>(
    "SELECT public.g_high_stakes_result($1,$2::jsonb,$3::jsonb,$4,$5) AS result",
    [game, JSON.stringify(bets), JSON.stringify(base[game]), roll, draw],
  );
  const row = query.rows[0];
  if (!row) throw new Error("Missing result");
  return row.result;
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, coins bigint NOT NULL);
    CREATE TABLE public.game_rounds(game text, round bigint, result jsonb, PRIMARY KEY(game,round));
    CREATE TABLE public.round_bets(id bigserial PRIMARY KEY,game text,round bigint,user_id uuid,pick text,amount bigint,
      all_in boolean DEFAULT false,settled boolean DEFAULT false,payout bigint DEFAULT 0,bonus bigint DEFAULT 0);
    CREATE TABLE public.treasury(id integer PRIMARY KEY,balance bigint);
    INSERT INTO public.treasury VALUES(1,0);
    CREATE FUNCTION public.g_round_cfg(_game text,OUT len integer,OUT betw integer)
      RETURNS record LANGUAGE sql IMMUTABLE AS $$SELECT 60,45$$;
    CREATE FUNCTION public.g_income_tax(_user uuid,_source text,_profit bigint) RETURNS bigint LANGUAGE sql AS $$SELECT 0::bigint$$;
    CREATE FUNCTION public.g_tax(_user uuid,_source text,_amount bigint) RETURNS bigint LANGUAGE plpgsql AS $$
      BEGIN UPDATE public.treasury SET balance=balance+_amount WHERE id=1; RETURN _amount; END$$;
  `);
  const original = readFileSync("drizzle/migrations/0036_all_in_shared_bets.sql", "utf8");
  const start = original.indexOf("CREATE OR REPLACE FUNCTION public.g_round_payout");
  if (start < 0) throw new Error("Missing payout and settlement functions");
  await db.exec(original.slice(start));
  await db.exec(readFileSync("drizzle/migrations/0040_result_before_payout.sql", "utf8"));
  // Run the exact applied SQL, not a JavaScript copy of the server's rules.
  await db.exec(readFileSync("drizzle/migrations/0043_high_stakes_shared_round_results.sql", "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });

describe("Kết quả chung cho tổng cược trên 10 tỷ", () => {
  it("đúng 10 tỷ không kích hoạt", async () => {
    expect(await result("taixiu", [bet(10_000_000_000)])).toEqual(base.taixiu);
  });
  it("cộng nhiều lần đặt trong cùng ván: 6 tỷ + 5 tỷ", async () => {
    expect((await result("taixiu", [bet(6_000_000_000), bet(5_000_000_000)])).result).not.toBe("tai");
  });
  it("không cộng tiền của những người khác nhau: mỗi người 9 tỷ", async () => {
    expect(await result("taixiu", [bet(9_000_000_000), bet(9_000_000_000, "xiu", B)])).toEqual(base.taixiu);
  });
  it("lấy tổng cược cao nhất, không lấy lượt cược lớn nhất", async () => {
    const res = await result("taixiu", [bet(15_000_000_000), bet(10_000_000_000,"xiu",B), bet(10_000_000_000,"xiu",B)],0.94,0.99);
    expect(res.result).toBe("tai");
  });
  it("khi bằng tiền, dùng thứ tự ID ổn định", async () => {
    const bets = [bet(20_000_000_000), bet(20_000_000_000,"xiu",B)];
    expect(await result("taixiu",bets)).toEqual(await result("taixiu",bets.slice().reverse()));
  });
  it("giữ riêng All-in, không dùng nó để chọn người điều khiển ván", async () => {
    expect(await result("taixiu", [bet(50_000_000_000,"xiu",B,true),bet(10_000_000_000)])).toEqual(base.taixiu);
    const payout = await db.query<{ payout: number }>("SELECT public.g_round_payout('taixiu','tai',50000000000,$1::jsonb,true) payout",[JSON.stringify(base.taixiu)]);
    expect(Number(payout.rows[0]?.payout)).toBe(0);
  });
  it.each([
    { game: "taixiu" as const, pick: "tai" },
    { game: "baucua" as const, pick: "bau" },
    { game: "horse" as const, pick: "1" },
  ])("95 trong 100 miền xác suất cho kết quả thua trong $game", async ({ game, pick }) => {
    const sample = await db.query<{ losses: number }>(`
      SELECT count(*)::integer AS losses FROM generate_series(0,99) n
      WHERE public.g_round_payout($1,$2,11000000000,
        public.g_high_stakes_result($1,$3::jsonb,$4::jsonb,(n+0.5)/100.0,0.5),false)<11000000000
    `,[game,pick,JSON.stringify([bet(11_000_000_000,pick)]),JSON.stringify(base[game])]);
    expect(sample.rows[0]?.losses).toBe(95);
  });
  it("đặt nhiều cửa được xét theo tổng lỗ của cả ván", async () => {
    const res = await result("taixiu",[bet(15_000_000_000),bet(6_000_000_000,"xiu")]);
    const gross = await db.query<{ amount: number }>("SELECT public.g_round_payout('taixiu','tai',15000000000,$1::jsonb,false)+public.g_round_payout('taixiu','xiu',6000000000,$1::jsonb,false) amount",[JSON.stringify(res)]);
    expect(Number(gross.rows[0]?.amount)).toBeLessThan(21_000_000_000);
  });
  it("kết quả hợp lệ: xúc xắc khớp mặt và ngựa đủ 5 con", async () => {
    const dice = await result("baucua",[bet(11_000_000_000,"bau")]);
    const faces = ["bau","cua","tom","ca","ga","nai"];
    expect(dice.faces).toEqual(dice.dice?.map(n=>faces[n-1]));
    const horse = await result("horse",[bet(11_000_000_000,"1")]);
    expect(horse.order?.slice().sort()).toEqual([1,2,3,4,5]);
    expect(horse.winner).toBe(String(horse.order?.[0]));
  });
  it("không cho người chơi hay khách gọi hàm chọn kết quả", async () => {
    const q = await db.query<{ allowed: boolean }>("SELECT has_function_privilege('authenticated','public.g_high_stakes_result(text,jsonb,jsonb,double precision,double precision)','EXECUTE') OR has_function_privilege('anon','public.g_high_stakes_result(text,jsonb,jsonb,double precision,double precision)','EXECUTE') AS allowed");
    expect(q.rows[0]?.allowed).toBe(false);
  });
  it("chốt một kết quả và trả thưởng đúng một lần khi gọi lại", async () => {
    await db.exec(`INSERT INTO public.profiles VALUES('${A}',0),('${B}',0);
      INSERT INTO public.round_bets(game,round,user_id,pick,amount)
      VALUES('taixiu',1,'${A}','tai',11000000000),('taixiu',1,'${B}','xiu',1000000);`);
    const first = await db.query<{ result: Result }>("SELECT public.round_settle('taixiu',1) result");
    const balances = await db.query("SELECT coins FROM public.profiles ORDER BY id");
    const second = await db.query<{ result: Result }>("SELECT public.round_settle('taixiu',1) result");
    expect(second.rows[0]?.result).toEqual(first.rows[0]?.result);
    expect((await db.query("SELECT coins FROM public.profiles ORDER BY id")).rows).toEqual(balances.rows);
    expect((await db.query<{ settled: number }>("SELECT count(*)::integer settled FROM public.round_bets WHERE settled")).rows[0]?.settled).toBe(2);
  });
});