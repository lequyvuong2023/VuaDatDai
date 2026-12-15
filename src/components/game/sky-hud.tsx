import { useEffect,useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { SKY_CLASSES,SKY_ISLANDS,SKY_SKILL_COOLDOWNS,skyMaxHp,skyPlayerMaxHp,skyControl,skyRespawnRemaining,xpForLevel,arenaEntryPoint,bossResetRemaining,type SkyMob } from '@/lib/sky-rpg';
import type { SkyController } from '@/hooks/use-sky-rpg';
import { SkillArt } from './skill-art';
import { SkyWorkbench } from './sky-workbench';
import type { Look } from '@/lib/fashion';
function SkillButton({sky,index,name}:{sky:SkyController;index:number;name:string}){
 const [now,setNow]=useState(0);
 useEffect(()=>{const t=setInterval(()=>setNow(performance.now()),100);return()=>clearInterval(t);},[]);
 const left=Math.max(0,(sky.nextSkill.current[index]??0)-now);
 const remaining=Math.min(1,left/(SKY_SKILL_COOLDOWNS[index]??800));
 const stunned=skyControl(sky.query.data,Date.now()+sky.clockOffset).stunned;
 return <div className="sky-skill-slot" data-skill={index}>
  <button className="sky-skill-button" title={name} aria-label={`Kỹ năng ${index+1}: ${name}`} disabled={sky.blocked||sky.busy||stunned||left>0} onClick={()=>sky.attack(index+1)} style={{'--skill-cooldown':`${remaining*360}deg`} as CSSProperties}>
   <SkillArt classId={sky.query.data?.class_id??'vagrant'} index={index}/>
   {left>0&&<span className="sky-skill-cooldown" aria-hidden="true"><strong>{(left/1000).toFixed(1)}</strong></span>}
   <b className="sky-skill-key">{index+1}</b>
  </button>
  <span className="sky-skill-name">{name}</span>
 </div>;
}
function BossDetails({mob,sky}:{mob:SkyMob;sky:SkyController}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),100);return()=>clearInterval(t);},[]);
 const serverNow=now+sky.clockOffset,shield=mob.shield_until?Math.max(0,Date.parse(mob.shield_until)-serverNow):0;
 const resetIn=mob.hp>0?bossResetRemaining(mob,serverNow):null;
 return <>
  <strong>♛ {mob.name}{mob.enraged?' · CUỒNG NỘ':''}</strong><progress value={mob.hp} max={mob.max_hp}/>
  <span>{mob.hp.toLocaleString('vi-VN')}/{mob.max_hp.toLocaleString('vi-VN')} HP · {mob.participants??0} người/bot</span>
  {shield>0?<div className="sky-boss-shield-status">◈ BẤT TỬ · PHẢN 55–85% · {(shield/1000).toFixed(1)}s</div>:mob.enraged?<div className="sky-boss-enraged">🔥 Nhanh và đau hơn · hồi chiêu ngắn</div>:null}
  {mob.hp>0&&<div className="sky-boss-arena" data-inside={sky.inArena} role="status">{sky.inArena?<>◎ Trong Đấu trường · Sát thương của bạn: <b>{sky.myBossDamage.toLocaleString('vi-VN')}</b></>:<>⛔ Ngoài Đấu trường — vào để gây sát thương</>}{resetIn!==null&&resetIn<=5&&<small> · Boss hồi đầy sau {resetIn}s nếu không ai đánh</small>}</div>}
  {mob.hp>0&&mob.target_name&&<div className="sky-boss-hunt" data-me={mob.target_key===`user:${sky.user}`} data-frenzy={!!mob.frenzy} role="status">{mob.frenzy?'☠ CUỒNG SÁT · săn người yếu máu nhất: ':'🎯 Boss đang nhắm: '}<b>{mob.target_key===`user:${sky.user}`?'BẠN':mob.target_name}</b></div>}
  {mob.owner_name&&<div className="sky-boss-owner" aria-live="polite">👑 Đang sở hữu Boss: <b>{mob.owner_name}</b> ({(mob.owner_damage??0).toLocaleString('vi-VN')})</div>}
  {!!mob.top_damage?.length&&<ol className="sky-boss-top">{mob.top_damage.map((d,i)=><li key={d.key}><span>{i+1}. {d.name}</span><b>{d.damage.toLocaleString('vi-VN')}</b></li>)}</ol>}
  <div className="sky-boss-pk"><strong>⚔ PK TỰ ĐỘNG</strong><div className="sky-boss-hunters">{(mob.hunters??[]).filter(h=>h.user_id!==sky.user).map(h=><button key={h.user_id} disabled={h.hp<=0} aria-pressed={sky.pkTarget===h.user_id} onClick={()=>{sky.setTarget(mob.id);sky.setPkTarget(sky.pkTarget===h.user_id?null:h.user_id);}}><span>⚔ {h.name} · Cấp {h.level}</span><b>{h.hp>0?`${h.hp} HP`:'Đã gục'}</b></button>)}</div>{sky.pkTarget&&<small>Đang khóa mục tiêu PK — chạm lại tên để chỉ đánh Boss</small>}</div>
  {!sky.inArena&&mob.arena&&<button onClick={()=>{const p=arenaEntryPoint(mob.arena!,mob);sky.go(p.x,p.y,p.z);}}>Vào Đấu trường Boss</button>}
 </>;
}
function RespawnDialog({sky}:{sky:SkyController}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),100);return()=>clearInterval(timer);},[]);
 const downed=sky.query.data?.downed_at??new Date(now-3000).toISOString(),remaining=skyRespawnRemaining(downed,now);
 return <div className="sky-modal-shade"><div className="sky-modal" role="dialog" aria-label="Hồi sinh"><h2>Bạn đã gục ngã</h2><p>Giữ nguyên EXP, Penya và trang bị. Tự hồi sinh tại Quảng trường sau <strong>{remaining} giây</strong>.</p><Button disabled={sky.busy||remaining>0} onClick={()=>void sky.act('revive')}>{remaining>0?`Hồi sinh sau ${remaining}s`:'Hồi sinh tại Quảng trường'}</Button></div></div>;
}
export function SkyHUD({sky,look,onClose}:{sky:SkyController;look:Look;onClose:()=>void}){
 const p=sky.query.data;

 if(!sky.enabled)return null;
 if(!p)return <div className="sky-loading"><p>{sky.query.error?'Không tải được tiến trình':'Đang mở Thiên Mạch…'}</p><Button onClick={()=>void sky.query.refetch()}>Thử lại</Button><Button onClick={onClose}>Về đời thường</Button></div>;
 const cls=SKY_CLASSES.find(c=>c.id===p.class_id)??SKY_CLASSES[0]!;
 const selected=sky.monsters.find(m=>m.id===sky.target);
 return <div className="sky-hud" data-testid="sky-hud">
  <div className="sky-player-card"><span className="sky-eyebrow">THIÊN MẠCH · PHIÊU LƯU</span><strong>Cấp {p.level} · {cls.name}</strong><label>HP {p.hp}/{skyPlayerMaxHp(p)}<progress value={p.hp} max={skyPlayerMaxHp(p)}/></label><label>EXP {p.xp}/{xpForLevel(p.level)}<progress value={p.xp} max={xpForLevel(p.level)}/></label><span>◈ {p.penya.toLocaleString('vi-VN')} Penya · Vũ khí +{p.weapon_plus}</span></div>
  <div className="sky-toolbar"><button onClick={()=>sky.setMuted(!sky.muted)} aria-label={sky.muted?'Bật âm thanh nhập vai':'Tắt âm thanh nhập vai'}>{sky.muted?'🔇':'🔊'}</button><button onClick={()=>sky.setPanel('bag')}>Túi đồ</button><button onClick={()=>sky.setPanel('upgrade')}>Lò rèn · U</button><button onClick={()=>sky.setPanel('class')}>Chuyển nghề</button><button onClick={onClose}>Về đời thường</button></div>
  <div className="sky-quest"><strong>Mầm cây giữa tầng mây</strong><p>{p.class_id==='vagrant'?`Hạ quái trên Đảo Mầm Sống, đạt cấp 5 để chọn nghề. Đã hạ ${p.kills} quái.`:p.boss_kills===0?'Bay qua Đảo Gió, luyện trang bị và tìm Giant Mushpang. Né vòng đỏ trước cú đập!':`Đã hạ ${p.boss_kills} Giant. Thu đá rèn và săn Thần Kiếm Thiên Mạch.`}</p><span data-testid="sky-location">{sky.flying?'Đang bay':'Đi bộ'} · Cao {sky.location.y.toFixed(1)}m · WASD / joystick · F bay · E↑ Q↓</span></div>
  <div className="sky-destinations">{SKY_ISLANDS.map(i=><button key={i.name} onClick={()=>sky.go(i.x,i.y,i.z)}>↗ {i.name}</button>)}</div>
  <div className={`sky-target-list ${selected?.boss?'sky-boss-card':''}`}><label htmlFor="sky-target">Mục tiêu</label><select id="sky-target" value={sky.target??''} onChange={e=>sky.setTarget(e.target.value||null)}><option value="">Chọn quái</option>{sky.monsters.map(m=><option key={m.id} value={m.id} disabled={m.hp<=0}>{m.name} · Lv{m.level}{m.hp<=0?' · hồi sinh':''}</option>)}</select>{selected&&(selected.boss?<BossDetails mob={selected} sky={sky}/>:<><strong>{selected.name}</strong><progress value={selected.hp} max={selected.max_hp}/><span>{selected.hp}/{selected.max_hp} HP{selected.airborne?' · Quái trên không':''}</span><button onClick={()=>sky.go(selected.x,selected.y,selected.z+1.4)}>Bay đến mục tiêu</button></>)}</div>
  {sky.receipt?.event&&<div key={sky.receipt.at} className="sky-event" role="status">{sky.receipt.event}</div>}
  {!!sky.receipt?.reflected&&<div key={`reflect-${sky.receipt.at}`} className="sky-reflected" role="status">-{sky.receipt.reflected} PHẢN{sky.receipt.reflect_ratio?` · ${sky.receipt.reflect_ratio}%`:''}</div>}
  {!!sky.receipt?.pk_taken&&<div key={`pk-${sky.receipt.at}`} className="sky-pk-taken" role="status">⚔ -{sky.receipt.pk_taken} HP · ĐANG BỊ PK</div>}
  <div className="sky-flight-controls"><button onClick={sky.fly}>{sky.flying?'Hạ ván · F':'Bay · F'}</button>{sky.flying&&<><button aria-label="Bay lên" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);sky.vertical.current=1;}} onPointerUp={()=>{sky.vertical.current=0;}} onPointerCancel={()=>{sky.vertical.current=0;}}>▲</button><button aria-label="Bay xuống" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);sky.vertical.current=-1;}} onPointerUp={()=>{sky.vertical.current=0;}} onPointerCancel={()=>{sky.vertical.current=0;}}>▼</button></>}</div>
  <div className="sky-skills">{cls.skills.map((s,i)=><SkillButton key={s} sky={sky} index={i} name={s}/>)}</div>
  {p.hp<=0&&<RespawnDialog sky={sky}/>}
  {(sky.panel==='bag'||sky.panel==='upgrade')&&<SkyWorkbench sky={sky} look={look}/>}
  {sky.panel==='class'&&<div className="sky-modal-shade" onClick={()=>sky.setPanel(null)}><div className="sky-modal" role="dialog" aria-label="Chuyển nghề" onClick={e=>e.stopPropagation()}><button className="sky-modal-close" aria-label="Đóng bảng phiêu lưu" onClick={()=>sky.setPanel(null)}>✕</button>
   {sky.panel==='class'&&<><span className="sky-eyebrow">BẢN SẮC NGHỀ NGHIỆP</span><h2>Chọn con đường của bạn</h2><p>{p.level<5?'Đạt cấp 5 để chọn nghề.':p.class_id!=='vagrant'?`Bạn đã là ${cls.name}.`:'Chọn một nghề; vũ khí và bốn kỹ năng đổi ngay.'}</p><div className="sky-class-grid">{SKY_CLASSES.filter(c=>c.id!=='vagrant').map(c=><button key={c.id} disabled={p.level<5||p.class_id!=='vagrant'||sky.busy} onClick={()=>void sky.act('class',c.id)}><span>{c.icon}</span><h3>{c.name}</h3><p>{c.identity}</p><small>{c.skills.join(' · ')}</small></button>)}</div></>}

  </div></div>}
 </div>;
}
