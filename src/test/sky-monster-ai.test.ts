import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll,afterEach,beforeAll,beforeEach,describe,expect,it } from 'vitest';

let db:PGlite;
const one='00000000-0000-0000-0000-000000000001',two='00000000-0000-0000-0000-000000000002';
const bossId='giant-mushpang';
type Boss={hp:number;max_hp:number;x:number;z:number;target_key:string|null;target_name:string|null;frenzy:boolean;attack:{kind:string;x:number;z:number}|null};
type Mob={id:string;x:number;y:number;z:number;hp:number;max_hp:number;state?:string};
async function q<T=any>(sql:string,params:unknown[]=[]){return (await db.query<{r:T}>(sql,params)).rows[0]?.r;}
async function as(id:string){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function act(id:string,action:string,x=9,z=6,skill=1,y=25,target:string|null=bossId){await as(id);return q(`select sky_action($1,$2,$3,$4,$5,$6,false) r`,[action,action==='attack'?target:null,skill,x,y,z]);}
async function boss(){return (await q<Boss>(`select sky_boss_view('${bossId}') r`))!;}
async function pick(last:string|null,tx:number,tz:number){await db.query(`UPDATE sky_bosses SET attack_kind=$1 WHERE id='${bossId}'`,[last]);return q<string>(`select sky_boss_pick_attack('${bossId}',$1,$2) r`,[tx,tz]);}
/** One movement tick of the private monsters, as the play screen sends it every 1.2 seconds. */
async function roam(x:number,y:number,z:number,times=1){let r:any;for(let n=0;n<times;n++){await db.exec(`UPDATE sky_players SET last_tick=now()-interval '1.5 seconds',hp=1000 WHERE user_id='${one}'`);r=await act(one,'tick',x,z,1,y);}return r.player.monsters as Mob[];}
const mob=(list:Mob[],id:string)=>list.find(m=>m.id===id)!;
const far=(m:Mob,x:number,z:number)=>Math.hypot(m.x-x,m.z-z);

beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE TYPE app_role AS ENUM ('admin','user');CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles(id,username) VALUES('${one}','Người Một'),('${two}','Người Hai');`);
 for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view','sky-gear-combat','sky-gear-controls','sky-gear-market','sky-gear-finalize','sky-gear-safety','sky-attribute-arrays','sky-stat-receipts','sky-boss-arena','sky-gear-damage-fix','sky-dismantle','sky-monster-ai'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));
 for(const id of [one,two])await act(id,'load');
},60000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec('BEGIN');
 await db.exec(`UPDATE sky_players SET level=10,class_id='magician',hp=1000,cooldowns='{}',x=9,y=25,z=6,downed_at=NULL,last_tick=now()-interval '2 seconds';
 DELETE FROM sky_boss_damage WHERE boss_id='${bossId}';
 UPDATE sky_bosses b SET hp=base_hp,max_hp=base_hp,x=c.x,y=c.y,z=c.z,participants=0,owner_key=NULL,owner_name=NULL,owner_damage=0,burst_stage=0,shield_until=NULL,enraged=false,attack_kind=NULL,attack_at=NULL,attack_seq=0,attack_resolved=true,next_attack_at=now()+interval '1 hour',last_bot_at=now(),last_move_at=now(),last_damage_at=NULL,respawn_at=NULL,target_key=NULL FROM sky_monster_catalog c WHERE c.id=b.id;`);
});
afterEach(async()=>{await db.exec('ROLLBACK');});

describe.sequential('Boss đọc trận đấu',()=>{
 it('nhắm và rượt người gây sát thương cao nhất, không phải người đứng gần nhất',async()=>{
  await act(one,'attack',14,6,2);await act(two,'attack',8,6,1);
  await db.exec(`UPDATE sky_bosses SET last_move_at=now()-interval '1 second' WHERE id='${bossId}'`);
  await act(two,'tick',8,6);
  const b=await boss();expect(b.target_name).toBe('Người Một');expect(b.target_key).toBe(`user:${one}`);expect(b.x).toBeGreaterThan(9);
 });
 it('đổi mục tiêu ngay khi người dẫn đầu gục ngã',async()=>{
  await act(one,'attack',14,6,2);await act(two,'attack',8,6,1);await act(two,'tick',8,6);
  expect((await boss()).target_name).toBe('Người Một');
  await db.exec(`UPDATE sky_players SET hp=0 WHERE user_id='${one}'`);
  await act(two,'tick',8,6);expect((await boss()).target_name).toBe('Người Hai');
 });
 it('bị vây sát chân thì tung Sóng Xung Kích',async()=>{
  await act(one,'attack',10,6);await act(two,'attack',8,6);
  await db.exec(`UPDATE sky_bosses SET next_attack_at=now()-interval '1 second' WHERE id='${bossId}'`);
  await act(one,'tick',10,6);expect((await boss()).attack?.kind).toBe('nova');
 });
 it('mục tiêu đứng xa thì Nhảy Bổ tới, rồi bắn Chùm Đạn Phép',async()=>{
  await act(one,'attack',16,6);
  await db.exec(`UPDATE sky_bosses SET next_attack_at=now()-interval '1 second' WHERE id='${bossId}'`);
  await act(one,'tick',16,6);const b=await boss();expect(b.attack?.kind).toBe('leap');expect(b.attack?.x).toBe(16);
  expect(await pick('leap',16,6)).toBe('volley');
 });
 it('đấu tay đôi ở cự ly gần thì xoay vòng Vùng Đỏ, Sóng Xung Kích, Nhảy Bổ',async()=>{
  await act(one,'attack',10.5,6);
  expect(await pick(null,10.5,6)).toBe('zone');expect(await pick('zone',10.5,6)).toBe('nova');expect(await pick('nova',10.5,6)).toBe('leap');
  expect(await pick(null,14,6)).toBe('zone');expect(await pick('zone',14,6)).toBe('volley');
 });
 it('dưới 20% máu Boss cuồng sát: nhanh hơn 50% và săn người yếu máu nhất',async()=>{
  await act(one,'attack',14,6,2);await act(two,'attack',8,6,1);await act(two,'tick',8,6);
  expect((await boss()).target_name).toBe('Người Một');
  await db.exec(`UPDATE sky_bosses SET hp=max_hp/6 WHERE id='${bossId}';UPDATE sky_players SET hp=120 WHERE user_id='${two}'`);
  await act(one,'tick',14,6);const b=await boss();expect(b.frenzy).toBe(true);expect(b.target_name).toBe('Người Hai');
  expect(await pick(null,8,6)).toBe('leap');
  expect(Number(await q(`select sky_boss_speed(false,1000,1000) r`))).toBe(1.8);
  expect(Number(await q(`select sky_boss_speed(false,190,1000) r`))).toBeCloseTo(2.7);
  expect(Number(await q(`select sky_boss_speed(true,190,1000) r`))).toBeCloseTo(3.9);
 });
 it('không còn ai trong đấu trường thì Boss không nhắm ai',async()=>{
  await act(one,'attack',14,6);await act(one,'tick',14,6);expect((await boss()).target_key).toBe(`user:${one}`);
  await as(one);await q(`select sky_boss_leave() r`);expect((await boss()).target_key).toBeNull();
 });
});

describe.sequential('Quái thường biết phát hiện, rượt và quay về',()=>{
 it('đứng yên khi người chơi ở xa',async()=>{
  const list=await roam(0,0,-1.8);
  const m=mob(list,'aibatt-1');expect([m.x,m.y,m.z]).toEqual([-6,9,1]);expect(m.state??'idle').toBe('idle');
 });
 it('phát hiện người chơi bước vào tầm và rượt tới sát bên',async()=>{
  const first=mob(await roam(-3.5,9,-0.5),'aibatt-1');expect(first.state).toBe('chase');expect(far(first,-3.5,-0.5)).toBeLessThan(Math.hypot(2.5,1.5));
  const close=mob(await roam(-3.5,9,-0.5,4),'aibatt-1');expect(far(close,-3.5,-0.5)).toBeCloseTo(1.2,1);
 });
 it('không rượt quá phạm vi của mình',async()=>{
  const m=mob(await roam(-4.5,9,0,6),'aibatt-2');expect(m.state).toBe('chase');
  expect(far(m,-8,0)).toBeLessThanOrEqual(1.81);expect(far(m,-8,0)).toBeGreaterThan(0.5);
 });
 it('mất dấu thì quay về chỗ cũ và hồi đầy máu',async()=>{
  await roam(-3,9,-1,3);
  await db.exec(`UPDATE sky_players SET monsters=(SELECT jsonb_agg(CASE WHEN v->>'id'='aibatt-1' THEN v||'{"hp":10}' ELSE v END) FROM jsonb_array_elements(monsters) v) WHERE user_id='${one}'`);
  const hurt=mob((await q<{monsters:Mob[]}>(`select to_jsonb(p) r from sky_players p where user_id='${one}'`))!.monsters,'aibatt-1');
  const back=(await q<Mob>(`select sky_mob_step($1::jsonb,0,0,-1.8,0.3) r`,[JSON.stringify(hurt)]))!;
  expect(back.state).toBe('return');expect(back.hp).toBe(10);expect(far(back,-6,1)).toBeLessThan(far(hurt,-6,1));
  const home=mob(await roam(0,0,-1.8,3),'aibatt-1');expect([home.x,home.z]).toEqual([-6,1]);expect(home.state).toBe('idle');expect(home.hp).toBe(home.max_hp);
 });
 it('bị bắn từ xa thì lao về phía kẻ tấn công',async()=>{
  await db.exec(`UPDATE sky_players SET level=1 WHERE user_id='${one}'`);
  expect(mob(await roam(-6,9,-4.5),'mushpang-2').state??'idle').toBe('idle');
  const hit=await act(one,'attack',-6,-4.5,1,9,'mushpang-2');expect(hit.damage).toBeGreaterThan(0);
  const m=mob(await roam(-6,9,-4.5),'mushpang-2');expect(m.state).toBe('chase');expect(m.z).toBeLessThan(3);expect(m.hp).toBeLessThan(m.max_hp);
 });
 it('hồi sinh tại điểm xuất hiện với đầy máu',async()=>{
  await db.exec(`UPDATE sky_players SET monsters=(SELECT jsonb_agg(CASE WHEN v->>'id'='aibatt-1' THEN v||jsonb_build_object('hp',0,'x',-4,'z',0,'state','chase','respawn_at',now()-interval '1 second') ELSE v END) FROM jsonb_array_elements(monsters) v) WHERE user_id='${one}'`);
  const m=mob(await roam(0,0,-1.8),'aibatt-1');expect([m.x,m.z,m.hp]).toEqual([-6,1,m.max_hp]);expect(m.state).toBe('idle');
 });
 it('người chơi không thể tự gọi lệnh điều khiển quái',async()=>{
  await db.exec('SET LOCAL ROLE authenticated');await expect(db.exec(`select sky_mob_step('{}'::jsonb,0,0,0,1)`)).rejects.toThrow('permission denied');
 });
});
