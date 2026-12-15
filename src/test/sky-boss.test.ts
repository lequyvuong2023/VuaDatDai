import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll,afterEach,beforeAll,beforeEach,describe,expect,it } from 'vitest';

let db:PGlite;
const one='00000000-0000-0000-0000-000000000001';
const two='00000000-0000-0000-0000-000000000002';
const bossId='giant-mushpang';

async function q<T=any>(sql:string,params:unknown[]=[]){return (await db.query<{r:T}>(sql,params)).rows[0]?.r;}
async function user(id:string){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function act(action:string,target:string|null=null,skill=1,id=one,x=9,y=25,z=6){return q(`select sky_action($1,$2,$3,$4,$5,$6,false) r`,[action,target,skill,x,y,z]);}
async function boss(){return q(`select sky_boss_view('${bossId}') r`);}

beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;INSERT INTO profiles VALUES('${one}','Người Một'),('${two}','Người Hai');`);
 await db.exec(readFileSync('db/sky-rpg.sql','utf8'));
 await db.exec(readFileSync('db/sky-forge.sql','utf8'));
 await db.exec(readFileSync('db/sky-boss.sql','utf8'));
 for(const id of [one,two]){await user(id);await act('load');}
},30000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec('BEGIN');await user(one);
 await db.exec(`UPDATE sky_players SET level=10,class_id='magician',hp=1000,penya=0,weapon_plus=0,equipment_attack=0,cooldowns='{}',last_tick=now()-interval '2 seconds';
 UPDATE sky_bosses SET hp=base_hp,max_hp=base_hp,participants=0,owner_key=NULL,owner_name=NULL,owner_damage=0,burst_stage=0,shield_until=NULL,enraged=false,attack_kind=NULL,attack_at=NULL,attack_seq=0,attack_resolved=true,next_attack_at=now()+interval '1 hour',last_bot_at=now(),respawn_at=NULL WHERE id='${bossId}';
 DELETE FROM sky_boss_damage WHERE boss_id='${bossId}' AND cycle=(SELECT cycle FROM sky_bosses WHERE id='${bossId}');`);
});
afterEach(async()=>{await db.exec('ROLLBACK');await user(one);});

describe.sequential('Boss chung: HP, bùng nổ, tranh đoạt và thưởng',()=>{
 it('HP nền đúng gấp bốn lần 1.800',async()=>{const b=await boss();expect(b.base_hp).toBe(7200);expect(b.hp).toBe(7200);});
 it('mỗi người hoặc bot sau người đầu thêm đúng 65% HP nền',async()=>{
  await act('tick');let b=await boss();expect(b.participants).toBe(3);expect(b.max_hp).toBe(16560);expect(b.hp).toBe(16560);
  await user(two);await act('tick',null,1,two);b=await boss();expect(b.participants).toBe(4);expect(b.max_hp).toBe(21240);expect(b.hp).toBe(21240);
 });
 it('chỉ ghi sát thương thực tế và đổi chủ ngay khi người khác vượt qua',async()=>{
  const first=await act('attack',bossId);expect(first.damage).toBeGreaterThan(0);expect((await boss()).owner_name).toBe('Người Một');
  await db.exec(`UPDATE sky_players SET weapon_plus=10,equipment_attack=200,cooldowns='{}' WHERE user_id='${two}'`);
  await user(two);const second=await act('attack',bossId,2,two);expect(second.damage).toBeGreaterThan(first.damage);
  const b=await boss();expect(b.owner_name).toBe('Người Hai');expect(b.top_damage[0].name).toBe('Người Hai');expect(b.top_damage[0].damage).toBe(second.damage);
 });
 it('đánh vào khiên không trừ HP, không cộng điểm và phản 55–85%',async()=>{
  await db.exec(`UPDATE sky_bosses SET shield_until=now()+interval '4 seconds' WHERE id='${bossId}'`);
  await act('tick');
  const before=await q<number>(`SELECT hp::int r FROM sky_bosses WHERE id='${bossId}'`);
  const r=await act('attack',bossId,2);const raw=Math.round((22+10*6)*2.2*1.15);
  expect(r.damage).toBe(0);expect(r.reflected).toBeGreaterThanOrEqual(Math.floor(raw*.55));expect(r.reflected).toBeLessThanOrEqual(Math.ceil(raw*1.75*.85));expect(r.reflect_ratio).toBeGreaterThanOrEqual(55);expect(r.reflect_ratio).toBeLessThanOrEqual(85);
  expect(await q<number>(`SELECT hp::int r FROM sky_bosses WHERE id='${bossId}'`)).toBe(before);
  expect(await q<number>(`SELECT count(*)::int r FROM sky_boss_damage WHERE user_id='${one}' AND damage>0`)).toBe(0);
 });
 it('mốc 70% bật khiên 3,5–4,5 giây và Nova, hết khiên chuyển Cuồng Nộ',async()=>{
  await db.exec(`UPDATE sky_bosses SET max_hp=16560,hp=round(16560*.701) WHERE id='${bossId}'`);
  const r=await act('attack',bossId,2);expect(r.boss.burst_stage).toBe(1);expect(r.boss.shield_until).toBeTruthy();expect(r.boss.attack.kind).toBe('nova');
  const seconds=await q<number>(`SELECT extract(epoch from(shield_until-now())) r FROM sky_bosses WHERE id='${bossId}'`);expect(Number(seconds)).toBeGreaterThanOrEqual(3.4);expect(Number(seconds)).toBeLessThanOrEqual(4.6);
  await db.exec(`UPDATE sky_bosses SET shield_until=now()-interval '1 second' WHERE id='${bossId}'`);await act('tick');expect((await boss()).enraged).toBe(true);
 });
 it('mốc 35% kích hoạt lần Bùng Nổ thứ hai',async()=>{
  await db.exec(`UPDATE sky_bosses SET max_hp=16560,hp=round(16560*.351),burst_stage=1,enraged=true WHERE id='${bossId}'`);
  const r=await act('attack',bossId,2);expect(r.boss.burst_stage).toBe(2);expect(r.boss.shield_until).toBeTruthy();
 });
 it('bốn chiêu chủ động được tạo tuần tự có vùng và thời điểm báo trước',async()=>{
  for(const [index,kind] of ['leap','volley','zone','nova'].entries()){
   await db.exec(`UPDATE sky_bosses SET attack_kind=NULL,attack_at=NULL,attack_seq=${index},next_attack_at=now()-interval '1 second' WHERE id='${bossId}'`);
   const r=await act('tick');expect(r.boss.attack.kind).toBe(kind);expect(Date.parse(r.boss.attack.at)).toBeGreaterThan(Date.parse(r.boss.server_now));expect(r.boss.attack.radius).toBeGreaterThan(0);
  }
 });
 it('một đợt Boss chỉ trừ máu một lần và rời vùng đỏ thì không mất HP',async()=>{
  await act('tick');
  await db.exec(`UPDATE sky_bosses SET attack_kind='zone',attack_seq=20,attack_at=now()-interval '1 second',attack_x=9,attack_y=25,attack_z=6,attack_radius=3.2,attack_resolved=false,next_attack_at=now()+interval '1 hour' WHERE id='${bossId}'`);
  const hit=await act('tick');expect(hit.player.hp).toBe(930);const again=await act('tick');expect(again.player.hp).toBe(930);
  await db.exec(`UPDATE sky_bosses SET attack_kind='zone',attack_seq=21,attack_at=now()-interval '1 second',attack_x=9,attack_y=25,attack_z=6,attack_radius=3.2,attack_resolved=false WHERE id='${bossId}'`);
  expect((await act('tick',null,1,one,14,25,6)).player.hp).toBe(930);
 });
 it('bot gây sát thương thật nhưng không thể tự kết liễu',async()=>{
  await db.exec(`UPDATE sky_bosses SET hp=50,max_hp=16560,last_bot_at=now()-interval '3 seconds' WHERE id='${bossId}'`);
  await act('tick');const b=await boss();expect(b.hp).toBeGreaterThan(0);expect(b.hp).toBeLessThan(50);expect(b.top_damage.some((d:any)=>d.is_bot&&d.damage>0)).toBe(true);
 });
 it('toàn bộ thưởng thuộc chủ sở hữu, không phải người đánh đòn cuối',async()=>{
  await db.exec(`INSERT INTO sky_boss_damage(boss_id,cycle,participant_key,user_id,display_name,damage) SELECT id,cycle,'user:${one}','${one}','Người Một',100 FROM sky_bosses WHERE id='${bossId}';UPDATE sky_bosses SET hp=5,max_hp=16560,owner_key='user:${one}',owner_name='Người Một',owner_damage=100 WHERE id='${bossId}'`);
  await user(two);await act('tick',null,1,two);
  await db.exec(`UPDATE sky_bosses SET hp=5,max_hp=21240,owner_key='user:${one}',owner_name='Người Một',owner_damage=100 WHERE id='${bossId}'`);
  const r=await act('attack',bossId,1,two);expect(r.damage).toBe(5);expect(r.loot).toBeNull();
  expect(await q<number>(`SELECT boss_kills::int r FROM sky_players WHERE user_id='${one}'`)).toBe(1);expect(await q<number>(`SELECT boss_kills::int r FROM sky_players WHERE user_id='${two}'`)).toBe(0);
  expect(await q<number>(`SELECT count(*)::int r FROM sky_items WHERE owner_id='${one}' AND item_key='giant-stone'`)).toBe(1);expect(await q<number>(`SELECT count(*)::int r FROM sky_items WHERE owner_id='${two}'`)).toBe(0);
 });
 it('người chơi không thể tự sửa HP hoặc điểm sát thương',async()=>{
  await db.exec('SET LOCAL ROLE authenticated');await expect(db.exec(`UPDATE sky_bosses SET hp=1`)).rejects.toThrow('permission denied');
  await db.exec('ROLLBACK');await db.exec('BEGIN');await db.exec('SET LOCAL ROLE authenticated');await expect(db.exec(`UPDATE sky_boss_damage SET damage=999999`)).rejects.toThrow('permission denied');
 });
});
