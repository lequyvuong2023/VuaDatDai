import { useCallback,useEffect,useRef,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BOSS_ARENA_BLOCKED,SKY_SKILL_COOLDOWNS,bossDamageOf,inBossArena,skyControl,type SkyMob,type SkyPose,type SkyReceipt,type SkyState } from '@/lib/sky-rpg';
import { SkyAudio } from '@/lib/sky-audio';
export function useSkyRpg(user:string,enabled:boolean) {
 const qc=useQueryClient();const key=['skyPlayer',user];
 const query=useQuery({queryKey:key,enabled,queryFn:async()=>{const {data,error}=await supabase.rpc('sky_action',{_action:'load'});if(error)throw error;return (data as unknown as SkyReceipt).player;},staleTime:30000});
 const worn=useQuery({queryKey:['skyWear',user],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from('sky_players').select('class_id,weapon_plus,mount_plus,equipped_weapon_key,equipped_outfit_key,gear_stats').eq('user_id',user).maybeSingle();if(error)throw error;return data ? {...data,gear_stats:data.gear_stats as import("@/lib/sky-equipment").GearStats} : null;},staleTime:30000});
 const bossQuery=useQuery({queryKey:['skyBoss',user],enabled,queryFn:async()=>{const {data,error}=await supabase.rpc('sky_boss_view',{_id:'giant-mushpang'});if(error)throw error;return data as unknown as SkyMob;},staleTime:500});
 const bossRefreshTimer=useRef<ReturnType<typeof setTimeout>|null>(null),previousOwner=useRef<string|null>(null),previousDamage=useRef(0),bossRef=useRef<SkyMob|null>(null);
 const player=useRef<SkyState|null>(null);player.current=query.data??null;
 const pose=useRef<SkyPose>({x:0.8,y:0,z:-1.8,flying:false});
 const navigation=useRef<SkyPose|null>(null),vertical=useRef(0);
 const [flying,setFlying]=useState(false),[panel,setPanel]=useState<'class'|'upgrade'|'bag'|null>(null);
 const [target,setTarget]=useState<string|null>(null),[pkTarget,setPkTarget]=useState<string|null>(null),[busy,setBusy]=useState(false),[muted,setMuted]=useState(false);
 const [receipt,setReceipt]=useState<(SkyReceipt&{at:number})|null>(null),[location,setLocation]=useState<SkyPose>(pose.current);
 const nextSkill=useRef([0,0,0,0]);const busyRef=useRef(false),audio=useRef<SkyAudio|null>(null);
 const blocked=!!panel||!enabled||!query.data||query.data.hp<=0;
 const pendingAction=useRef<{action:string;target?:string;skill:number}|null>(null);
 const acceptReceipt=useCallback((r:SkyReceipt)=>{qc.setQueryData<SkyState>(['skyPlayer',user],old=>old&&old.revision>r.player.revision?old:r.player);if(r.boss)qc.setQueryData(['skyBoss',user],r.boss);setReceipt({...r,at:performance.now()});void qc.invalidateQueries({queryKey:['skyInventory',user]});void qc.invalidateQueries({queryKey:['skyWear',user]});},[qc,user]);
 const act=useCallback(async(action:string,to?:string,skill=1)=>{
  if(busyRef.current){if(action==='attack'||action==='pk'||action==='revive')pendingAction.current={action,...(to?{target:to}:{}),skill};return;}busyRef.current=true;if(action!=='tick')setBusy(true);
  try {
   const p=pose.current;
   const {data,error}=action==='pk'
    ?await supabase.rpc('sky_pk_attack',{_victim:to??'',_skill:skill,_x:p.x,_y:p.y,_z:p.z,_flying:p.flying})
    :await supabase.rpc('sky_action',{_action:action,...(to?{_target:to}:{}),_skill:skill,_x:p.x,_y:p.y,_z:p.z,_flying:p.flying});
   if(error)throw error;
   const r=data as unknown as SkyReceipt;qc.setQueryData<SkyState>(['skyPlayer',user],old=>old&&old.revision>r.player.revision?old:r.player);if(r.boss)qc.setQueryData(['skyBoss',user],r.boss);
   if(action!=='tick'||r.event){setReceipt({...r,at:performance.now()});}
   audio.current??=new SkyAudio();
   if(!muted){if(r.event?.startsWith('Lên cấp'))audio.current.play('level');else if(action==='attack'||action==='pk')audio.current.play(skill===4?'cast':r.player.class_id==='magician'?'cast':'slash');if(r.loot)audio.current.play('coin');}
   if(action==='class')setPanel(null);
   if(action==='revive'){navigation.current={x:0.8,y:0,z:-1.8,flying:false};setFlying(false);}
   if(action==='attack'&&r.damage)void qc.invalidateQueries({queryKey:['skyInventory',user]});
   if(r.loot)toast.success(`Nhặt được ${r.loot}!`);
   if(action==='upgrade'||action==='class')toast.success(r.event??'Thành công');
   return r;
  }catch(e){if(action!=='tick')toast.error(e instanceof Error?e.message:(e as {message?:string}).message??'Không thực hiện được');return undefined;}
  finally{busyRef.current=false;setBusy(false);const queued=pendingAction.current;pendingAction.current=null;if(queued)queueMicrotask(()=>{if(queued.action==='revive'&&(player.current?.hp??0)>0)return;void act(queued.action,queued.target,queued.skill);});}
 },[user,qc,muted]);
 const attack=useCallback((skill:number)=>{const now=performance.now();if(blocked||skyControl(player.current,Date.now()).stunned||now<(nextSkill.current[skill-1]??0))return;if(skill!==4&&!pkTarget&&!target){toast('Chạm quái hoặc chọn thợ săn PK trước');return;}const arenaBoss=bossRef.current;if(skill!==4&&!pkTarget&&arenaBoss&&target===arenaBoss.id&&arenaBoss.arena&&!inBossArena(arenaBoss.arena,pose.current)){toast.warning(BOSS_ARENA_BLOCKED);return;}nextSkill.current[skill-1]=now+(SKY_SKILL_COOLDOWNS[skill-1]??800);if(pkTarget&&skill!==4)void act('pk',pkTarget,skill);else void act('attack',target??undefined,skill);},[act,blocked,target,pkTarget]);
 const fly=useCallback(()=>{if(blocked)return;setFlying(v=>!v);navigation.current=null;},[blocked]);
 const go=useCallback((x:number,y:number,z:number)=>{if(blocked)return;setFlying(true);navigation.current={x,y:y+0.4,z,flying:true};},[blocked]);
 useEffect(()=>{if(!enabled){setPanel(null);setPkTarget(null);setFlying(false);navigation.current=null;vertical.current=0;}},[enabled]);
 useEffect(()=>{if(!enabled)return;const t=setInterval(()=>{setLocation({...pose.current});if(!blocked)void act('tick');},1200);return()=>clearInterval(t);},[enabled,act,blocked]);
 useEffect(()=>{if(!enabled)return;const channel=supabase.channel(`sky-boss-${user}-${Math.random().toString(36).slice(2)}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'sky_bosses',filter:'id=eq.giant-mushpang'},()=>{if(bossRefreshTimer.current)return;bossRefreshTimer.current=setTimeout(()=>{bossRefreshTimer.current=null;void qc.invalidateQueries({queryKey:['skyBoss',user]});},180);}).subscribe();return()=>{if(bossRefreshTimer.current)clearTimeout(bossRefreshTimer.current);bossRefreshTimer.current=null;void supabase.removeChannel(channel);};},[enabled,qc,user]);
 useEffect(()=>{if(!enabled)return;const channel=supabase.channel(`sky-pk-${user}-${Math.random().toString(36).slice(2)}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'sky_pk_events',filter:`victim_id=eq.${user}`},payload=>{const hit=payload.new as {damage:number;victim_hp:number;attacker_name:string};const current=player.current;if(!current)return;const next={...current,hp:hit.victim_hp,revision:current.revision+1};qc.setQueryData(['skyPlayer',user],next);setReceipt({player:next,pk_taken:hit.damage,event:`⚔ ${hit.attacker_name} đánh bạn · -${hit.damage} HP`,at:performance.now()});void qc.invalidateQueries({queryKey:['skyBoss',user]});}).subscribe();return()=>{void supabase.removeChannel(channel);};},[enabled,qc,user]);
 // Returning to the lobby clears only this player's Boss damage, without waiting for silence.
 useEffect(()=>{if(!enabled||!user)return;return()=>{previousDamage.current=0;void Promise.resolve(supabase.rpc('sky_boss_leave',{})).then(()=>{},()=>{});};},[enabled,user]);
 const myBossDamage=bossDamageOf(bossQuery.data,user);
 useEffect(()=>{if(previousDamage.current>0&&myBossDamage===0&&enabled&&(bossQuery.data?.hp??0)>0)toast.warning('Sát thương Boss của bạn đã về 0');previousDamage.current=myBossDamage;},[myBossDamage,enabled,bossQuery.data?.hp]);
 useEffect(()=>{if(pkTarget&&bossQuery.data&&!bossQuery.data.hunters?.some(h=>h.user_id===pkTarget&&h.hp>0))setPkTarget(null);},[bossQuery.data,pkTarget]);
 useEffect(()=>{const owner=bossQuery.data?.owner_key??null;if(previousOwner.current&&owner&&owner!==previousOwner.current)toast(`👑 ${bossQuery.data?.owner_name??'Người chơi'} đã giành quyền sở hữu Boss`);previousOwner.current=owner;},[bossQuery.data?.owner_key,bossQuery.data?.owner_name]);
 useEffect(()=>{if(!enabled)return;const dn=(e:KeyboardEvent)=>{const tag=(e.target as HTMLElement)?.tagName;if(['INPUT','TEXTAREA','SELECT'].includes(tag))return;if(e.repeat)return;if(e.code==='Escape'){e.preventDefault();setPanel(null);}else if(e.code==='KeyU'){e.preventDefault();setPanel(v=>v==='upgrade'?null:'upgrade');}else if(e.code==='KeyF'){e.preventDefault();fly();}else if(/^Digit[1-4]$/.test(e.code)){e.preventDefault();attack(Number(e.code.slice(-1)));}else if(e.code==='KeyE')vertical.current=1;else if(e.code==='KeyQ')vertical.current=-1;};const up=(e:KeyboardEvent)=>{if(e.code==='KeyE'||e.code==='KeyQ')vertical.current=0;};const reset=()=>{vertical.current=0;};window.addEventListener('keydown',dn);window.addEventListener('keyup',up);window.addEventListener('blur',reset);return()=>{window.removeEventListener('keydown',dn);window.removeEventListener('keyup',up);window.removeEventListener('blur',reset);reset();};},[enabled,fly,attack]);
 useEffect(()=>{const downed=query.data?.downed_at;if(!enabled||!downed||(query.data?.hp??1)>0)return;const timer=setInterval(()=>{if(Date.now()>=Date.parse(downed)+3000&&!busyRef.current&&(player.current?.hp??1)<=0)void act('revive');},200);return()=>clearInterval(timer);},[enabled,query.data?.hp,query.data?.downed_at,act]);
 useEffect(()=>()=>{audio.current?.dispose();},[]);
 const boss=bossQuery.data??query.data?.monsters.find(m=>m.boss)??null;bossRef.current=boss;
 const inArena=inBossArena(boss?.arena,location);
 const monsters=(query.data?.monsters??[]).map(m=>m.boss&&boss?boss:m);
 const clockOffset=boss?.server_now?Date.parse(boss.server_now)-Date.now():0;
 return {user,myBossDamage,inArena,worn,acceptReceipt,enabled,query,bossQuery,boss,monsters,clockOffset,player,pose,navigation,vertical,flying,blocked,panel,setPanel,target,setTarget,pkTarget,setPkTarget,busy,act,attack,fly,go,receipt,muted,setMuted,location,nextSkill};
}
export type SkyController=ReturnType<typeof useSkyRpg>;
