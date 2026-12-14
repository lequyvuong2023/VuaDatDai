import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll,afterAll,describe,it,expect } from 'vitest';
let db:PGlite;const uid='00000000-0000-0000-0000-000000000001';
beforeAll(async()=>{db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;CREATE TABLE profiles(id uuid PRIMARY KEY);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN END $$;INSERT INTO profiles VALUES('${uid}');`);await db.exec(readFileSync('db/sky-rpg.sql','utf8'));await db.exec(`select set_config('request.jwt.claim.sub','${uid}',false);select sky_action('load');`);},30000);
afterAll(async()=>{await db.close();});
async function act(action:string,target:string|null=null,skill=1,x=-6,y=9,z=1,flying=false){const r=await db.query<{r:{player:{level:number;hp:number;weapon_plus:number;penya:number;class_id:string;monsters:{id:string;hp:number}[]};damage:number;event:string}}>('select sky_action($1,$2,$3,$4,$5,$6,$7) r',[action,target,skill,x,y,z,flying]);return r.rows[0]!.r;}
describe.sequential('Quy tắc nhập vai lưu trên máy chủ',()=>{
 it('cấp 1 chưa được chuyển nghề',async()=>{await expect(act('class','magician')).rejects.toThrow('cấp 5');});
 it('đánh đúng tầm, không thể trả thưởng lại cho quái đã chết',async()=>{await expect(act('attack','aibatt-1',1,0,0,0)).rejects.toThrow('Đến gần');await db.exec(`update sky_players set level=5 where user_id='${uid}'`);const r=await act('attack','aibatt-1',2);expect(r.player.monsters.find(m=>m.id==='aibatt-1')?.hp).toBe(0);expect(r.player.penya).toBe(90);await expect(act('attack','aibatt-1',1)).rejects.toThrow('còn sống');});
 it('chọn nghề một lần tại cấp 5',async()=>{expect((await act('class','magician')).player.class_id).toBe('magician');await expect(act('class','mercenary')).rejects.toThrow('đã chọn');});
 it('quái bay yêu cầu cưỡi ván',async()=>{await expect(act('attack','captain-aibatt',1,4,19,-6)).rejects.toThrow('ván bay');expect((await act('attack','captain-aibatt',1,4,19,-6,true)).damage).toBeGreaterThan(0);await expect(act('attack','captain-aibatt',1,4,19,-6,true)).rejects.toThrow('đang hồi');});
 it('nâng cấp trừ đúng Penya và chặn +11',async()=>{await expect(act('upgrade','weapon')).rejects.toThrow('Không đủ');await db.exec(`update sky_players set penya=1000 where user_id='${uid}'`);const r=await act('upgrade','weapon');expect(r.player.weapon_plus).toBe(1);expect(r.player.penya).toBe(880);await db.exec(`update sky_players set weapon_plus=10 where user_id='${uid}'`);await expect(act('upgrade','weapon')).rejects.toThrow('+10');});
 it('xác suất siêu hiếm đúng 0,001',async()=>{const r=await db.query<{a:boolean;b:boolean}>('select sky_mythic_roll(0.000999) a,sky_mythic_roll(0.001) b');expect(r.rows[0]).toEqual({a:true,b:false});});
 it('Boss có vòng báo trước, đánh trúng gây 65 HP và rơi đá rèn khi chết',async()=>{await db.exec(`update sky_players set last_tick=now()-interval '3 seconds',hp=280,cooldowns='{}' where user_id='${uid}'`);await act('tick',null,1,9,25,6);let r=await db.query<{m:{slam_at:string}}> (`select monsters->6 m from sky_players where user_id='${uid}'`);expect(r.rows[0]?.m.slam_at).toBeTruthy();await db.exec(`update sky_players set monsters=jsonb_set(monsters,'{6,slam_at}',to_jsonb((now()-interval '1 second')::text)),last_tick=now()-interval '3 seconds' where user_id='${uid}'`);expect((await act('tick',null,1,9,25,6)).player.hp).toBe(215);await db.exec(`update sky_players set monsters=jsonb_set(monsters,'{6,hp}','1'),cooldowns='{}' where user_id='${uid}'`);await act('attack','giant-mushpang',1,9,25,6);const items=await db.query<{item_key:string}>(`select item_key from sky_items where owner_id='${uid}'`);expect(items.rows.map(i=>i.item_key)).toContain('giant-stone');});
 it('né vòng Boss không mất máu và hồi sinh giữ trang bị',async()=>{
 await db.exec(`update sky_players set hp=200,monsters=jsonb_set(jsonb_set(monsters,'{6,hp}','1800'),'{6,slam_at}',to_jsonb((now()-interval '1 second')::text)),last_tick=now()-interval '3 seconds' where user_id='${uid}'`);
 expect((await act('tick',null,1,14,25,6)).player.hp).toBe(200);
 await db.exec(`update sky_players set hp=0 where user_id='${uid}'`);
 await expect(act('attack','aibatt-2')).rejects.toThrow('hồi sinh');
 const r=await act('revive');expect(r.player.hp).toBeGreaterThan(0);expect(r.player.weapon_plus).toBe(10);
 });
 it('ba nghề có thể chọn và rèn liên tục đến đúng +10',async()=>{
 await db.exec(`update sky_players set class_id='vagrant' where user_id='${uid}'`);expect((await act('class','mercenary')).player.class_id).toBe('mercenary');
 await db.exec(`update sky_players set class_id='vagrant' where user_id='${uid}'`);expect((await act('class','acrobat')).player.class_id).toBe('acrobat');
 await db.exec(`update sky_players set penya=100000,mount_plus=0 where user_id='${uid}'`);for(let i=1;i<=10;i++)expect((await act('upgrade','mount')).player).toMatchObject({mount_plus:i});
 await expect(act('upgrade','mount')).rejects.toThrow('+10');
 });
 it('người chơi không sửa tiền hay tự cấp đồ trực tiếp',async()=>{await db.exec('set role authenticated');await expect(db.exec(`update sky_players set penya=999999 where user_id='${uid}'`)).rejects.toThrow('permission denied');await expect(db.exec(`insert into sky_items(owner_id,item_key,name,rarity,source) values('${uid}','fake','Fake','mythic','fake')`)).rejects.toThrow('permission denied');await db.exec('reset role');});
});
