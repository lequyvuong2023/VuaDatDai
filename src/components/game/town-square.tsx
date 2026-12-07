import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { SceneHtml as Html } from "./scene-label";

// Central Town Square: plaza, fountain, palms, lamps and storefronts, drawn in a Play Together-like toon style.
// Scene colors live here because three.js materials need literal colors.

function Palm({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[i * 0.03, 0.18 + i * 0.32, 0]} rotation={[0, 0, -0.06 * i]} castShadow>
          <cylinderGeometry args={[0.07 - i * 0.008, 0.08 - i * 0.008, 0.34, 8]} /><meshStandardMaterial color={i % 2 ? "#9a6b3f" : "#b07c4a"} />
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
  const water = useRef<THREE.Mesh>(null);
  const jet = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (water.current) water.current.position.y = 0.2 + Math.sin(t * 2) * 0.012;
    if (jet.current) jet.current.scale.y = 1 + Math.sin(t * 6) * 0.12;
  });
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.35, 0.26, 40]} /><meshStandardMaterial color="#f1e6d2" roughness={0.6} /></mesh>
      <mesh ref={water} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.12, 40]} /><meshStandardMaterial color="#5cc6ea" roughness={0.08} metalness={0.2} transparent opacity={0.88} /></mesh>
      <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.12, 0.2, 0.7, 16]} /><meshStandardMaterial color="#e8dcc6" /></mesh>
      <mesh position={[0, 0.86, 0]} castShadow><cylinderGeometry args={[0.5, 0.35, 0.1, 28]} /><meshStandardMaterial color="#f1e6d2" /></mesh>
      <mesh ref={jet} position={[0, 1.15, 0]}><coneGeometry args={[0.16, 0.55, 14, 1, true]} /><meshStandardMaterial color="#bfeeff" transparent opacity={0.6} emissive="#9fe3ff" emissiveIntensity={0.3} /></mesh>
    </group>
  );
}

const SHOPS: { feature: string; name: string; wall: string; awning: string; roof: string; angle: number }[] = [
  { feature: "bank", name: "Ngân hàng", wall: "#fff4dc", awning: "#2f80ed", roof: "#3d5a80", angle: 0 },
  { feature: "wardrobe", name: "Thời trang", wall: "#ffe3ef", awning: "#ff6fa5", roof: "#d94f84", angle: Math.PI / 2 },
  { feature: "social", name: "Cà phê", wall: "#f7ead7", awning: "#e67e22", roof: "#8e5b34", angle: Math.PI },
  { feature: "fishing", name: "Câu cá", wall: "#e3f6ff", awning: "#1fb5a8", roof: "#16807a", angle: -Math.PI / 2 },
];

function Shop({ wall, awning, roof }: { wall: string; awning: string; roof: string }) {
  const win = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ scene }) => { if (win.current) win.current.emissiveIntensity = scene.userData["night"] ? 1.3 : 0.1; });
  return (
    <group>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 1.5, 1.4]} /><meshStandardMaterial color={wall} roughness={0.8} /></mesh>
      <mesh position={[0, 1.75, 0]} castShadow><boxGeometry args={[2.0, 0.5, 1.2]} /><meshStandardMaterial color={wall} roughness={0.8} /></mesh>
      <mesh position={[0, 2.12, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[1.45, 0.5, 4]} /><meshToonMaterial color={roof} /></mesh>
      <mesh position={[0, 0.55, 0.705]}><planeGeometry args={[1.7, 0.75]} /><meshStandardMaterial ref={win} color="#bfe6ff" emissive="#ffd27a" emissiveIntensity={0.1} metalness={0.3} roughness={0.1} /></mesh>
      <mesh position={[0, 1.08, 0.86]} rotation={[0.45, 0, 0]} castShadow>
        <boxGeometry args={[2.3, 0.04, 0.5]} /><meshToonMaterial color={awning} />
      </mesh>
      {[-0.9, -0.3, 0.3, 0.9].map((x) => <mesh key={x} position={[x, 1.08, 0.865]} rotation={[0.45, 0, 0]}><boxGeometry args={[0.22, 0.045, 0.5]} /><meshToonMaterial color="#ffffff" /></mesh>)}
      <mesh position={[0, 1.38, 0.71]}><boxGeometry args={[1.3, 0.24, 0.04]} /><meshStandardMaterial color={awning} /></mesh>
    </group>
  );
}

export function TownSquare({ x, z, onShop }: { x: number; z: number; onShop?: (feature: string) => void }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[5.4, 64]} /><meshStandardMaterial color="#efe2c8" roughness={0.75} /></mesh>
      <mesh position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><ringGeometry args={[1.7, 2.1, 64]} /><meshStandardMaterial color="#d9a066" roughness={0.7} /></mesh>
      <mesh position={[0, -0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><ringGeometry args={[3.6, 3.85, 64]} /><meshStandardMaterial color="#c98d58" roughness={0.7} /></mesh>
      <Fountain />
      <group position={[6,0,8]} scale={1.4} name="city-building" onClick={e=>{e.stopPropagation();onShop?.('arcade');}}>
        <Shop wall="#c8eaf2" awning="#e95973" roof="#358f98"/>
        <Html position={[0,2.8,0]} center><Button size="sm" variant="secondary" className="pointer-events-auto whitespace-nowrap border-2 border-teal font-bold shadow-card" onClick={()=>onShop?.('arcade')}>🎮 Game Center</Button></Html>
      </group>
      {SHOPS.map((s) => (
        <group key={s.name} rotation={[0, s.angle, 0]}><group position={[0, -0.1, -6.6]} onClick={(e) => { e.stopPropagation(); onShop?.(s.feature); }} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}><Shop wall={s.wall} awning={s.awning} roof={s.roof} />
          <Html position={[0, 2.7, 0]} center><Button size="sm" variant="secondary" onClick={() => onShop?.(s.feature)} className="pointer-events-auto whitespace-nowrap border-2 border-teal font-extrabold shadow-card">{s.name}</Button></Html></group></group>
      ))}
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return <Palm key={i} x={Math.cos(a) * 4.7} z={Math.sin(a) * 4.7} s={0.9 + (i % 3) * 0.12} />; })}
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <Lamp key={i} x={Math.cos(a) * 3.0} z={Math.sin(a) * 3.0} />; })}
      {Array.from({ length: 4 }, (_, i) => { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; return <Bench key={i} x={Math.cos(a) * 2.5} z={Math.sin(a) * 2.5} ry={-a - Math.PI / 2} />; })}
    </group>
  );
}
