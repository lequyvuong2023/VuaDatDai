import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { SceneHtml as Html } from "./scene-label";
import { LivingWater } from "./living-water";
import type { WorldZone } from "@/lib/world";
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { usePavingTexture } from './paving';

// Literal material colors are intentional inside the three.js scene; DOM controls
// continue to use the semantic shadcn variants.
function Palm({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[i * 0.03, 0.18 + i * 0.32, 0]} rotation={[0, 0, -0.06 * i]} castShadow>
          <cylinderGeometry args={[0.07 - i * 0.008, 0.08 - i * 0.008, 0.34, 8]} />
          <meshStandardMaterial color={i % 2 ? "#9a6b3f" : "#b07c4a"} />
        </mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0.1, 1.35, 0]} rotation={[0.9, (i / 7) * Math.PI * 2, 0]} castShadow>
          <boxGeometry args={[0.16, 0.03, 0.85]} /><meshToonMaterial color={i % 2 ? "#3fa34d" : "#57c060"} />
        </mesh>
      ))}
      <mesh position={[0.1, 1.3, 0]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
    </group>
  );
}

function Lamp({ x, z }: { x: number; z: number }) {
  const glow = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ scene }) => { if (glow.current) glow.current.emissiveIntensity = scene.userData["night"] ? 2.4 : 0.2; });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.03, 0.045, 1.1, 8]} /><meshStandardMaterial color="#2f3b4a" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, 1.15, 0]}><sphereGeometry args={[0.11, 14, 10]} /><meshStandardMaterial ref={glow} color="#fff3c4" emissive="#ffd27a" emissiveIntensity={0.2} /></mesh>
    </group>
  );
}

function Bench({ x, z, ry }: { x: number; z: number; ry: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.18, 0]} castShadow><boxGeometry args={[0.8, 0.05, 0.26]} /><meshStandardMaterial color="#c7834a" /></mesh>
      <mesh position={[0, 0.34, -0.12]} castShadow><boxGeometry args={[0.8, 0.22, 0.04]} /><meshStandardMaterial color="#c7834a" /></mesh>
      {[-0.34, 0.34].map((dx) => <mesh key={dx} position={[dx, 0.09, 0]}><boxGeometry args={[0.05, 0.18, 0.24]} /><meshStandardMaterial color="#3a3a44" /></mesh>)}
    </group>
  );
}

function Fountain() {
  const jet = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (jet.current) jet.current.scale.y = 1 + Math.sin(clock.elapsedTime * 6) * 0.12;
  });
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.35, 0.26, 40]} /><meshStandardMaterial color="#f1e6d2" roughness={0.6} /></mesh>
      <LivingWater x={0} z={0} y={0.26} radius={1.12} />
      <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.12, 0.2, 0.7, 16]} /><meshStandardMaterial color="#e8dcc6" /></mesh>
      <mesh position={[0, 0.86, 0]} castShadow><cylinderGeometry args={[0.5, 0.35, 0.1, 28]} /><meshStandardMaterial color="#f1e6d2" /></mesh>
      <mesh position={[0, 1.08, 0]} castShadow><cylinderGeometry args={[0.08, 0.12, 0.42, 12]} /><meshStandardMaterial color="#e8dcc6" /></mesh>
      <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.27, 0.18, 0.08, 24]} /><meshStandardMaterial color="#f1e6d2" /></mesh>
      <mesh ref={jet} position={[0, 1.55, 0]}><coneGeometry args={[0.13, 0.48, 14, 1, true]} /><meshStandardMaterial color="#bfeeff" transparent opacity={0.6} emissive="#9fe3ff" emissiveIntensity={0.3} /></mesh>
    </group>
  );
}

type ShellProps = {
  width?: number; depth?: number; height?: number; wall: string; roof: string; accent: string;
  portal?: boolean; children?: ReactNode;
};

function VenueShell({ width = 3, depth = 2.1, height = 1.9, wall, roof, accent, portal = false, children }: ShellProps) {
  const glass = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ scene }) => { if (glass.current) glass.current.emissiveIntensity = scene.userData["night"] ? 1.2 : 0.12; });
  const front = depth / 2;
  const details = useMemo(() => {
    const boxes: THREE.BufferGeometry[] = [];
    const box = (x:number,y:number,z:number,w:number,h:number,d:number) => {
      const g = new THREE.BoxGeometry(w,h,d).toNonIndexed(); g.translate(x,y,z); boxes.push(g);
    };
    box(0,0.2,0,width+0.14,0.16,depth+0.14);
    box(0,height+0.14,0,width+0.3,0.14,depth+0.28);
    box(0,0.2,front+0.23,1.05,0.13,0.5);
    for (const x of [-width*0.31,width*0.31]) {
      const w=width*0.22;
      for (const dx of [-w/2,w/2]) box(x+dx,1.05,front+0.075,0.055,0.8,0.1);
      for (const y of [0.66,1.05,1.44]) box(x,y,front+0.075,w+0.055,0.045,0.1);
      box(x,0.65,front+0.14,w+0.13,0.075,0.25);
    }
    for (const x of [-0.4,0.4]) box(x,0.72,front+0.08,0.075,1.2,0.14);
    box(0,1.3,front+0.08,0.86,0.08,0.14);
    const trim=mergeGeometries(boxes)!;boxes.forEach(g=>g.dispose());
    const shape=new THREE.Shape();shape.moveTo(-width/2-0.25,0);shape.lineTo(0,0.75);shape.lineTo(width/2+0.25,0);shape.closePath();
    const top=new THREE.ExtrudeGeometry(shape,{depth:depth+0.5,bevelEnabled:true,bevelSize:0.025,bevelThickness:0.025,bevelSegments:1,steps:1});
    top.translate(0,height+0.18,-depth/2-0.25);
    return {trim,top};
  },[width,depth,height,front]);
  useEffect(()=>()=>{details.trim.dispose();details.top.dispose();},[details]);
  return (
    <group>
      <mesh geometry={details.trim} castShadow receiveShadow><meshStandardMaterial color="#f5e8ce" roughness={0.75}/></mesh>
      <mesh position={[0, 0.09, front + 0.35]} receiveShadow><boxGeometry args={[1.35, 0.18, 0.85]} /><meshStandardMaterial color="#d8d2c4" /></mesh>
      <mesh position={[0, height / 2 + 0.12, 0]} castShadow receiveShadow><boxGeometry args={[width, height, depth]} /><meshStandardMaterial color={wall} roughness={0.78} /></mesh>
      <mesh geometry={details.top} castShadow><meshStandardMaterial color={roof} roughness={0.72}/></mesh>
      <mesh position={[0, 0.68, front + 0.018]}><boxGeometry args={[0.72, 1.12,0.065]} /><meshStandardMaterial color={portal ? accent : "#65452f"} emissive={portal ? accent : "#000000"} emissiveIntensity={portal ? 0.65 : 0} roughness={0.45} /></mesh>
      <mesh position={[0.22, 0.67, front + 0.035]}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#f5cf63" metalness={0.5} /></mesh>
      {[-width * 0.31, width * 0.31].map((x, i) => (
        <mesh key={x} position={[x, 1.05, front + 0.022]}><boxGeometry args={[width * 0.22, 0.7,0.065]} />{i === 0
          ? <meshStandardMaterial ref={glass} color="#bfe6ef" emissive="#ffd27a" emissiveIntensity={0.12} metalness={0.15} roughness={0.2} />
          : <meshStandardMaterial color="#bfe6ef" emissive="#ffd27a" emissiveIntensity={0.12} metalness={0.15} roughness={0.2} />}</mesh>
      ))}
      <mesh position={[0, 1.48, front + 0.12]} castShadow><boxGeometry args={[width * 0.64, 0.26, 0.18]} /><meshStandardMaterial color={accent} /></mesh>
      {children}
    </group>
  );
}

function Bank() {
  return <VenueShell width={3.5} height={2.25} wall="#fff4dc" roof="#31537a" accent="#d5a72e">
    {[-1.35, -0.72, 0.72, 1.35].map(x => <mesh key={x} position={[x, 0.95, 1.22]} castShadow><cylinderGeometry args={[0.1, 0.13, 1.65, 12]} /><meshStandardMaterial color="#f5f0e5" /></mesh>)}
    <mesh position={[0, 1.86, 1.22]} castShadow><boxGeometry args={[3.35, 0.18, 0.32]} /><meshStandardMaterial color="#f5f0e5" /></mesh>
    <mesh position={[0, 2.58, 0.35]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.08, 24]} /><meshStandardMaterial color="#edc553" metalness={0.45} /></mesh>
  </VenueShell>;
}

function GameCenter() {
  return <VenueShell width={4.1} depth={2.5} height={2.55} wall="#b9e4e7" roof="#d84c72" accent="#155c68">
    <mesh position={[0, 2.05, 1.32]}><boxGeometry args={[3.4, 0.38, 0.16]} /><meshStandardMaterial color="#163f50" emissive="#38c9d4" emissiveIntensity={0.45} /></mesh>
    {[-1.25, 1.25].map(x => <group key={x} position={[x, 2.82, 0]}><mesh><sphereGeometry args={[0.18, 12, 8]} /><meshStandardMaterial color="#f4c95d" emissive="#f4c95d" emissiveIntensity={0.4} /></mesh><mesh position={[0, 0.25, 0]}><boxGeometry args={[0.08, 0.35, 0.08]} /><meshStandardMaterial color="#163f50" /></mesh></group>)}
    <group position={[0, 2.05, 1.43]}><mesh><boxGeometry args={[0.72, 0.28, 0.08]} /><meshStandardMaterial color="#eefbfb" /></mesh><mesh position={[-0.19, 0, 0.06]}><boxGeometry args={[0.22, 0.06, 0.03]} /><meshStandardMaterial color="#d84c72" /></mesh><mesh position={[-0.19, 0, 0.06]}><boxGeometry args={[0.06, 0.22, 0.03]} /><meshStandardMaterial color="#d84c72" /></mesh></group>
  </VenueShell>;
}

function EstateOffice() {
  return <VenueShell width={3.4} height={2.15} wall="#f2f0e8" roof="#32836b" accent="#b48a42" portal>
    {[-1.35, 1.35].map(x => <mesh key={x} position={[x, 0.92, 1.2]} castShadow><boxGeometry args={[0.18, 1.65, 0.2]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
    <group position={[0, 1.48, 1.23]}><mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.34, 0.34, 0.08]} /><meshStandardMaterial color="#fff4cf" /></mesh><mesh position={[0, -0.13, 0.05]}><boxGeometry args={[0.3, 0.25, 0.05]} /><meshStandardMaterial color="#fff4cf" /></mesh></group>
  </VenueShell>;
}

function FarmHouse() {
  return <VenueShell width={3.7} depth={2.25} height={1.65} wall="#e5c693" roof="#9c4f36" accent="#627b3d">
    {[-1.15, 0, 1.15].map(x => <mesh key={x} position={[x, 0.78, 1.17]}><boxGeometry args={[0.07, 1.45, 0.08]} /><meshStandardMaterial color="#6e4b31" /></mesh>)}
    <mesh position={[0, 1.92, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 3.55, 8]} /><meshStandardMaterial color="#6e4b31" /></mesh>
    {[-1.4, 1.4].map(x => <group key={x} position={[x, 0, 1.65]}><mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.19, 0.15, 0.45, 12]} /><meshStandardMaterial color="#9b6944" /></mesh><mesh position={[0, 0.47, 0]}><torusGeometry args={[0.13, 0.025, 6, 16]} /><meshStandardMaterial color="#6e4b31" /></mesh></group>)}
    <group position={[-2, 0, 0.4]}>{[0, 0.6, 1.2].map(y => <mesh key={y} position={[0, 0.35 + y, 0]}><boxGeometry args={[0.65, 0.06, 1.5]} /><meshStandardMaterial color="#71834b" /></mesh>)}</group>
  </VenueShell>;
}

function LakeLodge() {
  return <VenueShell width={3.5} depth={2.25} height={1.8} wall="#b98a58" roof="#447b72" accent="#e8c766" portal>
    {[-1.45, 1.45].map(x => <mesh key={x} position={[x, 0.75, 1.28]} castShadow><cylinderGeometry args={[0.07, 0.09, 1.5, 8]} /><meshStandardMaterial color="#684b32" /></mesh>)}
    <mesh position={[0, 0.16, 1.65]} receiveShadow><boxGeometry args={[3.4, 0.12, 1.05]} /><meshStandardMaterial color="#8a623e" /></mesh>
    <group position={[1.12, 1.15, 1.18]}><mesh><torusGeometry args={[0.25, 0.07, 8, 20]} /><meshStandardMaterial color="#f3eee0" /></mesh>{[0, Math.PI / 2].map(r => <mesh key={r} rotation={[0, 0, r]}><boxGeometry args={[0.11, 0.55, 0.06]} /><meshStandardMaterial color="#d9674f" /></mesh>)}</group>
  </VenueShell>;
}

function Cafe() {
  return <VenueShell width={3.2} height={1.8} wall="#f7ead7" roof="#9a6039" accent="#d77a36">
    <mesh position={[0, 1.25, 1.35]} rotation={[0.35, 0, 0]} castShadow><boxGeometry args={[3.1, 0.06, 0.7]} /><meshToonMaterial color="#e9f0dc" /></mesh>
    <group position={[2.1, 0, 0.7]}><mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.035, 0.05, 0.9, 8]} /><meshStandardMaterial color="#67574a" /></mesh><mesh position={[0, 1.2, 0]}><coneGeometry args={[0.85, 0.35, 12]} /><meshToonMaterial color="#e1a14f" /></mesh><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.45, 0.45, 0.07, 16]} /><meshStandardMaterial color="#f5eee0" /></mesh></group>
  </VenueShell>;
}

function FashionShop() {
  return <VenueShell width={3.3} height={2} wall="#ffe3ef" roof="#c8517c" accent="#d96191">
    <mesh position={[0, 1.35, 1.35]} rotation={[0.35, 0, 0]} castShadow><boxGeometry args={[3.2, 0.06, 0.7]} /><meshToonMaterial color="#f7a8c3" /></mesh>
    <group position={[1.85, 0, 1.1]}><mesh position={[0, 0.62, 0]}><capsuleGeometry args={[0.18, 0.5, 4, 10]} /><meshStandardMaterial color="#f7f2e8" /></mesh><mesh position={[0, 1.12, 0]}><sphereGeometry args={[0.16, 12, 8]} /><meshStandardMaterial color="#e8c7a7" /></mesh><mesh position={[0, 0.65, 0]}><coneGeometry args={[0.34, 0.65, 12]} /><meshToonMaterial color="#58a6a0" /></mesh></group>
  </VenueShell>;
}

function Venue({ label, position, rotation = 0, labelHeight, onEnter, children }: {
  label: string; position: [number, number, number]; rotation?: number; labelHeight: number;
  onEnter: () => void; children: ReactNode;
}) {
  const text = useRef<HTMLSpanElement>(null);
  useFrame(({camera})=>{
    if(text.current){const show=camera.position.y<6 && Math.hypot(camera.position.x-position[0],camera.position.z-position[2])<19;const display=show?'':'none';if(text.current.style.display!==display)text.current.style.display=display;}
  });
  return <group name="city-building" position={position} rotation={[0, rotation, 0]} onClick={e => { e.stopPropagation(); onEnter(); }}>
    {children}
    <Html position={[0, labelHeight, 0]} center><span ref={text}><Button size="sm" variant="secondary" className="pointer-events-auto whitespace-nowrap border-2 border-teal font-bold shadow-card" onClick={onEnter}>{label}</Button></span></Html>
  </group>;
}

function Walkways() {
  const paving = usePavingTexture();
  const paths: { p: [number, number, number]; size: [number, number] }[] = [
    { p: [0, -0.105, 6.2], size: [1.3, 8] }, { p: [-5.4, -0.104, 4.5], size: [1, 7] },
    { p: [7.7, -0.103, 2.5], size: [1, 7] }, { p: [-7.7, -0.102, 2.5], size: [1, 7] },
    { p: [0, -0.101, -5.4], size: [16, 1] },
  ];
  return <>{paths.map((path, i) => <mesh key={i} position={path.p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={path.size} /><meshStandardMaterial map={paving} roughness={0.9} /></mesh>)}</>;
}

export function TownSquare({ x, z, onShop, onZone }: {
  x: number; z: number; onShop?: (feature: string) => void; onZone?: (zone: WorldZone) => void;
}) {
  const paving = usePavingTexture();
  const travel = (zone: WorldZone, fallback: string) => () => onZone ? onZone(zone) : onShop?.(fallback);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[5.4, 64]} /><meshStandardMaterial map={paving} roughness={0.75} /></mesh>
      <mesh position={[0,-0.2,0]} receiveShadow><cylinderGeometry args={[5.45,5.45,0.14,64]}/><meshStandardMaterial color="#c8bdab" roughness={0.9}/></mesh>
      <mesh position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><ringGeometry args={[1.7, 2.1, 64]} /><meshStandardMaterial color="#d9a066" roughness={0.7} /></mesh>
      <mesh position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><ringGeometry args={[3.6, 3.85, 64]} /><meshStandardMaterial color="#c98d58" roughness={0.7} /></mesh>
      <Walkways />
      <Fountain />
      <Venue label="Ngân hàng" position={[-7.5, 0, -5.5]} labelHeight={3.55} onEnter={() => onShop?.("bank")}><Bank /></Venue>
      <Venue label="Thời trang" position={[0, 0, -8.2]} labelHeight={3.35} onEnter={() => onShop?.("wardrobe")}><FashionShop /></Venue>
      <Venue label="Cà phê" position={[7.5, 0, -5.5]} labelHeight={3.2} onEnter={() => onShop?.("social")}><Cafe /></Venue>
      <Venue label="Về vườn" position={[-5.6, 0, 8.4]} rotation={Math.PI} labelHeight={3} onEnter={() => onShop?.("farm")}><FarmHouse /></Venue>
      <Venue label="Game Center" position={[0, 0, 10.3]} rotation={Math.PI} labelHeight={3.9} onEnter={() => onShop?.("arcade")}><GameCenter /></Venue>
      <Venue label="Khu đất & nhà" position={[10, 0, 5.6]} rotation={Math.PI} labelHeight={3.55} onEnter={travel("home", "map")}><EstateOffice /></Venue>
      <Venue label="Bờ hồ & cắm trại" position={[-10, 0, 5.6]} rotation={Math.PI} labelHeight={3.2} onEnter={travel("lake", "fishing")}><LakeLodge /></Venue>
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return <Palm key={i} x={Math.cos(a) * 4.7} z={Math.sin(a) * 4.7} s={0.9 + (i % 3) * 0.12} />; })}
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <Lamp key={i} x={Math.cos(a) * 3} z={Math.sin(a) * 3} />; })}
      {Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; return <Bench key={i} x={Math.cos(a) * 2.5} z={Math.sin(a) * 2.5} ry={-a - Math.PI / 2} />; })}
    </group>
  );
}
