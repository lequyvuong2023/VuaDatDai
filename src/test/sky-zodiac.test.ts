import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const one='00000000-0000-4000-8000-0000000000a1';let db:PGlite;
const q=async<T=any>(s:string)=>(await db.query<T>(s)).rows;
const give=async(key:string)=>(await q<{id:string}>(`insert into sky_items(owner_id,item_key,name,rarity,source) select '${one}',item_key,name,'mythic','test' from sky_equipment_catalog where item_key='${key}' returning id`))[0]!.id;
const stats=async()=>(await q<{g:any,t:any}>(`select gear_stats g,total_stats t from sky_players where user_id='${one}'`))[0]!;
const wear=async(key:string)=>q(`select sky_gear_action('equip','${await give(key)}',null)`);
beforeAll(async()=>{db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer);CREATE TABLE city_events(id bigserial PRIMARY KEY,kind text NOT NULL,title text NOT NULL,province integer,song integer,cost bigint NOT NULL DEFAULT 0,starts_at timestamptz NOT NULL DEFAULT now(),ends_at timestamptz NOT NULL DEFAULT now());CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE TYPE app_role AS ENUM ('admin','user');CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles(id,username) VALUES('${one}','Một');`);for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view','sky-gear-combat','sky-gear-controls','sky-gear-market','sky-gear-finalize','sky-gear-safety','sky-attribute-arrays','sky-stat-receipts','sky-gear-damage-fix','sky-dismantle','sky-zodiac'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));await db.exec(`select set_config('request.jwt.claim.sub','${one}',false)`);await q(`select sky_action('load',null,1,9,25,6,false)`);await db.exec(`update sky_players set level=50,class_id='mercenary' where user_id='${one}'`);},90000);
afterAll(()=>db.close());
describe('zodiac sets',()=>{
  it('loads twelve Lv50 mythic sets of seven wearable pieces per class',async()=>{
    const r=(await q<{sets:number,items:number,low:number,per:number}>(`select (select count(*) from sky_gear_sets where element is not null)::int sets,(select count(*) from sky_equipment_catalog where set_key like 'zodiac-%')::int items,(select count(*) from sky_equipment_catalog where set_key like 'zodiac-%' and (req_level<>50 or rarity<>'mythic'))::int low,(select count(*) from sky_equipment_catalog where set_key='zodiac-leo' and class_id in ('any','acrobat'))::int per`))[0]!;
    expect(r).toEqual({sets:12,items:108,low:0,per:7});
  });
  it('keeps legacy Cancer gear unchanged and internal grants inaccessible',async()=>{
    const r=(await q<{level:number,sets:number,publicGrant:boolean,playerGrant:boolean}>(`select (select req_level from sky_equipment_catalog where item_key='cancer-armor') level,(select count(*) from sky_gear_sets where element is null)::int sets,has_function_privilege('anon','sky_zodiac_grant(uuid,text)','execute') "publicGrant",has_function_privilege('authenticated','sky_zodiac_grant(uuid,text)','execute') "playerGrant"`))[0]!;
    expect(r).toEqual({level:20,sets:5,publicGrant:false,playerGrant:false});
  });
  it('rolls at one in a million',async()=>{
    const r=(await q<{hit:boolean,edge:boolean,miss:boolean}>(`select sky_zodiac_roll(0.0000009) hit,sky_zodiac_roll(0.000001) edge,sky_zodiac_roll(0.5) miss`))[0]!;
    expect(r).toEqual({hit:true,edge:false,miss:false});
  });
  it('ordinary boss drops never hand out zodiac pieces',async()=>{
    await q(`select sky_gear_drop('${one}',true) from generate_series(1,60)`);
    expect((await q<{n:number}>(`select count(*)::int n from sky_items where item_key like 'zodiac-%'`))[0]!.n).toBe(0);
  });
  it('a hit grants one tradable mythic piece the class can use and announces it without odds',async()=>{
    const name=(await q<{n:string}>(`select sky_zodiac_grant('${one}','giant-mushpang') n`))[0]!.n;
    const i=(await q<{name:string,rarity:string,locked:boolean,lines:number,cls:string}>(`select i.name,i.rarity,i.locked,(select count(*) from jsonb_object_keys(i.stats))::int lines,c.class_id cls from sky_items i join sky_equipment_catalog c using(item_key) where i.item_key like 'zodiac-%'`));
    expect(i).toHaveLength(1);expect(i[0]).toMatchObject({name,rarity:'mythic',locked:false,lines:4});expect(['any','mercenary']).toContain(i[0]!.cls);
    const e=(await q<{title:string}>(`select title from city_events where kind='zodiac'`))[0]!;
    expect(e.title).toContain(name);expect(e.title).not.toMatch(/%|\d/);
    await db.exec(`delete from sky_items where item_key like 'zodiac-%'`);
  });
  it('two Fire pieces add 12% attack and seven pieces do not pretend pending skills work',async()=>{
    await wear('zodiac-aries-helmet');const a1=(await stats()).t.attack;
    await wear('zodiac-aries-armor');const s2=await stats();
    expect(s2.t.attack).toBe(Math.round(a1*1.12));expect(s2.g.sets[0]).toMatchObject({set_key:'zodiac-aries',count:2});expect(s2.g.sets[0].active).toHaveLength(1);
    for(const k of ['gloves','boots','offhand','wings'])await wear(`zodiac-aries-${k}`);
    expect((await stats()).g.sets[0].active).toHaveLength(2);
    await q(`select sky_equipment_action('equip','${await give('zodiac-aries-blade')}',null)`);
    const s7=await stats();
    expect(s7.g.appearance.helmet).toBe('zodiac-aries-helmet');
    expect(s7.g.sets[0].count).toBe(7);expect(s7.g.sets[0].active).toHaveLength(2);expect(s7.g.pen).toBeGreaterThanOrEqual(10);
    await q(`select sky_gear_action('unequip',null,'helmet')`);
    const removed=await stats();expect(removed.g.sets[0].count).toBe(6);expect(removed.g.appearance.helmet).toBeUndefined();
    expect(removed.t.attack).toBeLessThanOrEqual(s7.t.attack);
  });
});
