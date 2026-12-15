import { expect,it } from 'vitest';
import {skyControl} from '@/lib/sky-rpg';
import {meetsLevel,statLines} from '@/lib/sky-equipment';
it('stun stops movement, slow halves speed and expiry restores it',()=>{
 const until=new Date(2000).toISOString();
 expect(skyControl({control_kind:'stun',control_until:until},1000)).toEqual({stunned:true,slow:false,speed:0});
 expect(skyControl({control_kind:'slow',control_until:until},1000)).toEqual({stunned:false,slow:true,speed:0.5});
 expect(skyControl({control_kind:'stun',control_until:until},2000).speed).toBe(1);
});
it('wearing level 20 gear requires level 20',()=>{
 const c={item_key:'cancer-armor',name:'Giáp Cự Giải',slot:'armor',class_id:'any',rarity:'rare',attack:0,description:'',req_level:20} as const;
 expect(meetsLevel(c,19)).toBe(false);expect(meetsLevel(c,20)).toBe(true);
});
it('crit and immunity lines use their stored percentages',()=>{
 expect(statLines({crit:3,resist:20})).toEqual(['+3% Bạo kích','+20% Kháng hiệu ứng']);
});
