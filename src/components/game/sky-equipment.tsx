import { ZodiacPiece } from "./zodiac-piece";
import { zodiacId } from "@/lib/zodiac";
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { weaponAura, type SkyClass } from '@/lib/sky-rpg';

const METAL = '#e8f3fa', GOLD = '#dcb75e', INK = '#39425b';
const auraColor = (plus: number) => weaponAura(plus) === 'gold' ? '#ffd179' : weaponAura(plus) === 'purple' ? '#ad7dff' : '#89edff';

/** All weapon dimensions are authored in Chibi-local units; grip origin is the hand. */
export function SkyWeapon({ classId, plus, itemKey = null }: { classId: SkyClass; plus: number; itemKey?: string | null }) {
  const mythic = itemKey === "mythic-blade", giant = itemKey?.startsWith("giant-") ?? false, moss = itemKey?.startsWith("moss-") ?? false;
  const blade = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.018, 0.038);
    if (mythic) { shape.lineTo(-0.029,0.12);shape.lineTo(-0.045,0.16);shape.lineTo(-0.022,0.18);shape.lineTo(0,0.28);shape.lineTo(0.022,0.18);shape.lineTo(0.045,0.16);shape.lineTo(0.029,0.12); }
    else if(giant) { shape.lineTo(-0.032,0.1);shape.lineTo(-0.031,0.18);shape.lineTo(0,0.25);shape.lineTo(0.031,0.18);shape.lineTo(0.032,0.1); }
    else { shape.lineTo(-0.024, 0.115); shape.lineTo(0, 0.235);shape.lineTo(0.024, 0.115); }
    shape.lineTo(0.018, 0.038); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2, steps: 1 });
    geometry.translate(0, 0, -0.004); return geometry;
  }, [mythic,giant]);
  useEffect(() => () => blade.dispose(), [blade]);
  if(zodiacId(itemKey))return <ZodiacPiece itemKey={itemKey} part="weapon" plus={plus}/>;
  const glow = mythic ? "#87e5ed" : giant ? "#ffd179" : moss ? "#99dbb7" : auraColor(plus), aura = !!weaponAura(plus) || mythic || giant;
  const metal = <meshStandardMaterial color={mythic ? "#d8fdff" : giant ? "#f1d998" : METAL} metalness={0.85} roughness={0.24} />;
  return <group name={`held-sky-weapon-${itemKey??"starter"}`} rotation={[0, 0, -0.18]}>
    {(mythic||giant) && <group name="weapon-runes">{[0.075,0.105,0.14].map((y,i)=><mesh key={y} position={[0,y,0.011]} rotation={[0,0,Math.PI/4]}><boxGeometry args={[0.008+i*0.001,0.008,0.003]}/><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.2}/></mesh>)}</group>}
    {classId === 'magician' ? <>
      <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.006, 0.008, 0.3, 10]} /><meshStandardMaterial color={giant ? "#a34e65" : INK} roughness={0.45} /></mesh>
      {[-0.035, 0.035, 0.18].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.009, 0.002, 6, 12]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.26, 0]}><octahedronGeometry args={[0.035, 0]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={aura ? 1.1 : 0.3} metalness={0.35} roughness={0.18} /></mesh>
      {giant && <mesh position={[0,0.27,0]} scale={[1.2,0.5,1.2]}><sphereGeometry args={[0.05,16,10,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#c76c8f" roughness={0.35}/></mesh>}
      <mesh position={[0, 0.255, 0]}><torusGeometry args={[0.047, 0.005, 8, 32, Math.PI * 1.6]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
    </> : classId === 'acrobat' ? <group rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.115, 0.008, 8, 32, Math.PI]} /><meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} /></mesh>
      <mesh><boxGeometry args={[0.003, 0.23, 0.003]} /><meshStandardMaterial color={METAL} /></mesh>
      <mesh position={[0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.009, 0.009, 0.05, 8]} /><meshStandardMaterial color={INK} /></mesh>
      {(giant||mythic)&&[-0.065,0.065].map(y=><mesh key={y} position={[0.078,y,0]} rotation={[0,0,y>0?-0.7:0.7]}><coneGeometry args={[0.015,0.075,6]}/><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2}/></mesh>)}
      {[-0.11, 0.11].map(y => <mesh key={y} position={[0, y, 0]}><octahedronGeometry args={[0.014]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={aura ? 0.8 : 0} /></mesh>)}
    </group> : <>
      <mesh geometry={blade}>{metal}</mesh>
      <mesh position={[0, 0.125, 0.009]}><boxGeometry args={[0.003, 0.13, 0.002]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={aura ? 1.4 : 0.15} /></mesh>
      <mesh position={[0, 0.025, 0]}><boxGeometry args={[0.082, 0.012, 0.019]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[0, -0.003, 0]}><cylinderGeometry args={[0.007, 0.009, 0.045, 10]} /><meshStandardMaterial color={INK} roughness={0.5} /></mesh>
      <mesh position={[0, -0.03, 0]}><octahedronGeometry args={[0.013]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2} /></mesh>
    </>}
  </group>;
}

export function SkyShield() {
  return <group name="held-sky-shield" position={[0, 0, 0.018]}>
    <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.2]}><cylinderGeometry args={[0.066, 0.066, 0.012, 6]} /><meshStandardMaterial color={INK} metalness={0.6} roughness={0.3} /></mesh>
    <mesh position={[0, 0, 0.008]}><torusGeometry args={[0.062, 0.004, 6, 6]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
    <mesh position={[0, 0, 0.017]}><octahedronGeometry args={[0.022]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
  </group>;
}

export function SkyBoard({ plus }: { plus: number }) {
  const root = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (root.current) root.current.rotation.z = Math.sin(clock.elapsedTime * 2) * 0.025; });
  return <group ref={root} name="sky-foot-board" position={[0, -0.018, 0]}>
    <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.24]}><capsuleGeometry args={[0.055, 0.28, 4, 12]} /><meshStandardMaterial color={INK} metalness={0.6} roughness={0.25} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.13, 0.38, 0.026]} /><meshStandardMaterial color="#735cad" metalness={0.6} roughness={0.28} /></mesh>
    {[-0.05, 0.05].map(x => <mesh key={x} position={[x, 0.016, 0]}><boxGeometry args={[0.009, 0.006, 0.33]} /><meshStandardMaterial color={auraColor(plus)} emissive={auraColor(plus)} emissiveIntensity={0.8} /></mesh>)}
  </group>;
}
/** Regalia is split across the existing animated head and torso, not attached to the world root. */
export function SkyRegalia({part}:{part:'head'|'body'}){
 const cloth=useMemo(()=>{const s=new THREE.Shape();s.moveTo(-0.055,0.06);s.lineTo(0.055,0.06);s.lineTo(0.092,-0.095);s.quadraticCurveTo(0.05,-0.115,0.028,-0.09);s.quadraticCurveTo(0,-0.115,-0.028,-0.09);s.quadraticCurveTo(-0.05,-0.115,-0.092,-0.095);s.closePath();return new THREE.ExtrudeGeometry(s,{depth:0.006,bevelEnabled:true,bevelSize:0.003,bevelThickness:0.002,bevelSegments:2,steps:1});},[]);
 useEffect(()=>()=>cloth.dispose(),[cloth]);
 if(part==='head')return <group name="boss-regalia-crown" position={[0,0.084,0]}><mesh><cylinderGeometry args={[0.065,0.066,0.025,16,1,true]}/><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2}/></mesh>{Array.from({length:5},(_,i)=>{const a=i/5*Math.PI*2;return <group key={i} position={[Math.sin(a)*0.06,0.021,Math.cos(a)*0.06]}><mesh><coneGeometry args={[0.018,0.045,4]}/><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.22}/></mesh><mesh position={[0,0.025,0]}><octahedronGeometry args={[0.008]}/><meshStandardMaterial color="#87e5ed" emissive="#87e5ed" emissiveIntensity={0.5}/></mesh></group>;})}</group>;
 return <group name="boss-regalia-cloak" position={[0,0.18,-0.052]} rotation={[0,Math.PI,0]}><mesh geometry={cloth}><meshStandardMaterial color="#a63f62" roughness={0.65} side={THREE.DoubleSide}/></mesh>{[-0.042,0,0.042].map(x=><mesh key={x} position={[x,-0.015,0.01]}><boxGeometry args={[0.002,0.12,0.001]}/><meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.4}/></mesh>)}<mesh position={[0,-0.025,0.012]} scale={[1,0.7,1]}><sphereGeometry args={[0.025,12,8,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3}/></mesh><mesh position={[0,-0.04,0.012]}><boxGeometry args={[0.008,0.022,0.005]}/><meshStandardMaterial color={GOLD}/></mesh></group>;
}
