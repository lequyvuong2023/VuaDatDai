import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STAT_TYPES, addAttribute, removeAttribute, updateAttribute, calculateTotalStats, type EquipmentStat } from '@/lib/equipment-stats';
import { STAT_LABELS, statLines, type SkyItem } from '@/lib/sky-equipment';
import type { SkyReceipt } from '@/lib/sky-rpg';
export function EquipmentAttributeEditor({item,onSaved}:{item:SkyItem;onSaved:(receipt:SkyReceipt)=>void}) {
 const [lines,setLines]=useState<EquipmentStat[]>(()=>item.stats?.map(s=>({...s}))??[]);
 const save=useMutation({mutationFn:async()=>{
  const {data,error}=await supabase.rpc('sky_edit_attributes',{_item:item.id,_stats:lines.map(s=>({...s}))});
  if(error)throw error;return data as unknown as SkyReceipt;
 },onSuccess:r=>onSaved(r)});
 const preview=calculateTotalStats({},[{stats:lines}]);
 return <details className="sky-attribute-editor"><summary>Thuộc tính · Quản trị viên</summary>
  <p>Chỉ quản trị viên được sửa. Các dòng bên dưới thay thế toàn bộ thuộc tính món này.</p>
  <div className="sky-attribute-lines">{lines.map((s,index)=><div key={s.id} className="sky-attribute-row">
   <select aria-label={`Loại thuộc tính ${index+1}`} value={s.type} disabled={save.isPending} onChange={e=>setLines(old=>updateAttribute(old,s.id,{type:e.target.value as EquipmentStat['type']}))}>{STAT_TYPES.map(t=><option key={t} value={t}>{STAT_LABELS[t]?.label??t}</option>)}</select>
   <input aria-label={`Giá trị thuộc tính ${index+1}`} type="number" min={0} max={10000} step="any" value={s.value} disabled={save.isPending} onChange={e=>setLines(old=>updateAttribute(old,s.id,{value:e.target.valueAsNumber}))}/>
   <label><input aria-label={`Phần trăm thuộc tính ${index+1}`} type="checkbox" checked={!!s.isPercentage} disabled={save.isPending} onChange={e=>setLines(old=>updateAttribute(old,s.id,{isPercentage:e.target.checked}))}/>%</label>
   <button aria-label={`Xóa thuộc tính ${index+1}`} disabled={save.isPending} onClick={()=>setLines(old=>removeAttribute(old,s.id))}>×</button>
  </div>)}</div>
  <button disabled={save.isPending||lines.length>=20} onClick={()=>setLines(old=>addAttribute(old,{id:crypto.randomUUID(),type:'attack',value:0,isPercentage:false}))}>+ Add Attribute</button>
  <div className="sky-rolled-lines">{statLines(lines).map((line,index)=><b key={index}>{line}</b>)}</div>
  <small>Tổng riêng món: Công {preview.attack.toFixed(1)} · Thủ {preview.defense.toFixed(1)} · HP {preview.maxHp.toFixed(1)}</small>
  <small>Điểm phần trăm: dùng dòng thường cho tỷ lệ; tích % để nhân tương đối (gốc + cộng thẳng) × (1 + tổng %).</small>
  {save.error&&<p role="alert">{save.error.message}</p>}
  <button disabled={save.isPending||lines.some(s=>!Number.isFinite(s.value)||s.value<0||s.value>10000)} onClick={()=>save.mutate()}>{save.isPending?'Đang lưu…':'Lưu thuộc tính'}</button>
  {save.isSuccess&&<p role="status">Đã lưu thuộc tính</p>}
 </details>;
}
