import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { weaponAura, type SkyClass } from '@/lib/sky-rpg';

const METAL = '#e8f3fa', GOLD = '#dcb75e', INK = '#39425b';
const auraColor = (plus: number) => weaponAura(plus) === 'gold' ? '#ffd179' : weaponAura(plus) === 'purple' ? '#ad7dff' : '#89edff';

/** All weapon dimensions are authored in Chibi-local units; grip origin is the hand. */
export function SkyWeapon({ classId, plus }: { classId: SkyClass; plus: number }) {
  const blade = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.018, 0.038); shape.lineTo(-0.024, 0.115); shape.lineTo(0, 0.235);
    shape.lineTo(0.024, 0.115); shape.lineTo(0.018, 0.038); shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2, steps: 1 });
    geometry.translate(0, 0, -0.004); return geometry;
  }, []);
  useEffect(() => () => blade.dispose(), [blade]);
  const glow = auraColor(plus), aura = !!weaponAura(plus);
  const metal = <meshStandardMaterial color={METAL} metalness={0.85} roughness={0.24} />;
  return <group name="held-sky-weapon" rotation={[0, 0, -0.18]}>
    {classId === 'magician' ? <>
      <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.006, 0.008, 0.3, 10]} /><meshStandardMaterial color={INK} roughness={0.45} /></mesh>
      {[-0.035, 0.035, 0.18].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.009, 0.002, 6, 12]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.26, 0]}><octahedronGeometry args={[0.035, 0]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={aura ? 1.1 : 0.3} metalness={0.35} roughness={0.18} /></mesh>
      <mesh position={[0, 0.255, 0]}><torusGeometry args={[0.047, 0.005, 8, 32, Math.PI * 1.6]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
    </> : classId === 'acrobat' ? <group rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.115, 0.008, 8, 32, Math.PI]} /><meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} /></mesh>
      <mesh><boxGeometry args={[0.003, 0.23, 0.003]} /><meshStandardMaterial color={METAL} /></mesh>
      <mesh position={[0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.009, 0.009, 0.05, 8]} /><meshStandardMaterial color={INK} /></mesh>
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