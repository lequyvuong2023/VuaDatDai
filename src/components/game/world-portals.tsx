import { useMemo } from 'react';
import * as THREE from 'three';
import { PORTALS, zoneName, type WorldZone } from '@/lib/world';
import { SceneHtml } from './scene-label';
import { Button } from '@/components/ui/button';

// Stylized arch geometry is shared by all entry points; the ground trigger uses
// the exact same coordinates, not the position of a screen label.
export function WorldPortals({ zone, onZone }: { zone: WorldZone; onZone: (zone: WorldZone) => void }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(Array.from({length:17},(_,i) => {
    const angle = i / 16 * Math.PI;
    return new THREE.Vector3(Math.cos(angle)*1.25, 1.25 + Math.sin(angle)*1.25, 0);
  })), []);
  return PORTALS[zone].map(p => <group key={p.to} position={[p.x,0,p.z]}>
    {[-1.25,1.25].map(x => <mesh key={x} position={[x,0.65,0]} castShadow><cylinderGeometry args={[0.18,0.24,1.3,10]}/><meshToonMaterial color={p.to==='lake'?'#38a89f':'#edb64d'}/></mesh>)}
    <mesh castShadow><tubeGeometry args={[curve,24,0.19,8,false]}/><meshToonMaterial color={p.to==='lake'?'#38a89f':'#edb64d'}/></mesh>
    <mesh position={[0,0.02,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[0.7,1,32]}/><meshBasicMaterial color="#fff3b0" transparent opacity={0.6}/></mesh>
    <SceneHtml position={[0,2.95,0]} center><Button variant="secondary" size="sm" aria-label={`Cổng ${zoneName(p.to)}`} className="pointer-events-auto whitespace-nowrap border-2 border-teal font-bold shadow-card" onClick={() => onZone(p.to)}>{zoneName(p.to)} →</Button></SceneHtml>
  </group>);
}
