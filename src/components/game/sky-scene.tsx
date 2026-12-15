import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { SKY_ISLANDS,SKY_BOSS_ATTACK_NAMES,bossAttackProgress,type SkyMob } from '@/lib/sky-rpg';
import type { SkyController } from '@/hooks/use-sky-rpg';
import { SceneHtml as Html } from './scene-label';
import { blinkScale } from '@/lib/character-motion';
// One palette for procedural scenery and combat art, independent of gameplay.
const C={rock:'#68719b',grass:'#80c8a4',edge:'#b4efd5',crystal:'#89edff',pink:'#ffa5d6',wood:'#8c6381',gold:'#ffd179',purple:'#ad7dff',white:'#fff8e4',red:'#ff596c'};
function Island({i}:{i:(typeof SKY_ISLANDS)[number]}){
 const stone=useMemo(()=>{
  const g=new THREE.CylinderGeometry(i.radius*0.96,i.radius*0.24,3.4,18,4);
  const p=g.attributes['position'] as THREE.BufferAttribute;
  for(let n=0;n<p.count;n++) { const x=p.getX(n),z=p.getZ(n),y=p.getY(n); const a=Math.atan2(z,x); const r=1+Math.sin(a*5+Math.round(y)*0.8)*0.08; p.setXYZ(n,x*r,y,z*r); }
  g.computeVertexNormals();return g;
 },[i.radius]);
 useEffect(()=>()=>stone.dispose(),[stone]);
 return <group position={[i.x,i.y,i.z]}>
  <mesh geometry={stone} position={[0,-1.85,0]} castShadow><meshStandardMaterial color={C.rock} flatShading roughness={0.92}/></mesh>
  {[0,1,2].map(n=><mesh key={n} position={[0,-0.4-n*0.63,0]} rotation={[0,n*0.3,0]}><cylinderGeometry args={[i.radius*(0.94-n*0.13),i.radius*(0.9-n*0.14),0.24,18]}/><meshStandardMaterial color={n%2?'#858dab':'#a6a5b5'} flatShading roughness={0.9}/></mesh>)}
  <mesh position={[0,-0.13,0]} receiveShadow><cylinderGeometry args={[i.radius,i.radius*0.93,0.26,32]}/><meshStandardMaterial color={C.grass} roughness={0.85}/></mesh>
  <mesh position={[0,-0.01,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[i.radius-0.15,i.radius,64]}/><meshBasicMaterial color={C.edge}/></mesh>
  {[0,1,2,3,4,5,6,7].map(n=>{const a=n*Math.PI/4;return <group key={n} position={[Math.cos(a)*(i.radius-0.6),0,Math.sin(a)*(i.radius-0.6)]}><mesh position={[0,0.3,0]} castShadow><cylinderGeometry args={[0.065,0.1,0.6,6]}/><meshStandardMaterial color={C.wood}/></mesh><mesh position={[0,0.8,0]} castShadow><icosahedronGeometry args={[0.48,0]}/><meshToonMaterial color={n%2?C.pink:C.edge}/></mesh></group>;})}
  {[0,1,2].map(n=><mesh key={n} position={[-i.radius+0.4+n*0.2,-0.9-n*0.7,0]} rotation={[0,0,n*0.3]}><octahedronGeometry args={[0.35,0]}/><meshStandardMaterial color={C.crystal} emissive={C.crystal} emissiveIntensity={0.65}/></mesh>)}
  <mesh position={[i.radius-0.25,-i.y/2,0]}><cylinderGeometry args={[0.18,0.28,i.y,8,1,true]}/><meshBasicMaterial color={C.crystal} transparent opacity={0.3} depthWrite={false}/></mesh>
  <group position={[0,0,-i.radius+1]}><mesh position={[0,0.7,0]} castShadow><boxGeometry args={[1.3,1.4,0.8]}/><meshStandardMaterial color={C.white}/></mesh><mesh position={[0,1.7,0]} rotation={[0,Math.PI/4,0]} castShadow><coneGeometry args={[1.2,0.8,4]}/><meshStandardMaterial color={C.purple}/></mesh><mesh position={[0,0.5,0.42]}><boxGeometry args={[0.38,0.9,0.05]}/><meshStandardMaterial color={C.wood}/></mesh></group>
 </group>;
}
function Monster({mob,sky}:{mob:SkyMob;sky:SkyController}){
 const root=useRef<THREE.Group>(null),body=useRef<THREE.MeshStandardMaterial>(null),wingA=useRef<THREE.Group>(null),wingB=useRef<THREE.Group>(null);
 const scale=mob.boss?1.8:mob.kind==='wyvern'?1.1:0.65;
 useFrame(({clock})=>{
  const age=sky.receipt?.target===mob.id&&sky.receipt.damage?(performance.now()-sky.receipt.at)/1000:10;
  const recoil=age>=0&&age<0.32?Math.sin(age/0.32*Math.PI):0;
  const leap=mob.attack?.kind==='leap'&&!mob.attack.resolved?Math.sin((1-bossAttackProgress(mob.attack,Date.now()+sky.clockOffset))*Math.PI)*1.5:0;
  if(root.current){
   const dx=mob.x-sky.pose.current.x,dz=mob.z-sky.pose.current.z,d=Math.hypot(dx,dz)||1;
   root.current.position.x=mob.x+dx/d*recoil*0.16;root.current.position.z=mob.z+dz/d*recoil*0.16;
   root.current.position.y=mob.y+leap+(mob.airborne?Math.sin(clock.elapsedTime*2.5)*0.2:Math.abs(Math.sin(clock.elapsedTime*2))*0.04);
   root.current.rotation.y=Math.sin(clock.elapsedTime*(mob.enraged?1.4:0.6))*0.3;root.current.rotation.x=-recoil*0.14;
  }
  const flash=age>=0&&age<0.18;if(body.current)body.current.color.set(flash?C.white:mob.kind==='mushpang'?C.pink:mob.kind==='wyvern'?C.purple:C.crystal);
  if(wingA.current)wingA.current.rotation.z=Math.sin(clock.elapsedTime*8)*0.4;if(wingB.current)wingB.current.rotation.z=-Math.sin(clock.elapsedTime*8)*0.4;
 });
 if(mob.hp<=0)return null;
 return <group ref={root} position={[mob.x,mob.y,mob.z]} onClick={e=>{e.stopPropagation();sky.setTarget(mob.id);}}>
  <group scale={scale}>
   <MonsterDetail mob={mob}/>
   {mob.kind==='mushpang'?<><mesh position={[0,0.38,0]} castShadow><capsuleGeometry args={[0.27,0.35,6,12]}/><meshStandardMaterial color={C.white}/></mesh><mesh position={[0,0.85,0]} castShadow><sphereGeometry args={[0.55,16,10,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial ref={body} color={C.pink}/></mesh>{[-1,1].map(s=><mesh key={s} position={[s*0.2,1.04,0.32]}><sphereGeometry args={[0.09,8,6]}/><meshStandardMaterial color={C.white}/></mesh>)}</>:<><mesh position={[0,0.6,0]} castShadow><sphereGeometry args={[0.38,14,10]}/><meshStandardMaterial ref={body} color={C.crystal}/></mesh>{[-1,1].map(s=><group ref={s===-1?wingA:wingB} key={s} position={[s*0.3,0.65,0]}><mesh rotation={[0,0,s*0.5]}><coneGeometry args={[0.28,0.75,3]}/><meshStandardMaterial color={C.purple} side={THREE.DoubleSide}/></mesh></group>)}{mob.kind==='wyvern'&&<mesh position={[0,0.4,-0.5]} rotation={[Math.PI/3,0,0]}><coneGeometry args={[0.17,0.9,6]}/><meshStandardMaterial color={C.purple}/></mesh>}</>}
   {[-1,1].map(s=><group key={s} position={[s*0.11,0.56,0.28]}><mesh><sphereGeometry args={[0.1,10,8]}/><meshStandardMaterial color={C.white}/></mesh><mesh position={[0,0,0.08]}><sphereGeometry args={[0.052,10,8]}/><meshBasicMaterial color={C.wood}/></mesh></group>)}
  </group>
  {mob.boss&&mob.shield_until&&<BossShield scale={scale}/>}
  {mob.boss&&mob.enraged&&<Sparkles count={18} scale={[scale*1.3,scale*1.4,scale*1.3]} position={[0,scale*0.6,0]} color={C.red} size={4} speed={1.4}/>}
  {sky.target===mob.id&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,0.03,0]}><ringGeometry args={[scale*0.5,scale*0.6,32]}/><meshBasicMaterial color={C.gold}/></mesh>}
  {(sky.target===mob.id||Math.hypot(sky.location.x-mob.x,sky.location.y-mob.y,sky.location.z-mob.z)<8)&&<Html position={[0,scale*1.5,0]} center><button className="sky-monster-label" onClick={()=>sky.setTarget(mob.id)}>{mob.boss?'♛ ':''}{mob.name} · {mob.level}<progress value={mob.hp} max={mob.max_hp}/></button></Html>}
 </group>;
}
function MonsterDetail({mob}:{mob:SkyMob}){
 const limbs=useRef<THREE.Group>(null),face=useRef<THREE.Group>(null);
 const phase=Array.from(mob.id).reduce((s,c)=>s+c.charCodeAt(0),0)%47/10;
 useFrame(({clock})=>{if(limbs.current)limbs.current.rotation.z=Math.sin(clock.elapsedTime*2.2+phase)*0.05;if(face.current)face.current.scale.y=blinkScale(clock.elapsedTime,phase);});
 return <>
  <group ref={limbs}>
   {mob.kind==='mushpang'?[-1,1].map(s=><group key={s}>
    <mesh position={[s*0.22,0.07,0.08]} scale={[1,0.55,1.4]}><sphereGeometry args={[0.14,12,8]}/><meshStandardMaterial color={C.wood} roughness={0.8}/></mesh>
    <mesh position={[s*0.33,0.34,0]} rotation={[0,0,s*0.5]}><capsuleGeometry args={[0.07,0.15,4,10]}/><meshStandardMaterial color={C.white}/></mesh>
   </group>):[-1,1].map(s=><group key={s}>
    <mesh position={[s*0.25,0.9,0.03]} rotation={[0,0,-s*0.3]}><coneGeometry args={[0.07,mob.kind==='wyvern'?0.38:0.22,8]}/><meshStandardMaterial color={mob.kind==='wyvern'?C.gold:C.purple}/></mesh>
    <mesh position={[s*0.17,0.32,0.18]}><sphereGeometry args={[0.095,12,8]}/><meshStandardMaterial color={C.purple}/></mesh>
   </group>)}
  </group>
  <group ref={face} position={[0,0.56,0.365]}>
   {[-1,1].map(s=><group key={s} position={[s*0.11,0,0]}>
    <mesh position={[0.01,0.025,0.003]}><sphereGeometry args={[0.018,8,6]}/><meshBasicMaterial color={C.white}/></mesh>
    <mesh position={[0,0.075,0]} rotation={[0,0,s*(mob.boss?0.35:0.13)]}><boxGeometry args={[0.13,0.019,0.02]}/><meshStandardMaterial color={C.wood}/></mesh>
   </group>)}
  </group>
  <mesh position={[0,0.41,0.31]} rotation={[0,0,Math.PI]}><torusGeometry args={[0.046,0.009,6,16,Math.PI]}/><meshStandardMaterial color={C.wood}/></mesh>
  {mob.boss&&<group position={[0,1.04,0]}>
   <mesh><cylinderGeometry args={[0.25,0.25,0.13,12,1,true]}/><meshStandardMaterial color={C.gold} metalness={0.7} roughness={0.3}/></mesh>
   {[0,1,2,3,4].map(n=><mesh key={n} position={[Math.cos(n*Math.PI*2/5)*0.24,0.1,Math.sin(n*Math.PI*2/5)*0.24]}><coneGeometry args={[0.06,0.18,4]}/><meshStandardMaterial color={C.gold} metalness={0.7} roughness={0.3}/></mesh>)}
  </group>}
 </>;
}
function BossShield({scale}:{scale:number}){
 const root=useRef<THREE.Group>(null);
 useFrame(({clock})=>{if(root.current){root.current.rotation.y=clock.elapsedTime*1.8;root.current.scale.setScalar(1+Math.sin(clock.elapsedTime*7)*0.035);}});
 return <group ref={root} position={[0,scale*0.58,0]}>
  <mesh><sphereGeometry args={[scale*0.72,24,16]}/><meshBasicMaterial color={C.purple} wireframe transparent opacity={0.38} depthWrite={false} side={THREE.DoubleSide}/></mesh>
  <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[scale*0.76,0.045,8,48]}/><meshBasicMaterial color={C.gold} transparent opacity={0.9}/></mesh>
  <mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[scale*0.74,0.025,8,48]}/><meshBasicMaterial color={C.purple}/></mesh>
 </group>;
}
function BossArenaRing({mob,inside}:{mob:SkyMob;inside:boolean}){
 const arena=mob.arena!;
 return <group position={[arena.x,arena.y+0.03,arena.z]}>
  <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[arena.radius-0.14,arena.radius,96]}/><meshBasicMaterial color={inside?C.gold:C.red} transparent opacity={0.85} depthWrite={false}/></mesh>
  <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[arena.radius-0.9,arena.radius-0.14,96]}/><meshBasicMaterial color={inside?C.gold:C.red} transparent opacity={0.14} depthWrite={false}/></mesh>
 </group>;
}
function BossTelegraph({mob,sky}:{mob:SkyMob;sky:SkyController}){
 const fill=useRef<THREE.MeshBasicMaterial>(null),sweep=useRef<THREE.Mesh>(null),label=useRef<HTMLSpanElement>(null),projectiles=useRef<THREE.Group>(null);
 const attack=mob.attack!;
 useFrame(()=>{
  const remaining=bossAttackProgress(attack,Date.now()+sky.clockOffset),pulse=(Math.sin(performance.now()/110)+1)/2;
  if(fill.current)fill.current.opacity=0.18+pulse*0.18;if(sweep.current)sweep.current.scale.setScalar(remaining);
  if(label.current)label.current.textContent=`⚠ ${SKY_BOSS_ATTACK_NAMES[attack.kind]} · ${(Math.max(0,Date.parse(attack.at)-Date.now()-sky.clockOffset)/1000).toFixed(1)}s`;
  if(projectiles.current)projectiles.current.children.forEach((child,n)=>{const t=Math.max(0,Math.min(1,1-remaining+n*0.055));child.position.set((mob.x-attack.x)*(1-t),0.8+Math.sin(t*Math.PI)*1.2+n*0.08,(mob.z-attack.z)*(1-t));});
 });
 return <group position={[attack.x,mob.y+0.04,attack.z]}>
  <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[attack.radius,64]}/><meshBasicMaterial ref={fill} color={C.red} transparent opacity={0.24} depthWrite={false}/></mesh>
  <mesh ref={sweep} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[Math.max(0.1,attack.radius-0.12),attack.radius,64]}/><meshBasicMaterial color={C.gold} transparent opacity={0.8} depthWrite={false}/></mesh>
  <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[Math.max(0.1,attack.radius-0.06),attack.radius,64]}/><meshBasicMaterial color={C.red}/></mesh>
  {attack.kind==='volley'&&<group ref={projectiles}>{[0,1,2,3,4].map(n=><mesh key={n}><octahedronGeometry args={[0.18]}/><meshBasicMaterial color={n%2?C.gold:C.purple}/></mesh>)}</group>}
  <Html position={[0,0.35,0]} center><span ref={label} className="sky-boss-warning">⚠ RỜI VÙNG ĐỎ</span></Html>
 </group>;
}
function LootBurst({sky}:{sky:SkyController}){
 const root=useRef<THREE.Group>(null),r=sky.receipt;
 const mob=r?.target?sky.monsters.find(m=>m.id===r.target):null;
 useFrame(()=>{if(!root.current||!r)return;const age=(performance.now()-r.at)/1000;root.current.visible=age>=0&&age<1.6;if(!mob)return;root.current.position.set(mob.x,mob.y+0.6,mob.z);root.current.children.forEach((child,n)=>{const a=n*2.399;child.position.set(Math.cos(a)*age*0.9,age*1.5-age*age*0.9,Math.sin(a)*age*0.9);child.rotation.set(age*4,n,age*3);child.scale.setScalar(Math.max(0,1-age/1.6));});});
 if(!r?.loot||!mob)return null;
 return <group ref={root}>{Array.from({length:12},(_,n)=><mesh key={n}><octahedronGeometry args={[0.065]}/><meshBasicMaterial color={n%2?C.gold:C.crystal}/></mesh>)}</group>;
}
function DamageNumber({sky}:{sky:SkyController}){
 const ref=useRef<THREE.Group>(null);const r=sky.receipt;const mob=sky.monsters.find(m=>m.id===r?.target);
 useFrame(()=>{if(!ref.current||!r)return;const t=(performance.now()-r.at)/1000;ref.current.visible=t<0.9;if(mob)ref.current.position.set(mob.x,mob.y+1.4+t*0.8,mob.z);});
 if(!r?.damage||!mob)return null;
 return <group ref={ref}><Html center><span className={`sky-damage ${r.critical?'sky-critical':''}`}>{r.critical?'✦ ':''}{r.damage}</span></Html></group>;
}
function PkDamageNumber({sky}:{sky:SkyController}){
 const ref=useRef<THREE.Group>(null);const r=sky.receipt;const hunter=sky.boss?.hunters?.find(h=>h.user_id===r?.pk_target);
 useFrame(()=>{if(!ref.current||!r)return;const t=(performance.now()-r.at)/1000;ref.current.visible=t<1.1;if(hunter)ref.current.position.set(hunter.x,hunter.y+1.5+t*0.7,hunter.z);});
 if(!r?.pk_damage||!hunter)return null;
 return <group ref={ref}><Html center><span className={`sky-damage sky-pk-damage ${r.critical?'sky-critical':''}`}>⚔ {r.pk_damage}</span></Html></group>;
}
export function SkyScene({sky,onEnter}:{sky:SkyController;onEnter:()=>void}){
 return <>
  {SKY_ISLANDS.map(i=><Island key={i.name} i={i}/>)}
  {sky.enabled&&sky.monsters.map(m=><Monster key={m.id} mob={m} sky={sky}/>)}
  {sky.enabled&&sky.boss?.arena&&<BossArenaRing mob={sky.boss} inside={sky.inArena}/>}
  {sky.enabled&&sky.monsters.filter(m=>m.boss&&m.hp>0&&m.attack&&Date.parse(m.attack.at)>Date.now()+sky.clockOffset).map(m=><BossTelegraph key={`${m.id}-${m.attack?.seq}`} mob={m} sky={sky}/>) }
  <group position={[-3,0,0]}><mesh position={[0,0.17,0]}><cylinderGeometry args={[0.65,0.8,0.34,8]}/><meshStandardMaterial color={C.rock}/></mesh><mesh position={[0,0.8,0]}><octahedronGeometry args={[0.4,0]}/><meshStandardMaterial color={C.crystal} emissive={C.crystal} emissiveIntensity={0.8}/></mesh><Sparkles count={14} scale={[1.5,2,1.5]} color={C.crystal} size={2} speed={0.4}/>{!sky.enabled&&<Html position={[0,1.3,0]} center><button className="sky-monster-label" onClick={onEnter}>✦ Phiêu lưu Thiên Mạch</button></Html>}</group>
  {sky.enabled&&<><DamageNumber sky={sky}/><PkDamageNumber sky={sky}/><LootBurst sky={sky}/></>}
 </>;
}
