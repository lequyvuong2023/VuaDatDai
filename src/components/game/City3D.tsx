import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Environment, Lightformer, OrbitControls, ContactShadows } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Plot, Terrain } from "@/lib/game";
import { GRID, gameHour, weatherAt } from "@/lib/game";

// Scene colors live here because three.js materials need literal colors, not CSS classes.
const TERRAIN_COLOR: Record<Terrain, string> = {
  plain: "#9cc46a", forest: "#5d8f4e", river: "#6fb3d6", center: "#e3c98a",
};
const OWN = "#f2b632", OTHER = "#c0573f", SELECT = "#ffffff";
const SIZE = 1.1;

function Tree({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.18, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 0.36]} /><meshStandardMaterial color="#7a5232" /></mesh>
      <mesh position={[0, 0.45, 0]} castShadow><coneGeometry args={[0.18, 0.45, 7]} /><meshStandardMaterial color="#3f7a3a" flatShading /></mesh>
    </group>
  );
}

function Building({ type, level, seed }: { type: string; level: number; seed: number }) {
  const wall = (["#f4e6cf", "#e8d3b5", "#f0dcc8", "#dde4ea"] as const)[seed % 4] ?? "#f4e6cf";
  if (type === "farm") {
    return (
      <group>
        {[-0.25, 0, 0.25].map((x) => (
          <mesh key={x} position={[x, 0.06, 0]} castShadow><boxGeometry args={[0.16, 0.12, 0.8]} /><meshStandardMaterial color="#c9a63f" /></mesh>
        ))}
        <mesh position={[0.3, 0.2, 0.3]} castShadow><boxGeometry args={[0.2, 0.4, 0.2]} /><meshStandardMaterial color="#b0442f" /></mesh>
      </group>
    );
  }
  if (type === "house") {
    const h = 0.3 + level * 0.12;
    return (
      <group>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.6, h, 0.6]} /><meshStandardMaterial color={wall} /></mesh>
        <mesh position={[0, h + 0.16, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.5, 0.32, 4]} /><meshStandardMaterial color="#b5482f" flatShading /></mesh>
        <mesh position={[0, 0.1, 0.301]}><planeGeometry args={[0.14, 0.2]} /><meshStandardMaterial color="#6b4428" /></mesh>
      </group>
    );
  }
  if (type === "shop") {
    const h = 0.35 + level * 0.1;
    return (
      <group>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.75, h, 0.6]} /><meshStandardMaterial color={wall} /></mesh>
        <mesh position={[0, h * 0.55, 0.36]} rotation={[0.5, 0, 0]} castShadow><boxGeometry args={[0.8, 0.03, 0.22]} /><meshStandardMaterial color={seed % 2 ? "#d94b3d" : "#2f8f6b"} /></mesh>
        <mesh position={[0, 0.14, 0.301]}><planeGeometry args={[0.6, 0.22]} /><meshStandardMaterial color="#9fd3e8" emissive="#4a7f99" emissiveIntensity={0.3} /></mesh>
      </group>
    );
  }
  const h = 1 + level * 0.45;
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.7, h, 0.7]} /><meshStandardMaterial color="#cfd8df" metalness={0.3} roughness={0.4} /></mesh>
      {Array.from({ length: Math.floor(h / 0.2) }).map((_, i) => (
        <mesh key={i} position={[0, 0.15 + i * 0.2, 0.352]}><planeGeometry args={[0.55, 0.08]} /><meshStandardMaterial color="#7fb4d1" emissive="#3d6c8a" emissiveIntensity={0.4} /></mesh>
      ))}
      <mesh position={[0, h + 0.05, 0]}><boxGeometry args={[0.5, 0.1, 0.5]} /><meshStandardMaterial color="#8a98a3" /></mesh>
    </group>
  );
}


const DAY_SKY = new THREE.Color("#cfe6f2"), DUSK_SKY = new THREE.Color("#f0a873"), NIGHT_SKY = new THREE.Color("#0f1a33"), RAIN_SKY = new THREE.Color("#8e9aa6");

// Moves the sun, tints sky/fog and dims lights following the in-game clock and weather.
function DayNight() {
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame(({ scene }) => {
    const h = gameHour(), w = weatherAt();
    const a = ((h - 6) / 12) * Math.PI; // sunrise 6h, sunset 18h
    const height = Math.sin(a);
    const day = THREE.MathUtils.clamp(height * 2.5, 0, 1);
    const dusk = THREE.MathUtils.clamp(1 - Math.abs(height) * 4, 0, 1) * (h > 4 && h < 20 ? 1 : 0);
    tmp.copy(NIGHT_SKY).lerp(DAY_SKY, day).lerp(DUSK_SKY, dusk * 0.6);
    if (w !== "sun") tmp.lerp(RAIN_SKY, (w === "rain" ? 0.6 : 0.35) * day);
    if (scene.background instanceof THREE.Color) scene.background.copy(tmp);
    if (scene.fog) scene.fog.color.copy(tmp);
    const dim = w === "rain" ? 0.45 : w === "cloud" ? 0.7 : 1;
    if (sun.current) {
      sun.current.position.set(Math.cos(a) * 14, Math.max(1, height * 14), 6);
      sun.current.intensity = 1.7 * day * dim + 0.08;
      sun.current.color.set(dusk > 0.3 ? "#ffb070" : "#fff4e0");
    }
    if (hemi.current) hemi.current.intensity = 0.15 + 0.55 * day * dim;
    scene.userData["night"] = day < 0.25;
  });
  return (<>
    <hemisphereLight ref={hemi} args={["#fff6e0", "#7a9a6a", 0.6]} />
    <directionalLight ref={sun} position={[8, 14, 6]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} />
  </>);
}

// Rain streaks, shown only when the weather is rainy.
function Rain() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(), n = 1500, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = (Math.random() - 0.5) * 16; arr[i * 3 + 1] = Math.random() * 10; arr[i * 3 + 2] = (Math.random() - 0.5) * 16; }
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3)); return g;
  }, []);
  useFrame((_, d) => {
    if (!ref.current) return;
    ref.current.visible = weatherAt() === "rain";
    if (!ref.current.visible) return;
    const pos = geo.attributes["position"] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - Math.min(d, 0.05) * 12; if (y < 0) y = 10; pos.setY(i, y); }
    pos.needsUpdate = true;
  });
  return <points ref={ref} geometry={geo}><pointsMaterial color="#c8dcf0" size={0.04} transparent opacity={0.7} /></points>;
}

// Street lamps that switch on at night.
function Lamps({ off }: { off: number }) {
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  useFrame(({ scene }) => { for (const m of mats.current) m.emissiveIntensity = scene.userData["night"] ? 2 : 0; });
  const spots = useMemo(() => { const r: [number, number][] = []; for (let i = 0; i < GRID; i += 3) for (let j = 0; j < GRID; j += 3) r.push([i * SIZE - off + SIZE / 2, j * SIZE - off + SIZE / 2]); return r; }, [off]);
  return <>{spots.map(([x, z], i) => (
    <group key={i} position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.015, 0.015, 0.6]} /><meshStandardMaterial color="#3a3f45" /></mesh>
      <mesh position={[0, 0.62, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial ref={(m) => { if (m) mats.current[i] = m; }} color="#fff3c4" emissive="#ffcc66" emissiveIntensity={0} /></mesh>
    </group>))}</>;
}

// Townsfolk walking along the gaps between plots.
function Walkers({ off }: { off: number }) {
  const group = useRef<THREE.Group>(null);
  const people = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    lane: (i % GRID) * SIZE - off + SIZE / 2, axis: i % 2, speed: 0.25 + ((i * 37) % 10) / 25, phase: i * 1.7,
    color: ["#d94b3d", "#2f6fb0", "#e0b23a", "#3f9a5a", "#8b5cb8", "#f08a4b"][i % 6] ?? "#d94b3d",
  })), [off]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, span = GRID * SIZE;
    group.current?.children.forEach((c, i) => {
      const p = people[i]; if (!p) return;
      const s = ((t * p.speed + p.phase) % span) - span / 2;
      if (p.axis) c.position.set(p.lane, Math.abs(Math.sin(t * 8 + i)) * 0.02, s); else c.position.set(s, Math.abs(Math.sin(t * 8 + i)) * 0.02, p.lane);
      c.rotation.y = p.axis ? 0 : Math.PI / 2;
    });
  });
  return <group ref={group}>{people.map((p, i) => (
    <group key={i}>
      <mesh position={[0, 0.09, 0]} castShadow><capsuleGeometry args={[0.035, 0.08, 4, 8]} /><meshStandardMaterial color={p.color} /></mesh>
      <mesh position={[0, 0.19, 0]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#f1c9a5" /></mesh>
    </group>))}</group>;
}

export default function City3D({ plots, me, selected, onSelect }: { plots: Plot[]; me: string; selected: number | null; onSelect: (id: number) => void }) {
  const off = ((GRID - 1) * SIZE) / 2;
  const trees = useMemo(() => plots.filter((p) => p.terrain === "forest" && !p.building), [plots]);
  return (
    <Canvas shadows camera={{ position: [9, 10, 11], fov: 40 }} dpr={[1, 1.75]}>
      <color attach="background" args={["#cfe6f2"]} />
      <fog attach="fog" args={["#cfe6f2", 22, 40]} />
      <DayNight />
      <Rain />
      <Lamps off={off} />
      <Walkers off={off} />
      <Environment resolution={64}>
        <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[10, 10, 1]} />
        <Lightformer intensity={0.8} color="#ffd9a0" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} /><meshStandardMaterial color="#8fb06a" />
      </mesh>
      {plots.map((p) => {
        const x = (p.id % GRID) * SIZE - off, z = Math.floor(p.id / GRID) * SIZE - off;
        const ring = selected === p.id ? SELECT : p.owner_id === me ? OWN : p.owner_id ? OTHER : null;
        return (
          <group key={p.id} position={[x, 0, z]}
            onClick={(e) => { e.stopPropagation(); onSelect(p.id); }}
            onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
            onPointerOut={() => { document.body.style.cursor = ""; }}>
            <mesh position={[0, -0.08, 0]} receiveShadow>
              <boxGeometry args={[SIZE * 0.96, p.terrain === "river" ? 0.1 : 0.16, SIZE * 0.96]} />
              <meshStandardMaterial color={TERRAIN_COLOR[p.terrain]} roughness={p.terrain === "river" ? 0.2 : 0.9} />
            </mesh>
            {ring && (
              <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[SIZE * 0.4, SIZE * 0.48, 4, 1, Math.PI / 4]} />
                <meshBasicMaterial color={ring} />
              </mesh>
            )}
            {p.building && <Building type={p.building} level={p.level} seed={p.id} />}
          </group>
        );
      })}
      {trees.flatMap((p) => {
        const x = (p.id % GRID) * SIZE - off, z = Math.floor(p.id / GRID) * SIZE - off;
        return [<Tree key={`${p.id}a`} x={x - 0.2} z={z - 0.15} />, <Tree key={`${p.id}b`} x={x + 0.2} z={z + 0.2} />];
      })}
      <ContactShadows position={[0, 0.01, 0]} opacity={0.25} scale={14} blur={2} far={4} />
      <OrbitControls makeDefault maxPolarAngle={1.2} minDistance={6} maxDistance={24} enablePan />
    </Canvas>
  );
}
