import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
let db: PGlite;
const a="00000000-0000-0000-0000-000000000001", b="00000000-0000-0000-0000-000000000002";
beforeAll(async () => {
 db=new PGlite();
 await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
 CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 CREATE SCHEMA cron; CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE sql AS $$ SELECT 1::bigint $$;
 CREATE TABLE profiles(id uuid PRIMARY KEY, username text,coins bigint DEFAULT 0,savings numeric DEFAULT 0,approved bool DEFAULT true,banned bool DEFAULT false,title text,quests_done integer DEFAULT 0,created_at timestamptz DEFAULT now());
 CREATE TABLE plots(id integer PRIMARY KEY,owner_id uuid); CREATE TABLE companies(owner_id uuid,cash bigint);
 CREATE TABLE earned_titles(user_id uuid REFERENCES profiles(id),title_key text,earned_at timestamptz DEFAULT now(),PRIMARY KEY(user_id,title_key));
 CREATE TABLE weekly_title_scores(week_start date,category text,user_id uuid,score bigint,reached_at timestamptz DEFAULT now());
 CREATE TABLE weekly_title_results(week_start date,category text,user_id uuid,score bigint,PRIMARY KEY(week_start,category));
 CREATE TABLE farm_beds(user_id uuid,item_id text,ready_at timestamptz,watered bool,pests_cleared bool,remaining integer,planted_at timestamptz);
 CREATE TABLE farm_catalog(id text PRIMARY KEY,kind text); CREATE TABLE farm_inventory(user_id uuid,item_id text,quantity integer,PRIMARY KEY(user_id,item_id));
 CREATE TABLE fishing_species(id text PRIMARY KEY,rarity integer); CREATE TABLE fishing_catches(id text PRIMARY KEY,user_id uuid,fish_id text,caught_at timestamptz DEFAULT now());
 CREATE TABLE board_tables(id text PRIMARY KEY,game text,status text,winner uuid);
 CREATE FUNCTION g_title_week() RETURNS date LANGUAGE sql AS $$ SELECT current_date $$;
 CREATE FUNCTION g_title_category(text) RETURNS text LANGUAGE sql AS $$ SELECT 'fishing'::text $$;
 CREATE FUNCTION g_plot_value_id(integer) RETURNS bigint LANGUAGE sql AS $$ SELECT 1000000::bigint $$;
 CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
 INSERT INTO profiles(id,username,coins) VALUES('${a}','Một',1000),('${b}','Hai',500);
 INSERT INTO farm_catalog VALUES('corn','crop'),('cake','recipe'); INSERT INTO fishing_species VALUES('carp',2);
 `);
 await db.exec(readFileSync("db/live-titles.sql","utf8"));
 await db.exec(readFileSync("db/live-titles-fix.sql","utf8"));
 await db.exec(readFileSync("db/live-title-milestones.sql","utf8"));
 await db.exec(readFileSync("db/live-farm-harvest-points.sql","utf8"));
 await db.exec(`CREATE FUNCTION equip_title(_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'login'; END IF; IF _key IS NOT NULL AND NOT(_key=ANY(public.g_sync_titles(auth.uid()))) THEN RAISE EXCEPTION 'not earned'; END IF; UPDATE profiles SET title=_key WHERE id=auth.uid(); END $$;`);
},30000);
afterAll(async()=>{await db.close();});
async function score(user:string, category:string) { const r=await db.query<{score:number}>(`select score::int from live_title_totals where user_id=$1 and category=$2`,[user,category]);return r.rows[0]?.score ?? 0; }
async function refresh() { await db.exec("update live_title_state set next_at='-infinity' where id=1; select g_live_title_refresh();"); }
describe.sequential("quyền danh hiệu từ hoạt động thật",()=>{
 it("thu hoạch tính điểm, công thức và hái trộm không tính",async()=>{
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false); insert into farm_inventory values('${a}','corn',20); insert into farm_inventory values('${a}','cake',4); insert into farm_inventory values('${b}','corn',1); insert into farm_beds values('${a}','corn',now()-interval '1 minute',true,true,20,now()); delete from farm_beds where user_id='${a}';`);
  expect(await score(a,'farm')).toBe(20);expect(await score(b,'farm')).toBe(0);
  const earned=await db.query<{title_key:string}>("select title_key from earned_titles where user_id=$1",[a]);expect(earned.rows.map(r=>r.title_key)).toContain("farm_20");
 });
 it("chỉ trận thắng phòng bida được tính một lần",async()=>{
  await db.exec(`insert into board_tables values('pool','pool','playing',null); update board_tables set status='waiting',winner='${a}' where id='pool'; update board_tables set status='waiting' where id='pool';`);
  expect(await score(a,'pool')).toBe(1);
 });
 it("cá sổng bị trừ khỏi điểm cá",async()=>{
  await db.exec(`insert into fishing_catches values('fish','${a}','carp',now());`);expect(await score(a,'fishing')).toBe(2);
  await db.exec("delete from fishing_catches where id='fish'");expect(await score(a,'fishing')).toBe(0);
 });
 it("bảng chốt giữ nguyên trong 5 phút và chỉ chuyển khi đến lần tiếp",async()=>{
  await refresh();
  await db.exec(`select equip_title('live_farm_1'); select set_config('request.jwt.claim.sub','${b}',false); update farm_inventory set quantity=31 where user_id='${b}' and item_id='corn'; insert into farm_beds values('${b}','corn',now()-interval '1 minute',true,true,31,now()); delete from farm_beds where user_id='${b}'; select g_live_title_refresh();`);
  let rows=await db.query<{user_id:string}>("select user_id from live_title_rankings where category='farm' and rank=1");expect(rows.rows[0]?.user_id).toBe(a);
  await refresh();rows=await db.query("select user_id from live_title_rankings where category='farm' and rank=1");expect(rows.rows[0]?.user_id).toBe(b);
  const p=await db.query<{title:string|null}>("select title from profiles where id=$1",[a]);expect(p.rows[0]?.title).toBeNull();
 });
 it("không đeo danh hiệu chưa đạt, được đổi/tháo danh hiệu thành tựu đã sở hữu",async()=>{
  await db.exec(`select set_config('request.jwt.claim.sub','${a}',false);`);
  await expect(db.exec("select equip_title('live_farm_1')")).rejects.toThrow('not earned');
  await db.exec("select equip_title('farm_20'); select equip_title(null); select equip_title('pool_1');");
  const p=await db.query<{title:string}>("select title from profiles where id=$1",[a]);expect(p.rows[0]?.title).toBe('pool_1');
 });
 it("thành tựu giữ vĩnh viễn và lịch tuần không thu hồi nhầm",async()=>{
  await db.exec(`update live_title_totals set score=0 where user_id='${a}' and category='farm'; select g_weekly_title_refresh();`);
  const r=await db.query<{keys:string[]}>("select g_sync_titles($1) as keys",[a]);expect(r.rows[0]?.keys).toContain('farm_20');
  const p=await db.query<{title:string}>("select title from profiles where id=$1",[a]);expect(p.rows[0]?.title).toBe('pool_1');
 });
 it("người thường không được tự tăng điểm hay đổi bảng xếp hạng",async()=>{
  await db.exec("set role authenticated");
  await expect(db.exec(`update live_title_totals set score=9999 where user_id='${a}'`)).rejects.toThrow('permission denied');
  await expect(db.exec("select g_live_title_refresh()")).rejects.toThrow('permission denied');
  await db.exec("reset role");
 });
});
