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
