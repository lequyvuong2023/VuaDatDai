import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
const one='00000000-0000-4000-8000-0000000000a1';let db:PGlite;
const user=(id:string)=>db.exec(`select set_config('request.jwt.claim.sub','${id}',false)`);
const q=async<T=any>(s:string)=>(await db.query<T>(s)).rows;
async function denied(run:()=>Promise<unknown>,msg:RegExp){await db.exec('SAVEPOINT x');try{await run();throw new Error('expected failure');}catch(e){expect(String(e)).toMatch(msg);}finally{await db.exec('ROLLBACK TO SAVEPOINT x');}}
const give=async(key:string,rarity='rare',stats='{}')=>(await q<{id:string}>(`insert into sky_items(owner_id,item_key,name,rarity,source,stats) select '${one}',item_key,name,'${rarity}','test','${stats}' from sky_equipment_catalog where item_key='${key}' returning id`))[0]!.id;
const gear=(a:string,item:string|null,slot:string|null=null)=>q<{r:any}>(`select sky_gear_action('${a}',${item?`'${item}'`:'null'},${slot?`'${slot}'`:'null'}) r`);
beforeAll(async()=>{db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE TYPE app_role AS ENUM ('admin','user');CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$SELECT coalesce(current_setting('test.admin',true),'false')::boolean$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles(id,username) VALUES('${one}','Một');`);for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view','sky-gear-combat','sky-gear-controls','sky-gear-market','sky-gear-finalize','sky-gear-safety','sky-attribute-arrays','sky-stat-receipts','sky-gear-damage-fix'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));await user(one);await db.exec('BEGIN');await q(`select sky_action('load',null,1,9,25,6,false)`);},60000);
describe('ten-slot gear',()=>{
  it('rolls line counts by rarity',async()=>{
    const r=(await q<{c:number,r:number,e:number,m:number}>(`select (select count(*) from jsonb_object_keys(sky_roll_stats('common',10)))::int c,(select count(*) from jsonb_object_keys(sky_roll_stats('rare',10)))::int r,(select count(*) from jsonb_object_keys(sky_roll_stats('epic',10)))::int e,(select count(*) from jsonb_object_keys(sky_roll_stats('mythic',10)))::int m`))[0]!;
    expect(r.c).toBe(0);expect(r.r).toBeGreaterThanOrEqual(1);expect(r.r).toBeLessThanOrEqual(2);expect(r.e).toBe(3);expect(r.m).toBe(4);
  });
  it('locks gear below the required level',async()=>{
    const id=await give('cancer-armor');await denied(()=>gear('equip',id),/Cần đạt cấp 20/);
  });
  it('wears two rings and activates set bonuses at 2/4 pieces',async()=>{
    await db.exec(`update sky_players set level=10 where user_id='${one}'`);
    const ids=[await give('moss-helmet','rare','{"crit":2}'),await give('moss-armor'),await give('moss-ring'),await give('moss-ring')];
    for(const id of ids)await gear('equip',id);
    const rows=await q<{slot:string}>(`select slot from sky_gear where user_id='${one}' order by slot`);
    expect(rows.map(r=>r.slot)).toEqual(['armor','helmet','ring1','ring2']);
    const s=(await q<{g:any}>(`select gear_stats g from sky_players where user_id='${one}'`))[0]!.g;
    expect(s.crit).toBe(2+3);expect(s.defense).toBe(4+8+6);expect(s.attack).toBe(3+3);expect(s.sets[0].count).toBe(4);
    await gear('unequip',null,'ring2');
    const after=(await q<{g:any}>(`select gear_stats g from sky_players where user_id='${one}'`))[0]!.g;
    expect(after.crit).toBe(2);expect(after.attack).toBe(3);
  });
  it('blocks selling a worn item',async()=>{
    const id=(await q<{item_id:string}>(`select item_id from sky_gear where user_id='${one}' and slot='armor'`))[0]!.item_id;
    await denied(()=>q(`select sky_market_create('${id}',100,null,gen_random_uuid())`),/tháo đồ trước khi bán/);
  });
});
describe('inventory view',()=>{
  it('returns worn items by slot',async()=>{
    const inv=(await q<{r:any}>(`select sky_inventory(null) r`))[0]!.r;
    expect(inv.gear.armor.item_key).toBe('moss-armor');expect(inv.sets).toHaveLength(5);
  });
});

describe('combat and progression',()=>{
 it('reduces damage by defense and bypasses defense with penetration',async()=>{
   const r=(await q<{def:number,pen:number}>(`select sky_gear_damage(100,80,0,0,0.5) def, sky_gear_damage(100,80,50,0,0.5) pen`))[0]!;
   expect(r.def).toBe(60);expect(r.pen).toBe(80);
 });
 it('accepts the argument types real combat passes: numeric damage and a random() roll',async()=>{
   const r=(await q<{boss:number,mob:number}>(`select sky_gear_damage(round(100*1.35),80::numeric,0,0::numeric,0.5::double precision) boss, sky_gear_damage(greatest(3,20),80::numeric,0,0::numeric,random()) mob`))[0]!;
   expect(r.boss).toBe(95);expect(r.mob).toBe(1);
 });
 it('dodge cancels a hit and leech cannot heal a dead player or leech zero damage',async()=>{
   const r=(await q<{miss:number,heal:number,dead:number,zero:number}>(`select sky_gear_damage(100,0,0,20,0.1) miss, sky_gear_leech(100,10,50,100) heal, sky_gear_leech(100,10,0,100) dead,sky_gear_leech(0,10,50,100) zero`))[0]!;
   expect(r).toEqual({miss:0,heal:60,dead:0,zero:50});
 });
 it('can progress from 30 to 31 with the same XP cost',async()=>{
   await db.exec(`update sky_players set level=30,xp=2400 where user_id='${one}'`);
   const r=(await q<{r:any}>(`select sky_boss_grant('${one}') r`))[0]!.r;
   expect(r.player.level).toBe(31);
 });
 it('full set activates the 8 piece bonus and removal cancels it',async()=>{
   for(const key of ['moss-offhand','moss-wings','moss-necklace','moss-gloves','moss-boots'])await gear('equip',await give(key));
   const p=(await q<{g:any}>(`select gear_stats g from sky_players where user_id='${one}'`))[0]!.g;
   expect(p.sets[0].count).toBe(8);expect(p.lifesteal).toBe(2);expect(p.sets[0].active).toHaveLength(4);
   await gear('unequip',null,'boots');
   expect((await q<{g:any}>(`select gear_stats g from sky_players where user_id='${one}'`))[0]!.g.sets[0].active).toHaveLength(3);
 });
 it('sale and forge cannot reroll random lines',async()=>{
   const id=await give('moss-ring','rare','{"crit":5}');
   await denied(()=>q(`update sky_items set stats='{"crit":99}' where id='${id}'`),/Dòng phụ đã chốt/);
 });
});

describe('control immunity',()=>{
 it('20 percent resists a 10 percent roll, not a 30 percent roll',async()=>{
  const r=(await q<{yes:boolean,no:boolean}>(`select sky_control_immune(20,0.1) yes,sky_control_immune(20,0.3) no`))[0]!;
  expect(r).toEqual({yes:true,no:false});
 });
 it('stun rejects attacks without replacing skills and revive clears control',async()=>{
  await db.exec(`update sky_players set hp=100,control_kind='stun',control_until=now()+interval '10 seconds' where user_id='${one}'`);
  await denied(()=>q(`select sky_action('attack','aibatt-1',1,9,25,6,false)`),/Đang bị choáng/);
  await db.exec(`update sky_players set hp=0 where user_id='${one}';update sky_players set downed_at=now()-interval '4 seconds' where user_id='${one}'`);
  const r=(await q<{r:any}>(`select sky_action('revive',null,1,0,0,0,false) r`))[0]!.r;
  expect(r.player.control_until).toBeNull();
 });
});

describe('tier completeness and market',()=>{
 it('has three class weapons at every level tier while retaining legacy IDs',async()=>{
  const rows=await q<{req_level:number,n:number}>(`select req_level,count(*)::int n from sky_equipment_catalog where slot='weapon' and req_level>=10 group by req_level order by req_level`);
  expect(rows).toEqual([10,20,30,40,50].map(req_level=>({req_level,n:3})));
  expect((await q<{req_level:number}>(`select req_level from sky_equipment_catalog where item_key='giant-blade'`))[0]!.req_level).toBe(1);
 });
 it('market filters type and level before returning entries, preserving rolls',async()=>{
  const id=await give('cancer-ring','epic','{"crit":9}');
  await q(`select sky_market_create('${id}',100,null,gen_random_uuid())`);
  const read=async(slot:string,level:number)=>(await q<{r:any}>(`select sky_gear_market_read('market','','',null,null,'${slot}',${level}) r`))[0]!.r;
  const yes=await read('ring',20);expect(yes.listings).toHaveLength(1);expect(yes.listings[0].item_snapshot.stats.find((s:any)=>s.type==='crit').value).toBe(9);
  expect((await read('armor',20)).listings).toHaveLength(0);expect((await read('ring',50)).listings).toHaveLength(0);
 });
});

describe('ownership protection',()=>{
 it('only the owner can read worn slots and callers cannot write them directly',async()=>{
   await db.exec('SET ROLE authenticated');
   expect((await q(`select * from sky_gear`)).length).toBeGreaterThan(0);
   await user('00000000-0000-4000-8000-000000000099');
   expect(await q(`select * from sky_gear`)).toHaveLength(0);
   await db.exec('RESET ROLE');await user(one);
   expect((await q<{allowed:boolean}>(`select has_table_privilege('authenticated','sky_gear','INSERT') allowed`))[0]!.allowed).toBe(false);
 });
 it('full immunity ignores any valid roll and zero immunity never does',async()=>{
  const r=(await q<{full:boolean,zero:boolean}>(`select sky_control_immune(100,0.9999) full,sky_control_immune(0,0) zero`))[0]!;
  expect(r).toEqual({full:true,zero:false});
 });
});

describe('typed stat arrays',()=>{
 it('calculates flat and percentage totals exactly as the immutable client helper',async()=>{
  const r=(await q<{r:any}>(`select sky_calculate_total_stats('{"attack":100,"maxHp":200,"speed":5}', '[{"stats":[{"id":"a","type":"attack","value":20},{"id":"b","type":"attack","value":10,"isPercentage":true},{"id":"c","type":"maxHp","value":50}]},{"stats":[{"id":"d","type":"attack","value":20,"isPercentage":true},{"id":"e","type":"maxHp","value":20,"isPercentage":true},{"id":"f","type":"speed","value":10,"isPercentage":true}]}]') r`))[0]!.r;
  expect(r.attack).toBe(156);expect(r.maxHp).toBe(300);expect(r.speed).toBe(5.5);
 });
 it('admin edits multiple lines and equip/unequip updates totals immediately',async()=>{
  const id=await give('cancer-armor');const lines='[{"id":"atk","type":"attack","value":15},{"id":"def","type":"defense","value":10},{"id":"hp","type":"maxHp","value":50},{"id":"pct","type":"maxHp","value":20,"isPercentage":true},{"id":"speed","type":"speed","value":10,"isPercentage":true}]';
  await denied(()=>q(`select sky_edit_attributes('${id}','${lines}')`),/quản trị viên/);
  await db.exec(`select set_config('test.admin','true',false)`);
  await q(`select sky_edit_attributes('${id}','${lines}')`);
  const before=(await q<{s:any}>(`select total_stats s from sky_players where user_id='${one}'`))[0]!.s;
  const receipt=(await gear('equip',id))[0]!.r;
  expect(receipt.player.total_stats.attack).toBeGreaterThan(before.attack);
  expect(receipt.player.total_stats.maxHp).toBe((before.maxHp+50)*1.2);
  expect(receipt.player.total_stats.speed).toBeCloseTo(before.speed*1.1,8);
  await gear('unequip',null,'armor');
  const after=(await q<{s:any}>(`select total_stats s from sky_players where user_id='${one}'`))[0]!.s;
  expect(after.maxHp).toBe(before.maxHp);expect(after.speed).toBe(before.speed);
  const inv=(await q<{r:any}>(`select sky_inventory(null) r`))[0]!.r;expect(inv.items.find((i:any)=>i.id===id).stats).toHaveLength(5);
  await db.exec(`select set_config('test.admin','false',false)`);
 });
});

describe('live receipts',()=>{
 it('forging and boss level rewards return the latest cached stats',async()=>{
  await db.exec(`update sky_players set penya=10000,level=30,xp=2400,weapon_plus=0,starter_weapon_plus=0 where user_id='${one}'`);
  const forge=(await q<{r:any}>(`select sky_forge('weapon',0,null,gen_random_uuid()) r`))[0]!.r;
  expect(forge.player.weapon_plus).toBe(1);
  expect(forge.player.total_stats.attack).toBe(22+30*6+9+(forge.player.equipment_attack??0)+(forge.player.gear_stats.attack??0));
  const boss=(await q<{r:any}>(`select sky_boss_grant('${one}') r`))[0]!.r;
  expect(boss.player.level).toBe(31);expect(boss.player.total_stats.maxHp).toBe(120+31*20);
 });
});
