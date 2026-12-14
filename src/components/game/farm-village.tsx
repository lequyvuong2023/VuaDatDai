import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Button } from "@/components/ui/button";
import { useGraphics } from "@/hooks/use-graphics";
import { canHarvest, farmProgress, type FarmBed, type FarmItem } from "@/lib/farm";
import { gameHour } from "@/lib/game";
import { LivingWater } from "./living-water";
import { SceneQuality } from "./scene-quality";

type Vec = [number, number, number];
const ROLES = ["grass", "leaf", "bamboo", "earth", "path", "wood", "roof", "wall", "water", "pink", "cream", "dark"] as const;
type Role = typeof ROLES[number];
type Palette = Record<Role, THREE.Color>;
export function villageSlot(slot: number): Vec {
  if (slot < 9) return [-2.35 + (slot % 3) * 1.72, 0.15 + Math.floor(slot / 3) * 0.18, 0.15 + Math.floor(slot / 3) * 1.48];
  return [3.15, 0.12, -0.15 + (slot - 9) * 1.55];
}
function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement), canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  return Object.fromEntries(ROLES.map(role => {
    if (!ctx) return [role, new THREE.Color()];
    ctx.fillStyle = css.getPropertyValue(`--farm-${role}`).trim(); ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [role, new THREE.Color().setRGB((d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255, THREE.SRGBColorSpace)];
  })) as Palette;
}
/** Batched scenery only; no farm rows or prices are changed by rendering. */
export function buildFarmVillage() {
  const buckets = new Map<Role, THREE.BufferGeometry[]>();
  const put = (role: Role, g: THREE.BufferGeometry, p: Vec, scale: Vec = [1, 1, 1], rotation: Vec = [0, 0, 0]) => {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale)));
    const flat = g.index ? g.toNonIndexed() : g; if (flat !== g) g.dispose(); flat.deleteAttribute("uv");
    const bucket = buckets.get(role) ?? []; bucket.push(flat); buckets.set(role, bucket);
  };
  const box = (r: Role, p: Vec, s: Vec, rot: Vec = [0, 0, 0]) => put(r, new THREE.BoxGeometry(...s), p, [1, 1, 1], rot);
  const orb = (r: Role, p: Vec, s: Vec) => put(r, new THREE.IcosahedronGeometry(1, 1), p, s);
  const pole = (r: Role, p: Vec, radius: number, h: number) => put(r, new THREE.CylinderGeometry(radius, radius * 1.15, h, 7), p);
  // A floating garden island, layered earth edges and stepped terraces.
  put("earth", new THREE.CylinderGeometry(7, 6.4, 0.7, 48), [0, -0.5, 0], [1, 1, 0.8]);
  put("grass", new THREE.CylinderGeometry(7, 7, 0.14, 48), [0, -0.08, 0], [1, 1, 0.8]);
  for (let row = 0; row < 3; row++) {
    box("earth", [-0.63, row * 0.18, 0.15 + row * 1.48], [5.3, 0.32, 1.3]);
    box("grass", [-0.63, 0.17 + row * 0.18, 0.15 + row * 1.48], [5.3, 0.025, 1.3]);
    for (let k = 0; k < 11; k++) box("cream", [-3.08 + k * 0.49, row * 0.18 + 0.06, 0.83 + row * 1.48], [0.42, 0.14, 0.12]);
  }
  box("path", [0.4, 0.006, -1.25], [8.4, 0.04, 0.65]);
  box("path", [1.95, 0.04, 1.8], [0.55, 0.08, 5.2]);
  for (let k = 0; k < 7; k++) box("cream", [1.95, 0.08 + k * 0.04, -0.65 + k * 0.57], [0.52, 0.04, 0.25]);
  // Three-bay Vietnamese house, raised brick courtyard, tiled gable roof.
  box("roof", [-0.8, 0.08, -3], [4.35, 0.18, 2.5]);
  box("wall", [-0.8, 0.86, -3.48], [3.5, 1.45, 1.35]);
  box("wood", [-0.8, 0.83, -2.79], [3.48, 1.32, 0.04]);
  for (let bay = 0; bay < 3; bay++) {
    const x = -1.95 + bay * 1.15;
    box("dark", [x, 0.76, -2.755], [0.7, 1.1, 0.035]);
    for (let j = 0; j < 5; j++) box("wood", [x - 0.3 + j * 0.15, 0.78, -2.715], [0.095, 1.05, 0.04]);
    pole("wood", [x - 0.5, 0.93, -2.22], 0.047, 1.7);
  }
  for (const side of [-1, 1]) {
    box("roof", [-0.8, 1.93, -3.32 + side * 0.68], [4.25, 0.12, 1.57], [side * 0.43, 0, 0]);
    for (let i = 0; i < 28; i++) box("earth", [-2.84 + i * 0.15, 1.97, -3.32 + side * 0.68], [0.045, 0.035, 1.58], [side * 0.43, 0, 0]);
  }
  box("roof", [-0.8, 2.3, -3.32], [4.4, 0.12, 0.14]);
  // Water jar, coconut dipper, stove and woven drying trays.
  orb("earth", [1.1, 0.42, -2.2], [0.29, 0.38, 0.29]);
  put("dark", new THREE.TorusGeometry(0.15, 0.035, 6, 16), [1.1, 0.76, -2.2], [1, 1, 1], [Math.PI / 2, 0, 0]);
  box("wood", [1.42, 0.72, -2.2], [0.5, 0.025, 0.025], [0, 0, 0.3]);
  box("cream", [-3.4, 0.3, -2.1], [0.65, 0.6, 0.65]);
  box("dark", [-3.4, 0.28, -1.765], [0.3, 0.28, 0.02]);
  pole("dark", [-3.4, 0.7, -2.1], 0.26, 0.22);
  put("cream", new THREE.ConeGeometry(0.29, 0.12, 12), [-3.4, 0.87, -2.1]);
  for (let i = 0; i < 3; i++) {
    put("path", new THREE.CylinderGeometry(0.32, 0.32, 0.025, 18), [-1.9 + i * 0.82, 0.2, -1.7]);
    for (let j = 0; j < 8; j++) pole("cream", [-2.08 + i * 0.82 + (j % 4) * 0.12, 0.24, -1.83 + Math.floor(j / 4) * 0.19], 0.035, 0.035);
  }
  // Lotus pond, a bamboo footbridge, stepping stones.
  put("path", new THREE.CylinderGeometry(1.55, 1.65, 0.16, 24), [-4.7, -0.04, 1.25], [0.95, 1, 1.45]);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, x = -4.7 + Math.cos(a) * 0.95, z = 1.25 + Math.sin(a) * 1.3;
    put("leaf", new THREE.CircleGeometry(0.23, 9), [x, 0.075, z], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    for (let j = 0; j < 6; j++) orb("pink", [x + Math.cos(j) * 0.08, 0.14, z + Math.sin(j) * 0.08], [0.07, 0.1, 0.045]);
  }
  box("water", [-4.55, 0.025, -1.9], [0.55, 0.03, 3.9]);
  for (let k = 0; k < 10; k++) box("bamboo", [-5.15 + k * 0.14, 0.17, -1.1], [0.12, 0.08, 0.62]);
  for (const x of [-5.13, -3.87]) for (const z of [-1.38, -0.82]) pole("bamboo", [x, 0.38, z], 0.035, 0.7);
  for (const z of [-1.38, -0.82]) box("bamboo", [-4.5, 0.7, z], [1.4, 0.035, 0.035]);
  // Bamboo grove, flowering trees and tall areca palms.
  for (let i = 0; i < 22; i++) {
    const x = -5.9 + (i % 4) * 0.25, z = -3.65 + Math.floor(i / 4) * 0.34, h = 1.65 + (i % 5) * 0.2;
    pole("bamboo", [x, h / 2, z], 0.028, h);
    for (let j = 0; j < 3; j++) orb("leaf", [x + Math.sin(i + j) * 0.23, h * 0.65 + j * 0.22, z], [0.38, 0.13, 0.15]);
  }
  for (const [x, z] of [[-5.1, 3.6], [4.6, -3.2], [5.3, 2.9]] as [number, number][]) {
    pole("wood", [x, 0.75, z], 0.11, 1.5);
    for (let j = 0; j < 5; j++) orb(j % 2 ? "pink" : "leaf", [x + Math.cos(j * 2.4) * 0.45, 1.75 + (j % 2) * 0.25, z + Math.sin(j * 2.4) * 0.38], [0.65, 0.55, 0.65]);
  }
  for (const x of [-2.9, 1.7]) {
    pole("wood", [x, 1.5, -4.1], 0.06, 3);
    for (let j = 0; j < 7; j++) orb("leaf", [x + Math.cos(j) * 0.5, 2.9, -4.1 + Math.sin(j) * 0.5], [0.7, 0.075, 0.17]);
  }
  // Gourd trellis and fenced animal pens.
  for (const x of [2.2, 4.5]) for (const z of [-2.2, -1.25]) pole("bamboo", [x, 0.8, z], 0.035, 1.6);
  for (let i = 0; i < 8; i++) box("bamboo", [2.2 + i * 0.33, 1.6, -1.7], [0.025, 0.025, 1.05]);
  for (let i = 0; i < 7; i++) {
    orb("leaf", [2.28 + i * 0.32, 1.65, -1.6 + Math.sin(i) * 0.28], [0.35, 0.055, 0.3]);
    orb("bamboo", [2.3 + i * 0.3, 1.38, -1.55], [0.075, 0.23, 0.075]);
  }
  for (let slot = 9; slot < 12; slot++) {
    const [x, y, z] = villageSlot(slot);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) pole("wood", [x + side * 0.7, y + 0.22, z - 0.54 + k * 0.36], 0.025, 0.44);
      box("wood", [x + side * 0.7, y + 0.38, z], [0.04, 0.035, 1.2]);
    }
  }
  // Tea table, stools and ceramic cups.
  pole("wood", [0.2, 0.31, 4.4], 0.36, 0.08);
  pole("wood", [0.2, 0.15, 4.4], 0.06, 0.3);
  for (let i = 0; i < 3; i++) pole("cream", [0.04 + i * 0.15, 0.39, 4.4], 0.035, 0.075);
  for (const x of [-0.45, 0.85]) pole("wood", [x, 0.16, 4.4], 0.16, 0.3);
  // Low grassy hills behind the house (do not obscure the garden).
  for (let i = 0; i < 5; i++) orb(i % 2 ? "bamboo" : "grass", [-5 + i * 2.5, 0.05, -5], [2, 0.7 + (i % 2) * 0.4, 1.3]);
  return [...buckets].map(([role, geometries]) => {
    const geometry = mergeGeometries(geometries); geometries.forEach(g => g.dispose());
    if (!geometry) throw new Error("Không ghép được cảnh nông trại");
    return { role, geometry };
  });
}
function Leaf({ color, p, scale = 1 }: { color: THREE.Color; p: Vec; scale?: number }) {
  return <mesh position={p} rotation={[0, 0, -0.5]} scale={[0.14 * scale, 0.32 * scale, 0.08 * scale]} castShadow><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial color={color} roughness={0.9} /></mesh>;
}
function Crop({ item, progress, colors }: { item: FarmItem; progress: number; colors: Palette }) {
  const growth = 0.25 + progress * 0.75;
  const grain = /corn|rice|wheat/.test(item.id), red = /tomato|chili|strawberry/.test(item.id);
  return <group scale={growth}>{Array.from({ length: 6 }, (_, i) => <group key={i} position={[-0.45 + (i % 3) * 0.43, 0, -0.28 + Math.floor(i / 3) * 0.5]}>
    <mesh position={[0, grain ? 0.32 : 0.13, 0]} castShadow><cylinderGeometry args={[0.015, 0.02, grain ? 0.64 : 0.26, 5]} /><meshStandardMaterial color={colors.bamboo} /></mesh>
    <Leaf color={colors.leaf} p={[-0.08, 0.22, 0]} /><group rotation={[0, Math.PI, 0]}><Leaf color={colors.leaf} p={[-0.08, 0.2, 0]} /></group>
    {progress > 0.35 && <mesh position={[0, grain ? 0.54 : 0.11, 0.04]} scale={grain ? [0.07, 0.22, 0.07] : [0.15, 0.13, 0.15]} castShadow><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color={red ? colors.roof : grain ? colors.cream : colors.earth} /></mesh>}
  </group>)}</group>;
}
function Animal({ cow, colors }: { cow: boolean; colors: Palette }) {
  return <group position={[0, 0.1, 0]} scale={cow ? 0.6 : 0.5}>
    <mesh position={[0, 0.42, 0]} scale={cow ? [0.63, 0.4, 0.33] : [0.32, 0.31, 0.3]} castShadow><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={colors.cream} /></mesh>
    <mesh position={[cow ? 0.51 : 0.22, 0.64, 0]} castShadow><sphereGeometry args={[cow ? 0.24 : 0.18, 10, 8]} /><meshStandardMaterial color={colors.cream} /></mesh>
    {[0.09, -0.09].map(z => <mesh key={z} position={[cow ? 0.69 : 0.34, 0.72, z]}><sphereGeometry args={[0.025, 7, 5]} /><meshStandardMaterial color={colors.dark} /></mesh>)}
    {cow ? [-0.37, 0.35].flatMap(x => [-0.2, 0.2].map(z => <mesh key={`${x}${z}`} position={[x, 0.19, z]}><cylinderGeometry args={[0.06, 0.05, 0.32, 6]} /><meshStandardMaterial color={colors.wood} /></mesh>)) : <><mesh position={[0.22, 0.82, 0]}><coneGeometry args={[0.07, 0.12, 5]} /><meshStandardMaterial color={colors.roof} /></mesh><mesh position={[0.4, 0.61, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.06, 0.15, 5]} /><meshStandardMaterial color={colors.earth} /></mesh></>}
  </group>;
}
function Helper({ colors, index, animate }: { colors: Palette; index: number; animate: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current || !animate) return;
    const t = clock.elapsedTime * 0.5 + index * Math.PI;
    ref.current.position.set(-0.65 + Math.cos(t) * 2.2, 0.13 + Math.abs(Math.sin(t * 9)) * 0.06, -1.23 + Math.sin(t) * 0.08);
    ref.current.rotation.y = Math.cos(t) > 0 ? -Math.PI / 2 : Math.PI / 2;
  });
  return <group ref={ref} position={[-0.6 + index * 1.3, 0.15, -1.23]} scale={0.65}>
    <mesh position={[0, 0.3, 0]} scale={[0.24, 0.32, 0.22]} castShadow><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={colors.cream} /></mesh>
    <mesh position={[0, 0.64, 0]} castShadow><coneGeometry args={[0.38, 0.2, 16]} /><meshStandardMaterial color={colors.path} /></mesh>
    {[-0.085, 0.085].map(x => <mesh key={x} position={[x, 0.39, 0.21]}><sphereGeometry args={[0.025, 7, 5]} /><meshStandardMaterial color={colors.dark} /></mesh>)}
    <mesh position={[0, 0.43, -0.04]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 1.1, 6]} /><meshStandardMaterial color={colors.bamboo} /></mesh>
    {[-0.48, 0.48].map(x => <group key={x}><mesh position={[x, 0.3, -0.04]}><cylinderGeometry args={[0.008, 0.008, 0.27, 5]} /><meshStandardMaterial color={colors.wood} /></mesh><mesh position={[x, 0.14, -0.04]}><cylinderGeometry args={[0.1, 0.08, 0.17, 8]} /><meshStandardMaterial color={colors.wood} /></mesh></group>)}
  </group>;
}
function Smoke({ colors, animate }: { colors: Palette; animate: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (!animate || !ref.current) return; ref.current.children.forEach((child, i) => { child.position.y = 1 + ((clock.elapsedTime * 0.18 + i * 0.24) % 1.5); child.position.x = -3.4 + Math.sin(clock.elapsedTime * 0.5 + i) * 0.1; }); });
  return <group ref={ref}>{[0, 1, 2, 3].map(i => <mesh key={i} position={[-3.4, 1.2 + i * 0.28, -2.1]} scale={[0.13 + i * 0.035, 0.1, 0.12]}><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial color={colors.cream} transparent opacity={0.18} depthWrite={false} /></mesh>)}</group>;
}
function Framing() {
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.fov = size.width / size.height > 1.7 ? 23 : 42;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}
function Village({ beds, items, now, selected, onSelect, animate }: VillageProps & { animate: boolean }) {
  const { settings } = useGraphics();
  const colors = useMemo(readPalette, []), scenery = useMemo(buildFarmVillage, []);
  useEffect(() => () => scenery.forEach(s => s.geometry.dispose()), [scenery]);
  const hour = gameHour(now), night = hour < 5 || hour > 19;
  return <>
    <Framing />
    <color attach="background" args={[colors.wall]} /><fog attach="fog" args={[colors.wall, 20, 42]} />
    <ambientLight intensity={night ? 0.65 : 1.25} /><hemisphereLight args={[colors.cream, colors.leaf, night ? 0.5 : 1.2]} />
    <directionalLight position={[-6, 12, 5]} intensity={night ? 0.7 : 2.5} castShadow={settings.shadows} shadow-mapSize={[settings.shadowSize, settings.shadowSize]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={0.035} />
    {night && <pointLight position={[-0.8, 1.4, -2.5]} color={colors.cream} intensity={5} distance={8} />}
    {scenery.map(s => <mesh key={s.role} geometry={s.geometry} castShadow receiveShadow><meshStandardMaterial color={colors[s.role]} roughness={0.9} flatShading /></mesh>)}
    <group scale={[0.95, 1, 1.45]}><LivingWater x={-4.95} z={0.86} radius={1.4} y={0.03} /></group>
    {Array.from({ length: 12 }, (_, slot) => {
      const bed = beds.find(b => b.slot === slot), item = items.find(i => i.id === bed?.item_id), p = villageSlot(slot);
      return <group key={slot} position={p} onClick={e => { e.stopPropagation(); onSelect(slot); }}>
        <mesh position={[0, 0.025, 0]} receiveShadow><boxGeometry args={[1.48, 0.12, 1.1]} /><meshStandardMaterial color={selected === slot ? colors.cream : slot < 9 ? colors.earth : colors.grass} /></mesh>
        {slot < 9 && [0, 1, 2, 3].map(i => <mesh key={i} position={[-0.55 + i * 0.36, 0.09, 0]}><boxGeometry args={[0.18, 0.05, 0.95]} /><meshStandardMaterial color={colors.wood} /></mesh>)}
        {item && bed && (item.kind === "animal" ? <Animal cow={item.id === "cow"} colors={colors} /> : <group position={[0, 0.1, 0]}><Crop item={item} progress={farmProgress(bed, now)} colors={colors} /></group>)}
        {bed && item && canHarvest(bed, item, now) && <mesh position={[0.62, 0.38, 0]}><sphereGeometry args={[0.06, 7, 5]} /><meshStandardMaterial color={colors.cream} emissive={colors.cream} emissiveIntensity={0.6} /></mesh>}
      </group>;
    })}
    <Helper index={0} colors={colors} animate={animate} /><Helper index={1} colors={colors} animate={animate} /><Smoke colors={colors} animate={animate} />
    <OrbitControls makeDefault target={[0, 0.35, 0]} minDistance={10} maxDistance={22} minPolarAngle={0.3} maxPolarAngle={1.2} enablePan={false} />
    <SceneQuality />
  </>;
}
type VillageProps = { beds: FarmBed[]; items: FarmItem[]; now: number; selected: number | null; onSelect: (slot: number) => void };
export function FarmVillage(props: VillageProps) {
  const { settings } = useGraphics();
  const [animate, setAnimate] = useState(false);
  useEffect(() => { setAnimate(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  return <div className="relative h-full w-full overflow-hidden" data-testid="farm-village">
    <Canvas shadows={settings.shadows} dpr={settings.dpr} camera={{ position: [9, 12, 14], fov: 42 }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-label="Cảnh nông trại 3D làng Việt">
      <Village {...props} animate={animate} />
    </Canvas>
    <div className="pointer-events-none absolute left-3 top-3 rounded-lg border bg-card/90 px-3 py-2 shadow-card"><p className="font-display text-sm font-bold">Điền viên Làng Việt</p><p className="text-[10px] text-muted-foreground">Chạm luống để chăm · Kéo để xoay · Chụm để zoom</p></div>
    <Button size="sm" variant="secondary" className="absolute right-3 top-3 text-xs" onClick={() => setAnimate(a => !a)}>{animate ? "Dừng hoạt cảnh" : "Bật hoạt cảnh"}</Button>
  </div>;
}
