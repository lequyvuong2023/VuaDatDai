import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll,afterEach,beforeAll,beforeEach,describe,expect,it } from 'vitest';

let db:PGlite;
const one='00000000-0000-0000-0000-000000000001',two='00000000-0000-0000-0000-000000000002';
const bossId='giant-mushpang',blocked='Hãy vào Đấu trường Boss để gây sát thương';
type Boss={hp:number;max_hp:number;x:number;y:number;z:number;owner_name:string|null;enraged:boolean;burst_stage:number;last_damage_at:string|null;damage_by_player:Record<string,number>;top_damage:{name:string;damage:number;is_bot:boolean}[];arena:{x:number;y:number;z:number;radius:number;height:number}};
async function q<T=any>(sql:string,params:unknown[]=[]){return (await db.query<{r:T}>(sql,params)).rows[0]?.r;}
async function as(id:string){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function act(id:string,action:string,x=9,z=6,skill=1,y=25){await as(id);return q(`select sky_action($1,$2,$3,$4,$5,$6,false) r`,[action,action==='attack'?bossId:null,skill,x,y,z]);}
async function boss(){return (await q<Boss>(`select sky_boss_view('${bossId}') r`))!;}
async function denied(run:()=>Promise<unknown>,message:string){await db.exec('SAVEPOINT denied_action');await expect(run()).rejects.toThrow(message);await db.exec('ROLLBACK TO SAVEPOINT denied_action');}
const mine=(b:Boss,id:string)=>b.damage_by_player[`user:${id}`]??0;

beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;CREATE TYPE app_role AS ENUM ('admin','user');CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;CREATE PUBLICATION supabase_realtime;INSERT INTO profiles(id,username) VALUES('${one}','Người Một'),('${two}','Người Hai');`);
 for(const f of ['sky-rpg','sky-forge','sky-boss','sky-boss-pk','sky-respawn','sky-market','sky-gear','sky-gear-view','sky-gear-combat','sky-gear-controls','sky-gear-market','sky-gear-finalize','sky-gear-safety','sky-attribute-arrays','sky-stat-receipts','sky-boss-arena'])await db.exec(readFileSync(`db/${f}.sql`,'utf8'));
 for(const id of [one,two])await act(id,'load');
},60000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec('BEGIN');
 await db.exec(`UPDATE sky_players SET level=10,class_id='magician',hp=1000,cooldowns='{}',x=9,y=25,z=6,downed_at=NULL,last_tick=now()-interval '2 seconds';
 DELETE FROM sky_boss_damage WHERE boss_id='${bossId}';
 UPDATE sky_bosses b SET hp=base_hp,max_hp=base_hp,x=c.x,y=c.y,z=c.z,participants=0,owner_key=NULL,owner_name=NULL,owner_damage=0,burst_stage=0,shield_until=NULL,enraged=false,attack_kind=NULL,attack_at=NULL,attack_seq=0,attack_resolved=true,next_attack_at=now()+interval '1 hour',last_bot_at=now(),last_move_at=now(),last_damage_at=NULL,respawn_at=NULL FROM sky_monster_catalog c WHERE c.id=b.id;`);
});
afterEach(async()=>{await db.exec('ROLLBACK');});

describe.sequential('Đấu trường Boss và bảng sát thương cá nhân',()=>{
 it('đấu trường bao quanh điểm xuất hiện của Boss',async()=>{
  const b=await boss();expect(b.arena).toMatchObject({x:9,y:25,z:6,radius:12});
  expect(await q(`select sky_boss_in_arena('${bossId}',9,25,6) r`)).toBe(true);
  expect(await q(`select sky_boss_in_arena('${bossId}',-4,25,6) r`)).toBe(false);
 });
 it('người trong đấu trường gây sát thương và có tên trên bảng',async()=>{
  const r=await act(one,'attack');expect(r.damage).toBeGreaterThan(0);
  const b=await boss();expect(mine(b,one)).toBe(r.damage);expect(b.hp).toBe(b.max_hp-r.damage);
 });
 it('người ngoài đấu trường không gây được sát thương và được báo rõ',async()=>{
  await act(two,'tick');
  await db.exec(`UPDATE sky_bosses SET x=0 WHERE id='${bossId}'`);
  const before=await boss();
  await denied(()=>act(one,'attack',-4,6),blocked);
  const after=await boss();expect(after.hp).toBe(before.hp);expect(mine(after,one)).toBe(0);
 });
 it('máy chủ vô hiệu đòn đánh khi người chơi không có mặt trong đấu trường',async()=>{
  const r=await q<any>(`select sky_boss_player_hit('${bossId}','${one}',500) r`);
  expect(r.damage).toBe(0);expect(r.blocked).toBe(true);expect(r.event).toBe(blocked);expect((await boss()).hp).toBe(7200);
 });
 it('người gục ngã chỉ mất sát thương của chính mình',async()=>{
  const a=await act(one,'attack',9,6,2);const c=await act(two,'attack');expect(a.damage).toBeGreaterThan(c.damage);
  expect((await boss()).owner_name).toBe('Người Một');
  await db.exec(`UPDATE sky_players SET hp=0 WHERE user_id='${one}'`);
  const b=await boss();expect(mine(b,one)).toBe(0);expect(mine(b,two)).toBe(c.damage);expect(b.owner_name).toBe('Người Hai');
  expect(b.hp).toBe(b.max_hp-a.damage-c.damage);
 });
 it('người rời đấu trường chỉ mất sát thương của chính mình',async()=>{
  const a=await act(one,'attack');const c=await act(two,'attack',9,6,2);
  const left=await act(one,'tick',-4,6);expect(left.event).toContain('rời Đấu trường');
  const b=await boss();expect(mine(b,one)).toBe(0);expect(mine(b,two)).toBe(c.damage);expect(b.hp).toBe(b.max_hp-a.damage-c.damage);
 });
 it('về sảnh xóa ngay sát thương của người đó, giữ nguyên người khác',async()=>{
  await act(one,'attack');const c=await act(two,'attack');
  await as(one);await q(`select sky_boss_leave() r`);
  const b=await boss();expect(mine(b,one)).toBe(0);expect(mine(b,two)).toBe(c.damage);expect(b.hp).toBeLessThan(b.max_hp);
 });
 it('đấu trường trống thì Boss về chỗ, đầy máu và bảng sát thương trống',async()=>{
  await act(one,'attack',5,6,2);
  await db.exec(`UPDATE sky_bosses SET x=6,z=4,enraged=true,burst_stage=1 WHERE id='${bossId}'`);
  await as(one);await q(`select sky_boss_leave() r`);
  const b=await boss();expect(b.hp).toBe(7200);expect(b.max_hp).toBe(7200);expect([b.x,b.y,b.z]).toEqual([9,25,6]);
  expect(b.damage_by_player).toEqual({});expect(b.top_damage).toEqual([]);expect(b.owner_name).toBeNull();expect(b.enraged).toBe(false);expect(b.burst_stage).toBe(0);
 });
 it('10 giây không ai gây sát thương thì Boss hồi đầy và bảng làm mới dù còn người',async()=>{
  await act(one,'attack');
  await db.exec(`UPDATE sky_bosses SET last_damage_at=now()-interval '9 seconds' WHERE id='${bossId}'`);
  await act(one,'tick');expect(mine(await boss(),one)).toBeGreaterThan(0);
  await db.exec(`UPDATE sky_bosses SET last_damage_at=now()-interval '10 seconds' WHERE id='${bossId}'`);
  const r=await act(one,'tick');expect(r.event).toContain('10 giây');
  const b=await boss();expect(b.hp).toBe(b.max_hp);expect(b.damage_by_player).toEqual({});expect(b.last_damage_at).toBeNull();expect([b.x,b.z]).toEqual([9,6]);
 });
 it('Boss ra khỏi ranh giới thì về điểm xuất hiện, đầy máu và xóa bảng',async()=>{
  await act(one,'attack');await act(two,'attack');
  await db.exec(`UPDATE sky_bosses SET x=-6 WHERE id='${bossId}'`);
  const r=await act(two,'tick');expect(r.event).toContain('Boss rời Đấu trường');
  const b=await boss();expect([b.x,b.y,b.z]).toEqual([9,25,6]);expect(b.hp).toBe(b.max_hp);expect(b.damage_by_player).toEqual({});
 });
 it('người im lặng quá lâu bị xóa điểm, người đang đánh vẫn giữ',async()=>{
  await act(one,'attack');const c=await act(two,'attack');
  await db.exec(`UPDATE sky_boss_damage SET last_seen=now()-interval '9 seconds' WHERE user_id='${one}'`);
  await act(two,'tick');const b=await boss();expect(mine(b,one)).toBe(0);expect(mine(b,two)).toBe(c.damage);
 });
 it('bot chỉ hỗ trợ khi trận đang diễn ra',async()=>{
  await db.exec(`UPDATE sky_bosses SET last_bot_at=now()-interval '3 seconds' WHERE id='${bossId}'`);
  await act(one,'tick');expect((await boss()).top_damage).toEqual([]);
  await act(one,'attack');await db.exec(`UPDATE sky_bosses SET last_bot_at=now()-interval '3 seconds' WHERE id='${bossId}'`);
  await act(one,'tick');expect((await boss()).top_damage.some(d=>d.is_bot&&d.damage>0)).toBe(true);
 });
 it('người chơi không thể tự gọi lệnh đặt lại Boss',async()=>{
  await db.exec('SET LOCAL ROLE authenticated');await expect(db.exec(`select sky_boss_reset('${bossId}')`)).rejects.toThrow('permission denied');
 });
});
