import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dismantleStones } from '@/lib/sky-equipment';
const one='00000000-0000-4000-8000-0000000000a1',two='00000000-0000-4000-8000-0000000000a2';let db:PGlite;
const user=(id:string)=>db.exec(`select set_config('request.jwt.claim.sub','${id}',false)`);
const q=async<T=any>(s:string)=>(await db.query<T>(s)).rows;
async function denied(run:()=>Promise<unknown>,msg:RegExp){await db.exec('SAVEPOINT x');let ok=false;try{await run();ok=true;}catch(e){expect(String(e)).toMatch(msg);}finally{await db.exec('ROLLBACK TO SAVEPOINT x');}expect(ok).toBe(false);}
const give=async(key:string,plus=0,owner=one)=>(await q<{id:string}>(`insert into sky_items(owner_id,item_key,name,rarity,source,upgrade_plus) select '${owner}',item_key,name,'rare','test',${plus} from sky_equipment_catalog where item_key='${key}' returning id`))[0]!.id;
const stones=async()=>(await q<{n:number}>(`select count(*)::int n from sky_items where owner_id='${one}' and item_key='giant-stone' and consumed_at is null`))[0]!.n;
const split=async(id:string,plus:number)=>(await q<{r:any}>(`select sky_dismantle('${id}',${plus}) r`))[0]!.r;
beforeAll(async()=>{db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE TYPE app_role AS ENUM ('admin','user');CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles(id,username) VALUES('${one}','Một'),('${two}','Hai');`);for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view','sky-gear-combat','sky-gear-controls','sky-gear-market','sky-gear-finalize','sky-gear-safety','sky-attribute-arrays','sky-stat-receipts','sky-gear-damage-fix','sky-dismantle'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));await user(one);await db.exec('BEGIN');await q(`select sky_action('load',null,1,9,25,6,false)`);await db.exec(`update sky_players set level=10,class_id='mercenary' where user_id='${one}'`);},60000);
afterAll(async()=>{await db.close();});
describe('tách trang bị hoàn đá theo cấp hiện tại',()=>{
  it('1 cấp = 1 đá ở mọi cấp, khớp giữa giao diện và máy chủ',async()=>{
    for(let plus=0;plus<=10;plus++){expect((await q<{n:number}>(`select sky_dismantle_stones(${plus}) n`))[0]!.n).toBe(plus);expect(dismantleStones(plus)).toBe(plus);}
  });
  it('đồ +7 hoàn đúng 7 đá dù trước đó đã tốn nhiều đá hơn, và món đồ biến mất',async()=>{
    const id=await give('moss-blade',7);const before=await stones();
    // Mười viên đã mất vì rèn xịt: không được tính lại.
    await db.exec(`insert into sky_items(owner_id,item_key,name,rarity,source,consumed_at) select '${one}','giant-stone','Đá','rare','test',now() from generate_series(1,10)`);
    const r=await split(id,7);
    expect(r.stones).toBe(7);expect(await stones()).toBe(before+7);
    const inv=(await q<{r:any}>(`select sky_inventory(null) r`))[0]!.r;
    expect(inv.items.some((i:any)=>i.id===id)).toBe(false);expect(inv.stones).toBe(before+7);
  });
  it('đồ +0 hoàn 0 đá',async()=>{
    const id=await give('moss-blade',0);const before=await stones();
    expect((await split(id,0)).stones).toBe(0);expect(await stones()).toBe(before);
  });
  it('không thể tách lại món đã tách',async()=>{
    const id=await give('moss-blade',3);await split(id,3);const after=await stones();
    await denied(()=>split(id,3),/Không sở hữu/);expect(await stones()).toBe(after);
  });
  it('vũ khí đang cầm được tháo ra và chỉ số giảm ngay',async()=>{
    const id=await give('moss-blade',5);
    const worn=(await q<{r:any}>(`select sky_equipment_action('equip','${id}','weapon') r`))[0]!.r.player;
    expect(worn.weapon_plus).toBe(5);
    const r=await split(id,5);
    expect(r.unequipped).toBe(true);expect(r.stones).toBe(5);
    expect(r.player.equipped_weapon_id).toBeNull();expect(r.player.weapon_plus).toBe(r.player.starter_weapon_plus);
    expect(r.player.total_stats.attack).toBe(worn.total_stats.attack-15-5*9+r.player.starter_weapon_plus*9);
  });
  it('giáp đang mặc được tháo khỏi ô và chỉ số bộ được tính lại',async()=>{
    const id=await give('moss-armor',0);await q(`select sky_gear_action('equip','${id}',null)`);
    const before=(await q<{s:any}>(`select total_stats s from sky_players where user_id='${one}'`))[0]!.s;
    const r=await split(id,0);
    expect((await q(`select 1 from sky_gear where item_id='${id}'`))).toHaveLength(0);
    expect(r.player.total_stats.defense).toBeLessThan(before.defense);
  });
  it('từ chối đồ đang khóa, đang bán, nguyên liệu, đồ của người khác và cấp đã đổi',async()=>{
    const locked=await give('moss-blade',2);await q(`select sky_equipment_action('lock','${locked}','weapon')`);
    await denied(()=>split(locked,2),/mở khóa/);
    const listed=await give('moss-blade',2);await q(`select sky_market_create('${listed}',100,null,gen_random_uuid())`);
    await denied(()=>split(listed,2),/đang bán/);
    const stone=await give('giant-stone',0);await denied(()=>split(stone,0),/Không thể tách/);
    const foreign=await give('moss-blade',4,two);await denied(()=>split(foreign,4),/Không sở hữu/);
    const stale=await give('moss-blade',4);await denied(()=>split(stale,7),/đã thay đổi/);
  });
  it('người chưa đăng nhập không gọi được',async()=>{
    expect((await q<{a:boolean}>(`select has_function_privilege('anon','sky_dismantle(uuid,integer)','EXECUTE') a`))[0]!.a).toBe(false);
  });
});
