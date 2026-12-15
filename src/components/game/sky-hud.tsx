import { useEffect,useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { SKY_CLASSES,SKY_ISLANDS,SKY_SKILL_COOLDOWNS,flightSpeed,skyMaxHp,upgradeCost,xpForLevel } from '@/lib/sky-rpg';
import type { SkyController } from '@/hooks/use-sky-rpg';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { SkillArt } from './skill-art';
function SkillButton({sky,index,name}:{sky:SkyController;index:number;name:string}){
 const [now,setNow]=useState(0);
 useEffect(()=>{const t=setInterval(()=>setNow(performance.now()),100);return()=>clearInterval(t);},[]);
 const left=Math.max(0,(sky.nextSkill.current[index]??0)-now);
 const remaining=Math.min(1,left/(SKY_SKILL_COOLDOWNS[index]??800));
 return <div className="sky-skill-slot" data-skill={index}>
  <button className="sky-skill-button" title={name} aria-label={`Kỹ năng ${index+1}: ${name}`} disabled={sky.blocked||sky.busy||left>0} onClick={()=>sky.attack(index+1)} style={{'--skill-cooldown':`${remaining*360}deg`} as CSSProperties}>
   <SkillArt classId={sky.query.data?.class_id??'vagrant'} index={index}/>
   {left>0&&<span className="sky-skill-cooldown" aria-hidden="true"><strong>{(left/1000).toFixed(1)}</strong></span>}
   <b className="sky-skill-key">{index+1}</b>
  </button>
  <span className="sky-skill-name">{name}</span>
 </div>;
}
export function SkyHUD({sky,onClose}:{sky:SkyController;onClose:()=>void}){
 const p=sky.query.data;
 const bag=useQuery({queryKey:['skyBag',p?.revision],enabled:sky.enabled&&sky.panel==='bag',queryFn:async()=>{const {data,error}=await supabase.from('sky_items').select('id,name,rarity,source').order('acquired_at',{ascending:false}).limit(80);if(error)throw error;return data;}});
 if(!sky.enabled)return null;
 if(!p)return <div className="sky-loading"><p>{sky.query.error?'Không tải được tiến trình':'Đang mở Thiên Mạch…'}</p><Button onClick={()=>void sky.query.refetch()}>Thử lại</Button><Button onClick={onClose}>Về đời thường</Button></div>;
 const cls=SKY_CLASSES.find(c=>c.id===p.class_id)??SKY_CLASSES[0]!;
 const selected=p.monsters.find(m=>m.id===sky.target);
 return <div className="sky-hud" data-testid="sky-hud">
  <div className="sky-player-card"><span className="sky-eyebrow">THIÊN MẠCH · PHIÊU LƯU</span><strong>Cấp {p.level} · {cls.name}</strong><label>HP {p.hp}/{skyMaxHp(p.level,p.class_id)}<progress value={p.hp} max={skyMaxHp(p.level,p.class_id)}/></label><label>EXP {p.xp}/{xpForLevel(p.level)}<progress value={p.xp} max={xpForLevel(p.level)}/></label><span>◈ {p.penya.toLocaleString('vi-VN')} Penya · Kiếm +{p.weapon_plus}</span></div>
  <div className="sky-toolbar"><button onClick={()=>sky.setMuted(!sky.muted)} aria-label={sky.muted?'Bật âm thanh nhập vai':'Tắt âm thanh nhập vai'}>{sky.muted?'🔇':'🔊'}</button><button onClick={()=>sky.setPanel('bag')}>Túi đồ</button><button onClick={()=>sky.setPanel('upgrade')}>Lò rèn · U</button><button onClick={()=>sky.setPanel('class')}>Chuyển nghề</button><button onClick={onClose}>Về đời thường</button></div>
  <div className="sky-quest"><strong>Mầm cây giữa tầng mây</strong><p>{p.class_id==='vagrant'?`Hạ quái trên Đảo Mầm Sống, đạt cấp 5 để chọn nghề. Đã hạ ${p.kills} quái.`:p.boss_kills===0?'Bay qua Đảo Gió, luyện trang bị và tìm Giant Mushpang. Né vòng đỏ trước cú đập!':`Đã hạ ${p.boss_kills} Giant. Thu đá rèn và săn Thần Kiếm Thiên Mạch.`}</p><span data-testid="sky-location">{sky.flying?'Đang bay':'Đi bộ'} · Cao {sky.location.y.toFixed(1)}m · WASD / joystick · F bay · E↑ Q↓</span></div>
  <div className="sky-destinations">{SKY_ISLANDS.map(i=><button key={i.name} onClick={()=>sky.go(i.x,i.y,i.z)}>↗ {i.name}</button>)}</div>
  <div className="sky-target-list"><label htmlFor="sky-target">Mục tiêu</label><select id="sky-target" value={sky.target??''} onChange={e=>sky.setTarget(e.target.value||null)}><option value="">Chọn quái</option>{p.monsters.map(m=><option key={m.id} value={m.id} disabled={m.hp<=0}>{m.name} · Lv{m.level}{m.hp<=0?' · hồi sinh':''}</option>)}</select>{selected&&<><strong>{selected.name}</strong><progress value={selected.hp} max={selected.max_hp}/><span>{selected.hp}/{selected.max_hp} HP{selected.airborne?' · Quái trên không':''}</span><button onClick={()=>sky.go(selected.x,selected.y,selected.z+1.4)}>Bay đến mục tiêu</button></>}</div>
  {sky.receipt?.event&&<div key={sky.receipt.at} className="sky-event" role="status">{sky.receipt.event}</div>}
  <div className="sky-flight-controls"><button onClick={sky.fly}>{sky.flying?'Hạ ván · F':'Bay · F'}</button>{sky.flying&&<><button aria-label="Bay lên" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);sky.vertical.current=1;}} onPointerUp={()=>{sky.vertical.current=0;}} onPointerCancel={()=>{sky.vertical.current=0;}}>▲</button><button aria-label="Bay xuống" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);sky.vertical.current=-1;}} onPointerUp={()=>{sky.vertical.current=0;}} onPointerCancel={()=>{sky.vertical.current=0;}}>▼</button></>}</div>
  <div className="sky-skills">{cls.skills.map((s,i)=><SkillButton key={s} sky={sky} index={i} name={s}/>)}</div>
  {p.hp<=0&&<div className="sky-modal-shade"><div className="sky-modal" role="dialog" aria-label="Hồi sinh"><h2>Bạn đã gục ngã</h2><p>Giữ nguyên EXP, Penya và trang bị. Trở lại Quảng trường để hồi phục.</p><Button disabled={sky.busy} onClick={()=>void sky.act('revive')}>Hồi sinh tại Quảng trường</Button></div></div>}
  {sky.panel&&<div className="sky-modal-shade" onClick={()=>sky.setPanel(null)}><div className="sky-modal" role="dialog" aria-label={sky.panel==='class'?'Chuyển nghề':sky.panel==='upgrade'?'Lò rèn Thiên Mạch':'Túi đồ phiêu lưu'} onClick={e=>e.stopPropagation()}><button className="sky-modal-close" aria-label="Đóng bảng phiêu lưu" onClick={()=>sky.setPanel(null)}>✕</button>
   {sky.panel==='class'&&<><span className="sky-eyebrow">BẢN SẮC NGHỀ NGHIỆP</span><h2>Chọn con đường của bạn</h2><p>{p.level<5?'Đạt cấp 5 để chọn nghề.':p.class_id!=='vagrant'?`Bạn đã là ${cls.name}.`:'Chọn một nghề; vũ khí và bốn kỹ năng đổi ngay.'}</p><div className="sky-class-grid">{SKY_CLASSES.filter(c=>c.id!=='vagrant').map(c=><button key={c.id} disabled={p.level<5||p.class_id!=='vagrant'||sky.busy} onClick={()=>void sky.act('class',c.id)}><span>{c.icon}</span><h3>{c.name}</h3><p>{c.identity}</p><small>{c.skills.join(' · ')}</small></button>)}</div></>}
   {sky.panel==='upgrade'&&<><span className="sky-eyebrow">LÒ RÈN THIÊN MẠCH</span><h2>Rèn sức mạnh, chạm tầng mây</h2><p>{p.penya.toLocaleString('vi-VN')} Penya · Nâng chắc chắn, không vỡ đồ trong bản đầu.</p>{(['weapon','mount'] as const).map(k=>{const plus=k==='weapon'?p.weapon_plus:p.mount_plus;return <div className="sky-upgrade-row" key={k}><div><h3>{k==='weapon'?'Vũ khí':'Ván bay'} +{plus}</h3><p>{k==='weapon'?'Hào quang: +3 lam · +6 tím · +10 vàng':`Tốc bay ${flightSpeed(plus).toFixed(1)} m/s → ${flightSpeed(plus+1).toFixed(1)} m/s`}</p><small>{plus<10?`${upgradeCost(plus).toLocaleString('vi-VN')} Penya → +${plus+1}`:'Đã đạt cấp tối đa'}</small></div><Button disabled={plus>=10||p.penya<upgradeCost(plus)||sky.busy} onClick={()=>void sky.act('upgrade',k)}>Nâng {k==='weapon'?'vũ khí':'ván bay'}</Button></div>;})}</>}
   {sky.panel==='bag'&&<><h2>Túi đồ phiêu lưu</h2><p>Đồ siêu hiếm có xác suất 0,1% mỗi lượt hạ quái hợp lệ. Không bảo đảm sau 1.000 lượt.</p>{bag.isPending?<p>Đang tải túi đồ…</p>:bag.error?<p>Không tải được túi đồ. Hãy mở lại.</p>:bag.data?.length?bag.data.map(i=><div className="sky-bag-item" key={i.id}><strong>{i.rarity==='mythic'?'✦':'◆'} {i.name}</strong><small>{i.rarity==='mythic'?'Thần thoại':'Hiếm'} · #{i.id.slice(0,8)}</small></div>):<p>Chưa có vật phẩm. Giant Mushpang luôn rơi Đá Rèn Cự Nhân.</p>}<p>Giao dịch với người chơi và dùng đá rèn mở rộng ở Phần 2.</p></>}
  </div></div>}
 </div>;
}
