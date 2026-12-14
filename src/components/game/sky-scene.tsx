import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { SKY_ISLANDS,weaponAura,type SkyClass,type SkyMob } from '@/lib/sky-rpg';
import type { SkyController } from '@/hooks/use-sky-rpg';
import { SceneHtml as Html } from './scene-label';
// One palette for procedural scenery and combat art, independent of gameplay.
const C={rock:'#68719b',grass:'#80c8a4',edge:'#b4efd5',crystal:'#89edff',pink:'#ffa5d6',wood:'#8c6381',gold:'#ffd179',purple:'#ad7dff',white:'#fff8e4',red:'#ff596c'};
function Island({i}:{i:(typeof SKY_ISLANDS)[number]}){
 return <group position={[i.x,i.y,i.z]}>
  <mesh position={[0,-1.6,0]} rotation={[Math.PI,0,0]} castShadow><coneGeometry args={[i.radius,3.2,9]}/><meshStandardMaterial color={C.rock} flatShading roughness={0.8}/></mesh>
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
 const scale=mob.boss?2.4:mob.kind==='wyvern'?1.1:0.65;
 useFrame(({clock})=>{if(root.current){root.current.position.y=mob.y+(mob.airborne?Math.sin(clock.elapsedTime*2.5)*0.2:Math.abs(Math.sin(clock.elapsedTime*2))*0.04);root.current.rotation.y=Math.sin(clock.elapsedTime*0.6)*0.3;}const flash=sky.receipt?.target===mob.id&&performance.now()-sky.receipt.at<180;if(body.current)body.current.color.set(flash?C.white:mob.kind==='mushpang'?C.pink:mob.kind==='wyvern'?C.purple:C.crystal);if(wingA.current)wingA.current.rotation.z=Math.sin(clock.elapsedTime*8)*0.4;if(wingB.current)wingB.current.rotation.z=-Math.sin(clock.elapsedTime*8)*0.4;});
 if(mob.hp<=0)return null;
 return <group ref={root} position={[mob.x,mob.y,mob.z]} onClick={e=>{e.stopPropagation();sky.setTarget(mob.id);}}>
  <group scale={scale}>
   {mob.kind==='mushpang'?<><mesh position={[0,0.38,0]} castShadow><capsuleGeometry args={[0.27,0.35,6,12]}/><meshStandardMaterial color={C.white}/></mesh><mesh position={[0,0.85,0]} castShadow><sphereGeometry args={[0.55,16,10,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial ref={body} color={C.pink}/></mesh>{[-1,1].map(s=><mesh key={s} position={[s*0.2,1.04,0.32]}><sphereGeometry args={[0.09,8,6]}/><meshStandardMaterial color={C.white}/></mesh>)}</>:<><mesh position={[0,0.6,0]} castShadow><sphereGeometry args={[0.38,14,10]}/><meshStandardMaterial ref={body} color={C.crystal}/></mesh>{[-1,1].map(s=><group ref={s===-1?wingA:wingB} key={s} position={[s*0.3,0.65,0]}><mesh rotation={[0,0,s*0.5]}><coneGeometry args={[0.28,0.75,3]}/><meshStandardMaterial color={C.purple} side={THREE.DoubleSide}/></mesh></group>)}{mob.kind==='wyvern'&&<mesh position={[0,0.4,-0.5]} rotation={[Math.PI/3,0,0]}><coneGeometry args={[0.17,0.9,6]}/><meshStandardMaterial color={C.purple}/></mesh>}</>}
   {[-1,1].map(s=><group key={s} position={[s*0.11,0.56,0.28]}><mesh><sphereGeometry args={[0.1,10,8]}/><meshStandardMaterial color={C.white}/></mesh><mesh position={[0,0,0.08]}><sphereGeometry args={[0.052,10,8]}/><meshBasicMaterial color={C.wood}/></mesh></group>)}
  </group>
  {sky.target===mob.id&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,0.03,0]}><ringGeometry args={[scale*0.5,scale*0.6,32]}/><meshBasicMaterial color={C.gold}/></mesh>}
  {(sky.target===mob.id||Math.hypot(sky.location.x-mob.x,sky.location.y-mob.y,sky.location.z-mob.z)<8)&&<Html position={[0,scale*1.5,0]} center><button className="sky-monster-label" onClick={()=>sky.setTarget(mob.id)}>{mob.boss?'♛ ':''}{mob.name} · {mob.level}<progress value={mob.hp} max={mob.max_hp}/></button></Html>}
 </group>;
}
function DamageNumber({sky}:{sky:SkyController}){
 const ref=useRef<THREE.Group>(null);const r=sky.receipt;const mob=sky.query.data?.monsters.find(m=>m.id===r?.target);
 useFrame(()=>{if(!ref.current||!r)return;const t=(performance.now()-r.at)/1000;ref.current.visible=t<0.9;if(mob)ref.current.position.set(mob.x,mob.y+1.4+t*0.8,mob.z);});
 if(!r?.damage||!mob)return null;
 return <group ref={ref}><Html center><span className={`sky-damage ${r.critical?'sky-critical':''}`}>{r.critical?'✦ ':''}{r.damage}</span></Html></group>;
}
export function SkyScene({sky,onEnter}:{sky:SkyController;onEnter:()=>void}){
 return <>
  {SKY_ISLANDS.map(i=><Island key={i.name} i={i}/>)}
  {sky.enabled&&sky.query.data?.monsters.map(m=><Monster key={m.id} mob={m} sky={sky}/>)}
  {sky.enabled&&sky.query.data?.monsters.filter(m=>m.hp>0&&m.slam_at).map(m=><group key={m.id} position={[m.slam_x??m.x,m.y+0.04,m.slam_z??m.z]}><mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[2.6,64]}/><meshBasicMaterial color={C.red} transparent opacity={0.42} depthWrite={false}/></mesh><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[2.5,2.6,64]}/><meshBasicMaterial color={C.red}/></mesh></group>)}
  <group position={[-3,0,0]}><mesh position={[0,0.17,0]}><cylinderGeometry args={[0.65,0.8,0.34,8]}/><meshStandardMaterial color={C.rock}/></mesh><mesh position={[0,0.8,0]}><octahedronGeometry args={[0.4,0]}/><meshStandardMaterial color={C.crystal} emissive={C.crystal} emissiveIntensity={0.8}/></mesh><Sparkles count={14} scale={[1.5,2,1.5]} color={C.crystal} size={2} speed={0.4}/>{!sky.enabled&&<Html position={[0,1.3,0]} center><button className="sky-monster-label" onClick={onEnter}>✦ Phiêu lưu Thiên Mạch</button></Html>}</group>
  {sky.enabled&&<DamageNumber sky={sky}/>}
 </>;
}
export function SkyGear({classId,plus,flying,sky}:{classId:SkyClass;plus:number;flying:boolean;sky?:SkyController}){
 const weapon=useRef<THREE.Group>(null),halo=useRef<THREE.Group>(null);
 const aura=weaponAura(plus),color=aura==='gold'?C.gold:aura==='purple'?C.purple:C.crystal;
 useFrame(({clock})=>{if(weapon.current){const age=sky?.receipt?(performance.now()-sky.receipt.at)/1000:10;weapon.current.rotation.x=age<0.35&&sky?.receipt?.damage?Math.sin(age*18)*1.3:0.12;weapon.current.rotation.z=Math.sin(clock.elapsedTime*2)*0.05;}if(halo.current)halo.current.rotation.y=clock.elapsedTime*1.5;});
 return <>
  {flying&&<group position={[0,-0.03,0]}><mesh castShadow><boxGeometry args={[0.2,0.04,0.72]}/><meshStandardMaterial color={C.purple} metalness={0.5} roughness={0.3}/></mesh><mesh position={[0,-0.005,0]}><boxGeometry args={[0.22,0.015,0.66]}/><meshStandardMaterial color={C.crystal} emissive={C.crystal} emissiveIntensity={1}/></mesh></group>}
  <group ref={weapon} position={[0.2,0.32,0.08]}>
   {classId==='magician'?<><mesh><cylinderGeometry args={[0.025,0.025,0.6,8]}/><meshStandardMaterial color={C.wood}/></mesh><mesh position={[0,0.37,0]}><octahedronGeometry args={[0.13,0]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8}/></mesh></>:classId==='acrobat'?<><mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[0.21,0.018,8,24,Math.PI]}/><meshStandardMaterial color={C.gold}/></mesh><mesh><boxGeometry args={[0.008,0.42,0.008]}/><meshStandardMaterial color={C.white}/></mesh></>:<><mesh position={[0,0.19,0]}><boxGeometry args={[0.065,0.42,0.022]}/><meshStandardMaterial color={aura?color:C.white} emissive={color} emissiveIntensity={aura?0.7:0} metalness={0.6} roughness={0.25}/></mesh><mesh position={[0,-0.04,0]}><boxGeometry args={[0.15,0.025,0.045]}/><meshStandardMaterial color={C.gold}/></mesh><mesh position={[0,-0.09,0]}><cylinderGeometry args={[0.025,0.025,0.09,8]}/><meshStandardMaterial color={C.wood}/></mesh></>}
   {aura&&<group ref={halo}><Sparkles count={plus>=10?24:12} color={color} scale={[0.25,0.65,0.25]} size={2.5} speed={plus>=10?2:0.6}/>{plus>=10&&<mesh rotation={[0,0,0.3]}><torusGeometry args={[0.18,0.008,4,24]}/><meshBasicMaterial color={color}/></mesh>}</group>}
  </group>
  {classId==='mercenary'&&<mesh position={[-0.23,0.28,0.08]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[0.16,0.16,0.035,6]}/><meshStandardMaterial color={C.gold} metalness={0.6} roughness={0.3}/></mesh>}
 </>;
}
