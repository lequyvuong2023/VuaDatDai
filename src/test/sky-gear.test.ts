import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
const one='00000000-0000-4000-8000-0000000000a1';let db:PGlite;
const user=(id:string)=>db.exec(`select set_config('request.jwt.claim.sub','${id}',false)`);
const q=async<T=any>(s:string)=>(await db.query<T>(s)).rows;
async function denied(run:()=>Promise<unknown>,msg:RegExp){await db.exec('SAVEPOINT x');try{await run();throw new Error('expected failure');}catch(e){expect(String(e)).toMatch(msg);}finally{await db.exec('ROLLBACK TO SAVEPOINT x');}}
const give=async(key:string,rarity='rare',stats='{}')=>(await q<{id:string}>(`insert into sky_items(owner_id,item_key,name,rarity,source,stats) select '${one}',item_key,name,'${rarity}','test','${stats}' from sky_equipment_catalog where item_key='${key}' returning id`))[0]!.id;
const gear=(a:string,item:string|null,slot:string|null=null)=>q<{r:any}>(`select sky_gear_action('${a}',${item?`'${item}'`:'null'},${slot?`'${slot}'`:'null'}) r`);
beforeAll(async()=>{db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles VALUES('${one}','Một');`);for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));await user(one);await db.exec('BEGIN');await q(`select sky_action('load',null,1,9,25,6,false)`);},60000);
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
