import { describe,expect,it } from 'vitest';
import { arenaEntryPoint,bossDamageOf,bossResetRemaining,inBossArena } from '@/lib/sky-rpg';
const arena={x:9,y:25,z:6,radius:12,height:8};
describe('Đấu trường Boss phía người chơi',()=>{
 it('chỉ tính là trong đấu trường khi ở trong bán kính và độ cao',()=>{
  expect(inBossArena(arena,{x:9,y:25,z:6})).toBe(true);expect(inBossArena(arena,{x:-3,y:25,z:6})).toBe(true);
  expect(inBossArena(arena,{x:-4,y:25,z:6})).toBe(false);expect(inBossArena(arena,{x:9,y:0,z:6})).toBe(false);expect(inBossArena(undefined,{x:9,y:25,z:6})).toBe(false);
 });
 it('Boss tự hồi sau 10 giây kể từ đòn cuối, tạm dừng khi bật khiên',()=>{
  const t=Date.parse('2026-12-15T08:00:00Z');
  expect(bossResetRemaining({last_damage_at:new Date(t).toISOString()},t+4000)).toBe(6);
  expect(bossResetRemaining({last_damage_at:new Date(t).toISOString()},t+10000)).toBe(0);
  expect(bossResetRemaining({last_damage_at:null},t)).toBeNull();
  expect(bossResetRemaining({last_damage_at:new Date(t).toISOString(),shield_until:new Date(t+3000).toISOString()},t)).toBeNull();
 });
 it('người không còn trên bảng có sát thương bằng 0',()=>{
  const mob={damage_by_player:{'user:two':300}};expect(bossDamageOf(mob,'one')).toBe(0);expect(bossDamageOf(mob,'two')).toBe(300);
 });
 it('lối vào luôn nằm trong đấu trường',()=>{
  for(const mob of [{x:9,z:6},{x:9,z:17.9},{x:-2.9,z:6}])expect(inBossArena(arena,arenaEntryPoint(arena,mob))).toBe(true);
 });
});

import { bossFocus, monsterSkin } from '@/lib/sky-rpg';
describe('Boss nhìn về đâu',()=>{
 const base={x:9,z:6,attack:null,hunters:[{user_id:'b',name:'B',x:3,y:25,z:4,hp:10,level:1,class_id:'vagrant' as const}]};
 it('không nhắm ai thì không quay mặt theo ai',()=>{expect(bossFocus({...base,target_key:null},'a',{x:1,z:1})).toBeNull();});
 it('nhìn về chính người chơi khi máy chủ báo đang nhắm họ',()=>{expect(bossFocus({...base,target_key:'user:a'},'a',{x:1,z:2})).toEqual({x:1,z:2});});
 it('nhìn về thợ săn khác theo vị trí máy chủ gửi',()=>{expect(bossFocus({...base,target_key:'user:b'},'a',{x:1,z:2})).toEqual({x:3,z:4});});
 it('đang gồng chiêu thì nhìn về điểm sẽ đánh, trừ Sóng Xung Kích',()=>{
  const attack={seq:1,kind:'leap' as const,started_at:'',at:'',x:12,y:25,z:8,radius:3,resolved:false};
  expect(bossFocus({...base,target_key:'user:a',attack},'a',{x:1,z:2})).toEqual({x:12,z:8});
  expect(bossFocus({...base,target_key:'user:a',attack:{...attack,kind:'nova'}},'a',{x:1,z:2})).toEqual({x:1,z:2});
 });
 it('mỗi loài có bảng màu riêng, loài lạ dùng màu của họ hàng',()=>{
  expect(monsterSkin({id:'mushpang-2',kind:'mushpang',boss:false}).cap).not.toBe(monsterSkin({id:'mushpang-1',kind:'mushpang',boss:false}).cap);
  expect(monsterSkin({id:'new-bat',kind:'aibatt',boss:false})).toEqual(monsterSkin({id:'aibatt-1',kind:'aibatt',boss:false}));
 });
});
