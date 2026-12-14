import { describe,expect,it } from 'vitest';
import { canHit,skyFrameDelta,flightSpeed,islandFloor,mythicRoll,upgradeCost,weaponAura,xpForLevel,type SkyMob } from '@/lib/sky-rpg';
describe('Nhập vai đảo bay',()=>{
 it('bay theo thời gian thực ở 5 và 60 khung hình/giây',()=>{expect(5*skyFrameDelta(1/5)*flightSpeed(0)).toBeCloseTo(60*skyFrameDelta(1/60)*flightSpeed(0));expect(skyFrameDelta(10)).toBe(0.25);});
 it('xác suất 0,001 tức 0,1%, không phải phần trăm 0,001',()=>{expect(mythicRoll(0.00099)).toBe(true);expect(mythicRoll(0.001)).toBe(false);expect(mythicRoll(-1)).toBe(false);});
 it('hào quang đúng các mốc +3, +6, +10',()=>{expect([2,3,6,10].map(weaponAura)).toEqual([null,'blue','purple','gold']);});
 it('nâng ván tăng tốc, giới hạn +10',()=>{expect(flightSpeed(10)).toBeCloseTo(9.9);expect(flightSpeed(0)).toBe(5.5);expect(flightSpeed(11)).toBe(flightSpeed(10));});
 it('chỉ đứng trên đảo khi đã bay đủ cao',()=>{expect(islandFloor(-6,1,8)).toBe(0);expect(islandFloor(-6,1,10)).toBe(9);expect(islandFloor(17,17,30)).toBe(0);});
 it('quái bay chỉ đánh khi cưỡi ván và trong tầm 3D',()=>{const mob:SkyMob={id:'a',name:'A',kind:'aibatt',x:0,y:19,z:0,level:6,max_hp:100,hp:100,airborne:true,boss:false};expect(canHit('magician',{x:0,y:19,z:0,flying:false},mob)).toBe(false);expect(canHit('magician',{x:0,y:19,z:0,flying:true},mob)).toBe(true);expect(canHit('mercenary',{x:0,y:0,z:0,flying:true},mob)).toBe(false);});
 it('chi phí và EXP tăng theo cấp',()=>{expect(upgradeCost(0)).toBe(120);expect(upgradeCost(9)).toBe(12000);expect(xpForLevel(5)).toBe(400);});
});
