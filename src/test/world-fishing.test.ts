import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { nearestWater, cancelsFishing } from "@/lib/fishing/world";
import type { FishingStage } from "@/lib/fishing";

describe("Open-world fishing movement", () => {
  it.each<FishingStage>(["casting", "waiting", "bite", "reeling"])("moving cancels %s", stage => expect(cancelsFishing(stage)).toBe(true));
  it.each<FishingStage>(["idle", "caught", "missed"])("moving does not discard a catch in %s", stage => expect(cancelsFishing(stage)).toBe(false));
  it("faces the nearest water, not the first water point", () => {
    expect(nearestWater({x:2,z:3},[{x:8,z:9},{x:3,z:4},{x:-4,z:-4}])).toEqual({x:3,z:4});
  });
  it("leaves facing alone when no water is present", () => expect(nearestWater({x:0,z:0},[])).toBeNull());
});

const db=new PGlite();
const A="00000000-0000-0000-0000-000000000001", B="00000000-0000-0000-0000-000000000002", C="00000000-0000-0000-0000-000000000003";
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY,province integer,social_zone text,approved boolean,banned boolean);
    CREATE TABLE public.fishing_gear(user_id uuid,held_catch_id uuid);
    CREATE TABLE public.fishing_catches(id uuid PRIMARY KEY,user_id uuid,fish_id text,size_cm integer,size_decimal numeric,new_record boolean,sold boolean);
    INSERT INTO public.profiles VALUES('${A}',1,'city',true,false),('${B}',1,'city',true,false),('${C}',2,'city',true,false);
    INSERT INTO public.fishing_catches VALUES('${A}','${A}','koi',50,50.5,true,false),('${B}','${B}','tuna',100,100.7,false,false),('${C}','${C}','orca',300,300.2,true,false);
    INSERT INTO public.fishing_gear VALUES('${A}','${A}'),('${B}','${B}'),('${C}','${C}');
    SELECT set_config('test.uid','${A}',false);`);
  await db.exec(readFileSync("drizzle/migrations/0045_world_fishing_showcases.sql","utf8"));
},30000);
afterAll(async () => { await db.close(); });
async function visible() {
  const {rows}=await db.query<{result:{player_id:string;fish:{size_decimal:number}}[]}>("SELECT public.fishing_showcases() result");
  return rows[0]?.result ?? [];
}
describe("Authoritative shared fish", () => {
  it("shows real held catches only to players in the same province", async () => {
    const rows=await visible(); expect(rows.map(r=>r.player_id)).toEqual([A,B]); expect(rows[1]?.fish.size_decimal).toBe(100.7);
  });
  it("hides a fish as soon as it is put away", async () => {
    await db.exec(`UPDATE public.fishing_gear SET held_catch_id=NULL WHERE user_id='${B}'`);
    expect((await visible()).map(r=>r.player_id)).toEqual([A]);
    await db.exec(`UPDATE public.fishing_gear SET held_catch_id='${B}' WHERE user_id='${B}'`);
  });
  it("never displays another player's catch as the caller's fish", async () => {
    await db.exec(`UPDATE public.fishing_gear SET held_catch_id='${B}' WHERE user_id='${A}'`);
    expect((await visible()).map(r=>r.player_id)).toEqual([B]);
    await db.exec(`UPDATE public.fishing_gear SET held_catch_id='${A}' WHERE user_id='${A}'`);
  });
  it("does not show sold catches", async () => {
    await db.exec(`UPDATE public.fishing_catches SET sold=true WHERE id='${B}'`);
    expect((await visible()).map(r=>r.player_id)).toEqual([A]);
    await db.exec(`UPDATE public.fishing_catches SET sold=false WHERE id='${B}'`);
  });
  it("separates zones even within the same province", async () => {
    await db.exec(`UPDATE public.profiles SET social_zone='park' WHERE id='${B}'`);
    expect((await visible()).map(r=>r.player_id)).toEqual([A]);
    await db.exec(`UPDATE public.profiles SET social_zone='city' WHERE id='${B}'`);
  });
  it("denies unsigned-in and banned viewers", async () => {
    await db.exec(`SELECT set_config('test.uid','',false)`); expect(await visible()).toEqual([]);
    await db.exec(`SELECT set_config('test.uid','${A}',false); UPDATE public.profiles SET banned=true WHERE id='${A}'`); expect(await visible()).toEqual([]);
    const {rows}=await db.query<{allowed:boolean}>("SELECT has_function_privilege('anon','public.fishing_showcases()','EXECUTE') allowed"); expect(rows[0]?.allowed).toBe(false);
  });
});