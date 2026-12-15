import {expect,it} from 'vitest';
import {calculateTotalStats,addAttribute,removeAttribute,updateAttribute,type EquipmentStat} from '@/lib/equipment-stats';
it('sums flats then additive percentages for multiple equipped items',()=>{
 const base=Object.freeze({attack:100,defense:40,crit:15,maxHp:200,speed:5});
 const items=[{stats:[{id:'a',type:'attack',value:20},{id:'b',type:'attack',value:10,isPercentage:true},{id:'c',type:'maxHp',value:50}]},{stats:[{id:'d',type:'attack',value:20,isPercentage:true},{id:'e',type:'maxHp',value:20,isPercentage:true},{id:'f',type:'speed',value:10,isPercentage:true}]}] as const;
 const result=calculateTotalStats(base,items);
 expect(result.attack).toBe(156);expect(result.maxHp).toBe(300);expect(result.speed).toBe(5.5);expect(result.crit).toBe(15);
 expect(calculateTotalStats(base,[]).attack).toBe(100);expect(items[0].stats[0].value).toBe(20);expect(base.attack).toBe(100);
});
it('handles multiple crit lines without compounded percentage bonuses',()=>{
 expect(calculateTotalStats({crit:10},[{stats:[{id:'1',type:'crit',value:5},{id:'2',type:'crit',value:10,isPercentage:true},{id:'3',type:'crit',value:20,isPercentage:true}]}]).crit).toBe(19.5);
});
it('adding editing and deleting lines never mutates caller arrays or objects',()=>{
 const line=Object.freeze({id:'a',type:'attack' as const,value:15});const original=Object.freeze([line]);
 const added=addAttribute(original,{id:'b',type:'defense',value:10});const edited=updateAttribute(added,'a',{value:30});const removed=removeAttribute(edited,'b');
 expect(original).toEqual([line]);expect(added[0]!.value).toBe(15);expect(removed).toEqual([{id:'a',type:'attack',value:30}]);
});
it('invalid numeric values cannot corrupt live stats',()=>{
 const stats:EquipmentStat[]=[{id:'bad',type:'speed',value:NaN},{id:'bad2',type:'attack',value:Infinity}];
 expect(calculateTotalStats({attack:10,speed:5},[{stats}]).attack).toBe(10);expect(calculateTotalStats({attack:10,speed:5},[{stats}]).speed).toBe(5);
});
