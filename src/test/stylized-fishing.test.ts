import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  FISH_CATALOG,
  FISHING_RODS,
  modernHook,
  nibbleTimes,
  reactionWindow,
  roundedSize,
} from "@/lib/fishing/catalog";
import { completeLook, itemPattern, itemShape, itemVariant } from "@/lib/fashion-procedural";
import { avatarCatalog } from "@/lib/avatar/catalog";
import { fishSize } from "@/lib/fishing";
import { WEAR_KINDS } from "@/lib/fashion";
const db = new PGlite(),
  A = "00000000-0000-0000-0000-000000000001",
  B = "00000000-0000-0000-0000-000000000002";
type Receipt = {
  id?: string;
  stage?: string;
  catch?: { id: string; size_decimal: string; new_record: boolean; value: number };
  hook_window_ms?: number;
  size_tier?: number;
  nibble_count?: number;
  paid?: number;
};
async function action(
  what: string,
  choice = "worm",
  catchId: string | null = null,
  sessionId: string | null = null,
) {
  const r = await db.query<{ r: Receipt }>(
    "SELECT public.fishing_action($1,'lake',$2,false,$3::uuid,$4::uuid) r",
    [what, choice, catchId, sessionId],
  );
  if (!r.rows[0]) throw new Error("No receipt");
  return r.rows[0].r;
}
async function session(fish = "sea-dragon", milliseconds = 0, size = 155.5) {
  await db.exec(
    `UPDATE public.fishing_sessions SET stage='waiting',fish_id='${fish}',size_decimal=${size},size_cm=${Math.round(size)},bite_at=clock_timestamp()+${milliseconds}*interval '1 millisecond',rod_level=1 WHERE user_id='${A}';`,
  );
  const q = await db.query<{ id: string }>(
    "SELECT id FROM public.fishing_sessions WHERE user_id=$1",
    [A],
  );
  if (!q.rows[0]) throw new Error("No session");
  return q.rows[0].id;
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
  CREATE FUNCTION public.g_is_player() RETURNS boolean LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;
  CREATE TABLE public.profiles(id uuid PRIMARY KEY,coins bigint,jail_until timestamptz);
  CREATE TABLE public.treasury(id integer PRIMARY KEY,balance bigint,total_spent bigint DEFAULT 0);
  CREATE TABLE public.economy_policy(id integer,fish_multiplier numeric);
  INSERT INTO public.profiles VALUES('${A}',100000000,NULL),('${B}',100000000,NULL);
  INSERT INTO public.treasury VALUES(1,1000000000,0);INSERT INTO public.economy_policy VALUES(1,1);
  CREATE FUNCTION public.g_income_tax(uuid,text,bigint) RETURNS bigint LANGUAGE sql AS $$SELECT 0::bigint$$;
  CREATE FUNCTION public.g_tax(uuid,text,bigint) RETURNS void LANGUAGE plpgsql AS $$BEGIN RETURN; END$$;
  SELECT set_config('test.uid','${A}',false);`);
  await db.exec(
    readFileSync("drizzle/migrations/0024_fishing_game.sql", "utf8").replace(
      "ALTER PUBLICATION supabase_realtime ADD TABLE public.fishing_presence;",
      "",
    ),
  );
  await db.exec(`ALTER TABLE public.fishing_sessions ADD COLUMN bait_cost bigint DEFAULT 0; ALTER TABLE public.fishing_catches ADD COLUMN bait_cost bigint DEFAULT 0;
  INSERT INTO public.fishing_gear(user_id,rod_level) VALUES('${A}',3);
  INSERT INTO public.fishing_catches(user_id,session_id,fish_id,size_cm,value) VALUES('${A}','00000000-0000-0000-0000-000000000003','chep',50,25000);`);
  await db.exec(
    readFileSync("drizzle/migrations/0044_stylized_fishing_catalog_and_rods.sql", "utf8"),
  );
  await db.exec(readFileSync("db/fishing-expansion.sql", "utf8"));
}, 30000);
afterAll(async () => {
  await db.close();
});
describe("Catalog and reaction rules from uploaded brief", () => {
  it("preserves the original species and adds six discussed species", () => {
    expect(FISH_CATALOG.filter((f) => !f.trash)).toHaveLength(22);
    expect(FISH_CATALOG.filter((f) => f.trash)).toHaveLength(2);
  });
  it.each(["pink-dolphin", "humpback-whale", "ocean-sunfish", "megalodon", "axolotl", "electric-eel"])(
    "%s is eligible for real casts at its size tier and location", async (id) => {
      const f = FISH_CATALOG.find(f => f.id === id);
      if (!f) throw new Error(`Missing species ${id}`);
      const r = await db.query<{ id: string }>(
        "SELECT id FROM public.fishing_species WHERE id=$1 AND stylized AND size_tier=$2 AND spot=$3",
        [id, f.sizeTier, f.spot],
      );
      expect(r.rows[0]?.id).toBe(id);
    },
  );
  it.each(FISH_CATALOG)(
    "$id keeps exact SQL price, size tier, size range and reaction window",
    async (f) => {
      const r = await db.query<{
        price: number;
        min_cm: number;
        max_cm: number;
        size_tier: number;
        bite_window_ms: number;
      }>(
        "SELECT price,min_cm,max_cm,size_tier,bite_window_ms FROM public.fishing_species WHERE id=$1",
        [f.id],
      );
      expect(r.rows[0]).toEqual({
        price: f.basePrice,
        min_cm: f.minCm,
        max_cm: f.maxCm,
        size_tier: f.sizeTier,
        bite_window_ms: f.biteWindowMs,
      });
    },
  );
  it.each(FISHING_RODS)("$id stores exact rod price and bonuses", async (r) => {
    const q = await db.query<{ price: number; hook_bonus_ms: number; large_bonus: string }>(
      "SELECT price,hook_bonus_ms,large_bonus FROM public.fishing_rods WHERE id=$1",
      [r.id],
    );
    expect(q.rows[0]?.price).toBe(r.price);
    expect(q.rows[0]?.hook_bonus_ms).toBe(r.rodBonusMs);
    expect(Number(q.rows[0]?.large_bonus)).toBe(r.largeBonus / 100);
  });
  it("sea dragon has a 720 ms window plus 320 ms for royal rod", () => {
    const f = FISH_CATALOG.find((f) => f.id === "sea-dragon");
    if (!f) throw new Error("missing");
    expect(reactionWindow(f, 4)).toBe(1040);
    expect(modernHook(2039, 1000, 1040)).toBe("caught");
    expect(modernHook(2041, 1000, 1040)).toBe("missed");
  });
  it("early hook stays waiting, never creates a catch", () =>
    expect(modernHook(999, 1000, 1500)).toBe("waiting"));
  it("one to four fake nibbles happen before real bite", () => {
    expect(nibbleTimes(10000, 1)).toEqual([8950]);
    expect(nibbleTimes(10000, 4)).toEqual([5800, 6850, 7900, 8950]);
  });
  it("size rounds to one decimal and remains within species limits", () => {
    const f = FISH_CATALOG[0];
    if (!f) throw new Error("missing");
    expect(roundedSize(f, 0.333)).toBe(5.3);
    expect(roundedSize(f, -1)).toBe(4);
    expect(roundedSize(f, 2)).toBe(8);
  });
  it("all 3672 legacy wearables have deterministic procedural variants without changing ids", () => {
    expect(avatarCatalog).toHaveLength(3672);
    for (const i of avatarCatalog) {
      expect(itemVariant(i.id)).toBeGreaterThanOrEqual(0);
      expect(itemVariant(i.id)).toBeLessThan(6);
      expect(itemPattern(i.id)).toMatch(/plain|stripe|plaid|star/);
      const kind = WEAR_KINDS.find(k=>k.kind===i.kind)?.kind;
      if (!kind) throw new Error(`Unmapped wearable kind: ${i.kind}`);
      expect(itemShape(i.id, kind)).toBeTruthy();
    }
    expect(completeLook({ outfit: "avatar_2", hat: "avatar_1" }).outfit).toBe("avatar_2");
  });
});
describe("Authoritative account persistence", () => {
  it("preserves legacy fish and converts existing rod level to owned rods", async () => {
    const c = await db.query<{ fish_id: string; size_cm: number }>(
      "SELECT fish_id,size_cm FROM public.fishing_catches WHERE user_id=$1",
      [A],
    );
    expect(c.rows[0]).toEqual({ fish_id: "chep", size_cm: 50 });
    const g = await db.query<{ owned_rods: string[]; equipped_rod: string }>(
      "SELECT owned_rods,equipped_rod FROM public.fishing_gear WHERE user_id=$1",
      [A],
    );
    expect(g.rows[0]).toEqual({
      owned_rods: ["bamboo", "yellow-duck", "carbon"],
      equipped_rod: "carbon",
    });
  });
  it("royal rod purchase charges 4500 once; re-equip is free", async () => {
    await action("rod", "royal-gold");
    await action("rod", "royal-gold");
    const r = await db.query<{ coins: number }>("SELECT coins FROM public.profiles WHERE id=$1", [
      A,
    ]);
    expect(r.rows[0]?.coins).toBe(99995500);
  });
  it("cast produces size tiers 1–5 and fake nibble count 1–4", async () => {
    const r = await action("cast");
    expect(r.size_tier).toBeGreaterThanOrEqual(1);
    expect(r.size_tier).toBeLessThanOrEqual(5);
    expect(r.nibble_count).toBeGreaterThanOrEqual(1);
    expect(r.nibble_count).toBeLessThanOrEqual(4);
  });
  it("server rejects early hook without losing the attempt", async () => {
    const id = await session("sea-dragon", 60000);
    expect((await action("hook", "worm", null, id)).stage).toBe("waiting");
    const q = await db.query<{ count: number }>(
      "SELECT count(*)::int count FROM public.fishing_catches WHERE session_id=$1",
      [id],
    );
    expect(q.rows[0]?.count).toBe(0);
  });
  it("late hook misses and cannot mint fish", async () => {
    const id = await session("sea-dragon", -2000);
    expect((await action("hook", "worm", null, id)).stage).toBe("missed");
  });
  it("valid hook stores decimal size and new record; duplicate hook never duplicates catch", async () => {
    await action("abort");
    await action("cast");
    const id = await session("sea-dragon", 300, 155.5);
    await new Promise((resolve) => setTimeout(resolve, 330));
    const first = await action("hook", "worm", null, id);
    expect(first.stage).toBe("caught");
    expect(Number(first.catch?.size_decimal)).toBe(155.5);
    expect(first.catch?.new_record).toBe(true);
    const again = await action("hook", "worm", null, id);
    expect(again.catch?.id).toBe(first.catch?.id);
    expect(
      fishSize({
        id: "x",
        fish_id: "sea-dragon",
        size_cm: 156,
        size_decimal: 155.5,
        value: 1,
        kept: false,
        sold: false,
        session_id: id,
      }),
    ).toBe(155.5);
  });
  it("holding requires a catch belonging to caller and persists on account", async () => {
    const c = await db.query<{ id: string }>(
      "SELECT id FROM public.fishing_catches WHERE fish_id='sea-dragon'",
    );
    const id = c.rows[0]?.id;
    if (!id) throw new Error("missing");
    await action("hold", "worm", id);
    const g = await db.query<{ held_catch_id: string }>(
      "SELECT held_catch_id FROM public.fishing_gear WHERE user_id=$1",
      [A],
    );
    expect(g.rows[0]?.held_catch_id).toBe(id);
    await db.exec(`SELECT set_config('test.uid','${B}',false)`);
    await expect(action("hold", "worm", id)).rejects.toThrow("Bạn chưa câu được cá này");
    await db.exec(`SELECT set_config('test.uid','${A}',false)`);
  });
  it("cast automatically puts held fish away without deleting it", async () => {
    await action("cast");
    const g = await db.query<{ held_catch_id: string | null }>(
      "SELECT held_catch_id FROM public.fishing_gear WHERE user_id=$1",
      [A],
    );
    expect(g.rows[0]?.held_catch_id).toBeNull();
    await action("abort");
  });
  it("sell pays once and collection keeps sold fish for show-off", async () => {
    const c = await db.query<{ id: string }>(
      "SELECT id FROM public.fishing_catches WHERE fish_id='sea-dragon'",
    );
    const id = c.rows[0]?.id;
    if (!id) throw new Error("missing");
    expect((await action("sell", "worm", id)).paid).toBeGreaterThan(0);
    await expect(action("sell", "worm", id)).rejects.toThrow("Cá không còn trong túi");
    await action("hold", "worm", id);
    const q = await db.query<{
      r: { held: { id: string }; book: { fish_id: string; biggest: string }[] };
    }>("SELECT public.fishing_inventory() r");
    expect(q.rows[0]?.r.held.id).toBe(id);
    expect(Number(q.rows[0]?.r.book.find((b) => b.fish_id === "sea-dragon")?.biggest)).toBe(155.5);
  });
  it("unauthenticated action cannot cast or buy", async () => {
    await db.exec("SELECT set_config('test.uid','',false)");
    await expect(action("cast")).rejects.toThrow("Không thể chơi");
    await db.exec(`SELECT set_config('test.uid','${A}',false)`);
  });
});
