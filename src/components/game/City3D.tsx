import { ZodiacPiece } from "./zodiac-piece";
import { zodiacId, type ZodiacAppearance } from "@/lib/zodiac";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Environment, Lightformer } from "@react-three/drei";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Plot, Terrain, BuildingType } from "@/lib/game";
import { GRID, gameHour, weatherAt } from "@/lib/game";
import { Chibi } from "./chibi";
import type { Emote, Look } from "@/lib/fashion";
import { keyboardVector, normalizeMove, touchMove } from "@/lib/movement";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { WorldFish, WorldRod } from "./world-fishing-art";
import { nearestWater, cancelsFishing, FISHING_MOVE, SHOWCASE_CHANGED, type WorldFishing, type Showcase, type ShowcaseFish, type WaterPoint } from "@/lib/fishing/world";
import { Joystick } from "./joystick";
import { Button } from "@/components/ui/button";
import { Nameplate } from "./nameplate";
import { TitleOrnament } from "./title-ornament";
import { TownSquare } from "./town-square";
import { SceneHtml as Html, SceneLabelPortal } from "./scene-label";
import { CharacterCamera } from "./character-camera";
import { WorldPortals } from "./world-portals";
import { homeLayout, nearbyHomes, plazaFeatureAt, portalAt, worldZone, type WorldZone } from "@/lib/world";
import { turnTowards } from "@/lib/character-motion";
import { useGraphics } from "@/hooks/use-graphics";
import { SceneQuality } from "./scene-quality";
import { AmbientMotes } from "./living-water";
import { LakeScene } from "./lake-scene";
import { useSkyRpg, type SkyController } from "@/hooks/use-sky-rpg";
import { SkyScene } from "./sky-scene";
import { SkyWeapon, SkyShield, SkyBoard } from "./sky-equipment";
import { WorldBackdrop } from "./world-backdrop";
import { SkyHUD } from "./sky-hud";
import { skyControl, flightSpeed, islandFloor, skyFrameDelta, type SkyClass } from "@/lib/sky-rpg";
import { fishWorldLength } from "@/lib/fishing/size";

// Scene colors live here because three.js materials need literal colors, not CSS classes.
const TERRAIN_COLOR: Record<Terrain, string> = {
  plain: "#9cc46a", forest: "#5d8f4e", river: "#6fb3d6", center: "#e3c98a",
};
const OWN = "#f2b632", OTHER = "#c0573f", SELECT = "#ffffff";
const SIZE = 1.7;

function Tree({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.18, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 0.36]} /><meshStandardMaterial color="#7a5232" /></mesh>
      <mesh position={[0, 0.45, 0]} castShadow><coneGeometry args={[0.18, 0.45, 7]} /><meshStandardMaterial color="#3f7a3a" flatShading /></mesh>
    </group>
  );
}

function Windows({ w, h, d, rows, color = "#9fd3e8" }: { w: number; h: number; d: number; rows: number; color?: string }) {
  const night = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ scene }) => { if (night.current) night.current.emissiveIntensity = scene.userData["night"] ? 1.4 : 0.15; });
  return (<>
    {Array.from({ length: rows }).map((_, i) => (
      <group key={i}>
        <mesh position={[0, (i + 0.6) * (h / (rows + 0.4)), d / 2 + 0.002]}><planeGeometry args={[w * 0.8, h / (rows + 0.4) * 0.45]} />{i === 0 ? <meshStandardMaterial ref={night} color={color} emissive="#ffd27a" emissiveIntensity={0.15} /> : <meshStandardMaterial color={color} emissive="#ffd27a" emissiveIntensity={0.15} />}</mesh>
        <mesh position={[w / 2 + 0.002, (i + 0.6) * (h / (rows + 0.4)), 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[d * 0.8, h / (rows + 0.4) * 0.45]} /><meshStandardMaterial color={color} emissive="#ffd27a" emissiveIntensity={0.15} /></mesh>
      </group>
    ))}
  </>);
}

function Building({ type, level, seed }: { type: string; level: number; seed: number }) {
  const wall = (["#f4e6cf", "#e8d3b5", "#f6d7c3", "#dde4ea", "#f2e2a8"] as const)[seed % 5] ?? "#f4e6cf";
  const roof = (["#b5482f", "#7a3b2e", "#3d5a6c", "#a0522d"] as const)[seed % 4] ?? "#b5482f";
  if (type === "farm") {
    return (
      <group>
        {[-0.45, -0.15, 0.15, 0.45].map((x) => (
          <mesh key={x} position={[x, 0.07, -0.1]} castShadow><boxGeometry args={[0.2, 0.14, 1.1]} /><meshStandardMaterial color={seed % 2 ? "#c9a63f" : "#7fae4a"} /></mesh>
        ))}
        <group position={[0.5, 0, 0.55]}>
          <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.35, 0.4, 0.3]} /><meshStandardMaterial color="#b0442f" /></mesh>
          <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><boxGeometry args={[0.26, 0.26, 0.32]} /><meshStandardMaterial color="#efe6d6" /></mesh>
        </group>
      </group>
    );
  }
  if (type === "house") {
    const floors = level, h = 0.32 * floors + 0.1;
    return (
      <group>
        <mesh position={[0, h / 2, -0.05]} castShadow receiveShadow><boxGeometry args={[0.7, h, 0.85]} /><meshStandardMaterial color={wall} /></mesh>
        <Windows w={0.7} h={h} d={0.85} rows={floors} />
        {Array.from({ length: floors - 1 }).map((_, i) => (
          <mesh key={i} position={[0, 0.32 * (i + 1) + 0.02, 0.42]} castShadow><boxGeometry args={[0.72, 0.03, 0.14]} /><meshStandardMaterial color="#fafafa" /></mesh>
        ))}
        <mesh position={[0, h + 0.14, -0.05]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.6, 0.28, 4]} /><meshStandardMaterial color={roof} flatShading /></mesh>
        <mesh position={[0, 0.13, 0.376]}><planeGeometry args={[0.18, 0.26]} /><meshStandardMaterial color="#6b4428" /></mesh>
        <mesh position={[0, 0.015, 0.43]} receiveShadow><boxGeometry args={[0.3, 0.03, 0.12]} /><meshStandardMaterial color="#c9c2b5" /></mesh>
        <mesh position={[0.2, h + 0.2, -0.2]} castShadow><boxGeometry args={[0.08, 0.22, 0.08]} /><meshStandardMaterial color="#8a5a44" /></mesh>
        <mesh position={[-0.42, 0.08, 0.3]} castShadow><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#4f8a3f" roughness={1} /></mesh>
      </group>
    );
  }
  if (type === "shop") {
    const h = 0.45 + level * 0.14;
    return (
      <group>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow><boxGeometry args={[1.05, h, 0.85]} /><meshStandardMaterial color={wall} /></mesh>
        <Windows w={1.05} h={h} d={0.85} rows={Math.max(1, level - 1)} />
        <mesh position={[0, 0.42, 0.5]} rotation={[0.45, 0, 0]} castShadow><boxGeometry args={[1.1, 0.03, 0.3]} /><meshStandardMaterial color={seed % 2 ? "#d94b3d" : "#2f8f6b"} /></mesh>
        <mesh position={[0, 0.17, 0.426]}><planeGeometry args={[0.9, 0.28]} /><meshStandardMaterial color="#bfe6f5" emissive="#ffd27a" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0, h + 0.08, 0.3]}><boxGeometry args={[0.7, 0.14, 0.04]} /><meshStandardMaterial color="#f2b632" emissive="#f2b632" emissiveIntensity={0.3} /></mesh>
      </group>
    );
  }
  const h = 1.1 + level * 0.35;
  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow><boxGeometry args={[1.2, 0.2, 1.2]} /><meshStandardMaterial color="#b9c2c9" /></mesh>
      <mesh position={[0, h / 2 + 0.2, 0]} castShadow receiveShadow><boxGeometry args={[0.95, h, 0.95]} /><meshStandardMaterial color={seed % 2 ? "#cfd8df" : "#e6dccb"} metalness={0.25} roughness={0.45} /></mesh>
      <group position={[0, 0.2, 0]}><Windows w={0.95} h={h} d={0.95} rows={Math.floor(h / 0.22)} color="#7fb4d1" /></group>
      <mesh position={[0, h + 0.28, 0]}><boxGeometry args={[0.6, 0.16, 0.6]} /><meshStandardMaterial color="#8a98a3" /></mesh>
      <mesh position={[0.2, h + 0.5, 0.2]}><cylinderGeometry args={[0.01, 0.01, 0.4]} /><meshStandardMaterial color="#555" /></mesh>
    </group>
  );
}

const DECOR_POS: [number, number][] = [[-0.62, 0.62], [0.62, 0.62], [-0.62, -0.62], [0.62, -0.62], [0, 0.66], [-0.66, 0]];
function Decor({ item, slot }: { item: string; slot: number }) {
  const [x, z] = DECOR_POS[slot % 6] ?? [0, 0];
  const body = (() => {
    switch (item) {
      case "hang_rao": return <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.4, 0.12, 0.03]} /><meshStandardMaterial color="#8b5a2b" /></mesh>;
      case "cay_canh": return <><mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.06, 0.05, 0.1]} /><meshStandardMaterial color="#a0522d" /></mesh><mesh position={[0, 0.17, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#3f7a3a" /></mesh></>;
      case "den_long": return <><mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.01, 0.01, 0.3]} /><meshStandardMaterial color="#333" /></mesh><mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#d62828" emissive="#ff4d2e" emissiveIntensity={0.8} /></mesh></>;
      case "dai_phun": return <><mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.18, 0.2, 0.08, 16]} /><meshStandardMaterial color="#cfcfcf" /></mesh><mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.15, 0.15, 0.02, 16]} /><meshStandardMaterial color="#7fb4d1" emissive="#3d6c8a" emissiveIntensity={0.3} /></mesh><mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.03, 0.03, 0.2]} /><meshStandardMaterial color="#cfcfcf" /></mesh></>;
      case "tuong": return <><mesh position={[0, 0.05, 0]}><boxGeometry args={[0.14, 0.1, 0.14]} /><meshStandardMaterial color="#888" /></mesh><mesh position={[0, 0.2, 0]}><capsuleGeometry args={[0.04, 0.12, 4, 8]} /><meshStandardMaterial color="#aaa" /></mesh></>;
      case "be_boi": return <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.36, 0.04, 0.24]} /><meshStandardMaterial color="#3fa9d6" roughness={0.1} /></mesh>;
      default: return null;
    }
  })();
  return <group position={[x, 0, z]}>{body}</group>;
}

// Clock offset so DOM click handlers can stamp burst times on the three.js clock.
let startT = 0;
function ClockSync() { useFrame(({ clock }) => { startT = performance.now() / 1000 - clock.elapsedTime; }); return null; }

// Low-contrast deterministic grass, avoiding a changing noisy pattern on remount.
function grassTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!; g.fillStyle = "#92b47d"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { const x=(i*73)%256,y=(i*137)%256;const gradient=g.createRadialGradient(x,y,0,x,y,28);gradient.addColorStop(0,i%2?"#a5be8828":"#648d6928");gradient.addColorStop(1,"#92b47d00");g.fillStyle=gradient;g.fillRect(x-28,y-28,56,56); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 30); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const DAY_SKY = new THREE.Color("#cfe6f2"), DUSK_SKY = new THREE.Color("#f0a873"), NIGHT_SKY = new THREE.Color("#0f1a33"), RAIN_SKY = new THREE.Color("#8e9aa6");

// Moves the sun, tints sky/fog and dims lights following the in-game clock and weather.
function DayNight({ target }: { target: React.RefObject<THREE.Vector3> }) {
  const { settings, quality } = useGraphics();
  const lightTarget = useMemo(() => new THREE.Object3D(), []);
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
      lightTarget.position.copy(target.current);
      sun.current.position.set(target.current.x + Math.cos(a) * 14, Math.max(4, height * 14), target.current.z + 6);
      lightTarget.updateMatrixWorld();
      sun.current.intensity = 1.7 * day * dim + 0.08;
      sun.current.color.set(dusk > 0.3 ? "#ffb070" : "#fff4e0");
    }
    if (hemi.current) hemi.current.intensity = 0.38 + 0.55 * day * dim;
    scene.userData["night"] = day < 0.25;
    scene.userData["daylight"] = day;
  });
  return (<>
    <hemisphereLight ref={hemi} args={["#fff6e0", "#7a9a6a", 0.6]} />
    <primitive object={lightTarget} />
    <directionalLight key={quality} ref={sun} target={lightTarget} position={[8, 14, 6]} intensity={1.6} castShadow={settings.shadows} shadow-mapSize={[settings.shadowSize, settings.shadowSize]} shadow-bias={-0.0002} shadow-normalBias={0.025} shadow-radius={2}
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

// Short golden burst where the player taps, as feedback for the move order.
export const burst = { x: 0, z: 0, t: -10 };
function TapBurst() {
  const ref = useRef<THREE.Points>(null);
  const n = 24;
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; }, []);
  const mat = useRef<THREE.PointsMaterial>(null);
  useFrame(({ clock }) => {
    const age = clock.elapsedTime - burst.t;
    if (!ref.current || !mat.current) return;
    ref.current.visible = age >= 0 && age < 0.6;
    if (!ref.current.visible) return;
    const pos = geo.attributes["position"] as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = age * 0.9; pos.setXYZ(i, burst.x + Math.cos(a) * r, 0.05 + Math.sin(age * 5) * 0.15 * (i % 2), burst.z + Math.sin(a) * r); }
    pos.needsUpdate = true; mat.current.opacity = 1 - age / 0.6;
  });
  return <points ref={ref} geometry={geo} visible={false}><pointsMaterial ref={mat} color="#ffd24d" size={0.07} transparent depthWrite={false} /></points>;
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

export interface Avatar { id: string; name: string; title?: string | null; color: string; pants: string; shoes: string; jewelry: string | null; vehicle: string | null; speed: number; look: Look; emote?: Emote | null; emoteId?: number; emoteAt?: number; skyClass?: SkyClass; skyPlus?: number; skyWeaponKey?: string | null; skyOutfitKey?: string | null; skyAppearance?: ZodiacAppearance; skyMountPlus?: number; flying?: boolean }
type Remote = Avatar & { x: number; y?: number; z: number; ry: number; t: number; moving?: boolean; heldCatch?: string | null };
const VEH_COLOR: Record<string, string> = { xe_dap: "#2f6fb0", xe_may: "#c0392b", xe_ga: "#f1f1f1", o_to: "#d4a017", sieu_xe: "#e8491d" };
export const keys: Record<string, boolean> = {};
export const moveTarget: { x: number; z: number; on: boolean } = { x: 0, z: 0, on: false };

function Bubble({ text }: { text: string }) {
  return <div style={{ maxWidth: 160, whiteSpace: "normal", fontSize: 11, padding: "4px 8px", borderRadius: 10, background: "#fff", color: "#222", boxShadow: "0 2px 6px rgba(0,0,0,.25)", marginBottom: 4, position: "relative" }}>{text}</div>;
}

// Character with visible shirt, pants, shoes and jewelry; legs/arms swing while walking.
function Person({ a, me, moving, bubble, fish, fishing, sky }: { sky?: SkyController; a: Avatar; me?: boolean; moving?: boolean; bubble?: string | undefined; fish?: ShowcaseFish | null; fishing?: WorldFishing | null }) {
  const car = a.vehicle === "o_to" || a.vehicle === "sieu_xe";
  const y0 = a.vehicle ? 0.08 : 0;
  const ownGear = sky?.query.data ?? sky?.worn.data;
  const showOwnGear = !!sky && (!!sky.enabled || !!ownGear?.equipped_weapon_key || !!ownGear?.equipped_outfit_key);
  const gearClass = showOwnGear ? ownGear?.class_id : a.skyClass;
  const gearPlus = showOwnGear ? ownGear?.weapon_plus ?? 0 : a.skyPlus ?? 0;
  const gearKey = showOwnGear ? ownGear?.equipped_weapon_key ?? null : a.skyWeaponKey ?? null;
  const outfitKey = showOwnGear ? ownGear?.equipped_outfit_key ?? null : a.skyOutfitKey ?? null;
  const appearance = showOwnGear ? ownGear?.gear_stats?.appearance ?? {} : a.skyAppearance ?? {};
  const isFlying = sky?.enabled ? sky.flying : !!a.flying;
  const phase = Array.from(a.id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 47 / 10;
  return (
    <group>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[car ? 0.24 : 0.08, 16]} /><meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} /></mesh>
      {a.vehicle && (car ? (
        <group position={[0, 0.09, 0]}>
          <mesh castShadow><boxGeometry args={[0.28, 0.1, 0.5]} /><meshPhysicalMaterial color={VEH_COLOR[a.vehicle] ?? "#d4a017"} metalness={0.6} roughness={0.25} clearcoat={1} /></mesh>
          <mesh position={[0, 0.09, -0.03]}><boxGeometry args={[0.24, 0.08, 0.24]} /><meshPhysicalMaterial color="#9fd3e8" roughness={0.05} transmission={0.4} /></mesh>
          {[[-0.13, 0.15], [0.13, 0.15], [-0.13, -0.15], [0.13, -0.15]].map(([x, z], i) => <mesh key={i} position={[x!, -0.04, z!]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.045, 0.045, 0.04, 12]} /><meshStandardMaterial color="#111" /></mesh>)}
        </group>
      ) : (
        <group position={[0, 0.06, 0]}>
          <mesh castShadow><boxGeometry args={[0.05, 0.06, 0.28]} /><meshStandardMaterial color={VEH_COLOR[a.vehicle] ?? "#555"} metalness={0.4} /></mesh>
          {[0.12, -0.12].map((z) => <mesh key={z} position={[0, -0.02, z]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.045, 0.012, 6, 16]} /><meshStandardMaterial color="#111" /></mesh>)}
        </group>
      ))}
      {!car && <group position={[0, y0, 0]}><Chibi look={a.look} zodiacAppearance={appearance} bossOutfit={outfitKey==="giant-regalia"} motionPhase={phase} rightHand={gearClass ? <SkyWeapon classId={gearClass as SkyClass} plus={gearPlus} itemKey={gearKey}/> : null} leftHand={zodiacId(appearance.offhand) ? <ZodiacPiece itemKey={appearance.offhand} part="offhand"/> : gearClass === "mercenary" ? <SkyShield/> : null} moving={!!moving && !a.vehicle} emote={a.emote ?? null} emoteAt={a.emoteAt ?? 0} holdingFish={!!fish || (fishing?.stage === "caught" && !!fishing?.session?.catch)} fishingStage={fishing?.stage ?? null} flying={sky?.enabled?sky.flying:!!a.flying} {...(sky?.enabled&&sky.receipt&&sky.query.data?{combat:{at:sky.receipt.at,damage:sky.receipt.damage??0,classId:sky.query.data.class_id}}:{})} /></group>}
      {gearClass && isFlying && <SkyBoard plus={ownGear?.mount_plus ?? a.skyMountPlus ?? 0}/>}
      {fish && <WorldFish fish={fish}/>}
      {fishing && !fish && <WorldRod fishing={fishing}/>}
      <TitleOrnament title={a.title ?? null} height={fish ? 1.2 : 0.83} />
      <Html position={[0, fish ? 0.95 : 0.57, 0]} center style={{ pointerEvents: "none" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {bubble && <Bubble text={bubble} />}
          <Nameplate name={a.name} title={a.title ?? null} mine={!!me} />
        </div>
      </Html>
    </group>
  );
}

// Your own character: moves with WASD / arrow keys, camera follows, position is shared with players in the same province.
function Player({ me, province, limit, bubbles, zone, onPlayer, fishing, water, cameraTarget, catchLength, onZone, onPosition, onShop, spawn, homeDepth, sky }: { sky: SkyController; onZone?: (zone: WorldZone) => void; onPosition?: (x:number,z:number) => void; onShop?: (feature: string) => void; spawn?: readonly [number,number]; homeDepth: number; me: Avatar; province: number; limit: number; bubbles: Record<string, string>;zone:string;onPlayer:(id:string)=>void; fishing: WorldFishing | null; water: WaterPoint[]; cameraTarget: React.RefObject<THREE.Vector3>; catchLength: React.RefObject<number> }) {
  const qc = useQueryClient();
  const skyRef = useRef(sky); skyRef.current=sky;
  const wasSky = useRef(false);
  const showcases = useQuery({ queryKey: ["fishingShowcases",province,zone], queryFn: async () => { const {data,error}=await supabase.rpc("fishing_showcases"); if(error) throw error; return data as unknown as Showcase[]; }, refetchInterval: 15000 });
  const showcaseRef=useRef(showcases.data ?? []); showcaseRef.current=showcases.data ?? [];
  const fishingRef=useRef(fishing); fishingRef.current=fishing;
  const castId=useRef(0), cancelled=useRef(false);
  const entering=useRef(false), visitedLake=useRef(false);
  const [moving, setMoving] = useState(false);
  const movingRef = useRef(false);
  const ref = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const [others, setOthers] = useState<Remote[]>([]);
  const remote = useRef(new Map<string, Remote>());
  const chan = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const last = useRef(0), lastPosition = useRef(0), portalPending = useRef(false);
  useEffect(() => {
    if(!import.meta.env.DEV)return;
    const host=window as unknown as {__world?:{zone:string;frames:number;pose:()=>{x:number;z:number};walkTo:(x:number,z:number)=>void}};
    host.__world={zone,frames:0,pose:()=>({x:ref.current?.position.x??0,z:ref.current?.position.z??0}),walkTo:(x,z)=>{moveTarget.x=x;moveTarget.z=z;moveTarget.on=true;}};
    return ()=>{delete host.__world;};
  },[zone]);
  const onZoneRef = useRef(onZone); onZoneRef.current = onZone;
  const onShopRef = useRef(onShop); onShopRef.current = onShop;
  const featurePending = useRef<string | null>(null);
  useEffect(() => {
    portalPending.current = false;
    featurePending.current = null;
    if (ref.current) ref.current.position.set(spawn?.[0] ?? (zone==='lake'?8:0.8), 0, spawn?.[1] ?? (zone==='plaza'?-1.8:zone==='lake'?-3:0));
    moveTarget.on = false;
  }, [zone, spawn]);
  const meRef = useRef(me); meRef.current = me;
  useEffect(() => {
    const ch = supabase.channel(`walk-world-${zone}`, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "pos" }, ({ payload }) => { const r = payload as Remote; if (r.id === meRef.current.id) return; const old = remote.current.get(r.id); const emoteAt = r.emoteId && r.emoteId !== old?.emoteId ? performance.now() : old?.emoteAt ?? 0; remote.current.set(r.id, { ...r, emoteAt, t: Date.now() }); });
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => { if(timer) return; timer=setTimeout(() => { timer=null; void qc.invalidateQueries({queryKey:["fishingShowcases",province,zone]}); },150); };
    ch.on("broadcast", {event:"showcase"}, refresh);
    const changed=() => { refresh(); void ch.send({type:"broadcast",event:"showcase",payload:{}}); };
    window.addEventListener(SHOWCASE_CHANGED,changed);
    ch.subscribe(status => { if(status==="SUBSCRIBED") refresh(); });
    chan.current = ch;
    const iv = setInterval(() => {
      const now = Date.now();
      for (const [k, v] of remote.current) if (now - v.t > 8000) remote.current.delete(k);
      setOthers([...remote.current.values()]);
    }, 200);
    return () => { clearInterval(iv); if(timer) clearTimeout(timer); window.removeEventListener(SHOWCASE_CHANGED,changed); supabase.removeChannel(ch); remote.current.clear(); chan.current=null; };
  }, [province,zone,qc]);
  useFrame((_, d) => {
    const g = ref.current; if (!g) return;
    if(import.meta.env.DEV) {
      const host=window as unknown as {__world?:{frames:number}};
      if(host.__world)host.__world.frames++;
    }
    const adventure=skyRef.current;
    const dt = adventure.enabled ? skyFrameDelta(d) : Math.min(d, 0.05);
    if(wasSky.current && !adventure.enabled){g.position.y=0;g.position.x=0.8;g.position.z=-1.8;}
    wasSky.current=adventure.enabled;
    const fs=fishingRef.current;
    if (fs && !entering.current) {
      entering.current = true;
      if (!visitedLake.current) { g.position.set(limit - 0.4, 0, -2.2); visitedLake.current = true; }
    } else if (!fs) entering.current = false;
    if(fs && fs.castId!==castId.current) {
      castId.current=fs.castId; cancelled.current=false; moveTarget.on=false;
      const point=nearestWater({x:g.position.x,z:g.position.z},water);
      if(point) g.rotation.y=Math.atan2(point.x-g.position.x,point.z-g.position.z);
    }
    const keyboard = keyboardVector(keys);
    const input = normalizeMove(keyboard.forward + touchMove.forward, keyboard.strafe + touchMove.strafe);
    const impactStop=adventure.enabled&&!!adventure.receipt?.damage&&performance.now()-adventure.receipt.at<50;
    const control=skyControl(adventure.enabled?adventure.player.current:null,Date.now()+adventure.clockOffset);
    const inputBlocked=control.stunned || !!fs?.blocked || (adventure.enabled&&adventure.blocked)||impactStop;
    const f = inputBlocked ? 0 : input.forward, r = inputBlocked ? 0 : input.strafe;
    const speed=(adventure.enabled&&adventure.flying?(adventure.player.current?.total_stats?.speed ?? flightSpeed(adventure.player.current?.mount_plus??0)):1.6*meRef.current.speed*(adventure.player.current?.gear_stats?.speed_multiplier??1))*control.speed;
    let mv: THREE.Vector3 | null = null;
    if (f || r) {
      moveTarget.on = false; adventure.navigation.current=null;
      const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      mv = fwd.multiplyScalar(f).add(right.multiplyScalar(r)).multiplyScalar(speed * dt);
    } else if (adventure.enabled && adventure.navigation.current && !inputBlocked) {
      const n=adventure.navigation.current;const to=new THREE.Vector3(n.x-g.position.x,n.y-g.position.y,n.z-g.position.z);
      if(to.length()<0.1){adventure.navigation.current=null;}else mv=to.normalize().multiplyScalar(Math.min(speed*dt,to.length()));
    } else if (moveTarget.on && !inputBlocked) {
      const to = new THREE.Vector3(moveTarget.x - g.position.x, 0, moveTarget.z - g.position.z);
      const dist = to.length(), step = 1.6 * meRef.current.speed * dt * control.speed * (adventure.enabled ? adventure.player.current?.gear_stats?.speed_multiplier??1 : 1);
      if (dist < 0.05) moveTarget.on = false; else mv = to.normalize().multiplyScalar(Math.min(step, dist));
    }
    const isMoving = !!mv;
    if(isMoving && fs && cancelsFishing(fs.stage) && !cancelled.current) { cancelled.current=true; window.dispatchEvent(new Event(FISHING_MOVE)); }
    if(!fs || !cancelsFishing(fs.stage)) cancelled.current=false;
    if (isMoving !== movingRef.current) { movingRef.current = isMoving; setMoving(isMoving); }
    if (mv) {
      g.position.add(mv);
      g.position.x = THREE.MathUtils.clamp(g.position.x, -17, 17);
      g.position.z = THREE.MathUtils.clamp(g.position.z, -14, zone==='home'?homeDepth:17);
      g.rotation.y = turnTowards(g.rotation.y, Math.atan2(mv.x, mv.z), dt);
    }
    if(adventure.enabled){
      const floor=islandFloor(g.position.x,g.position.z,g.position.y);
      if(adventure.flying&&!inputBlocked){g.position.y=Math.min(32,Math.max(floor+0.08,g.position.y+adventure.vertical.current*speed*dt));}
      else if(!adventure.flying){g.position.y=Math.max(floor,g.position.y-4*dt);}
      adventure.pose.current={x:g.position.x,y:g.position.y,z:g.position.z,flying:adventure.flying};
    }
    cameraTarget.current.copy(g.position);
    const ownFish = fs && ["reeling", "caught"].includes(fs.stage) ? fs.session?.catch : showcaseRef.current.find(s => s.player_id === meRef.current.id)?.fish;
    catchLength.current = ownFish ? fishWorldLength(Number(ownFish.size_decimal ?? ownFish.size_cm)) : 0;
    const now = performance.now();
    if (now-lastPosition.current>700 && !document.hidden) {
      lastPosition.current=now; onPosition?.(g.position.x,g.position.z);
    }
    const destination = isMoving && !fs && !adventure.enabled ? portalAt(worldZone(zone),g.position.x,g.position.z) : null;
    if(destination && !portalPending.current) { portalPending.current=true; moveTarget.on=false; onZoneRef.current?.(destination); }
    if (!destination) portalPending.current=false;
    const venue = zone === 'plaza' && isMoving && !fs && !adventure.enabled ? plazaFeatureAt(g.position.x,g.position.z) : null;
    if (venue && featurePending.current !== venue) { featurePending.current=venue; moveTarget.on=false; onShopRef.current?.(venue); }
    if (!venue) featurePending.current=null;
    if (chan.current && !document.hidden && now - last.current > (movingRef.current?250:1500)) {
      last.current = now;
      chan.current.send({ type: "broadcast", event: "pos", payload: { ...meRef.current, heldCatch: fs && cancelsFishing(fs.stage) ? null : showcaseRef.current.find(s=>s.player_id===meRef.current.id)?.fish.id ?? null, x: g.position.x, y: g.position.y, ...((adventure.player.current ?? adventure.worn.data) ? {skyClass:adventure.enabled || (adventure.player.current ?? adventure.worn.data)?.equipped_weapon_key || (adventure.player.current ?? adventure.worn.data)?.equipped_outfit_key ? (adventure.player.current ?? adventure.worn.data)?.class_id : undefined,skyPlus:(adventure.player.current ?? adventure.worn.data)?.weapon_plus,skyMountPlus:(adventure.player.current ?? adventure.worn.data)?.mount_plus,skyWeaponKey:(adventure.player.current ?? adventure.worn.data)?.equipped_weapon_key??null,skyOutfitKey:(adventure.player.current ?? adventure.worn.data)?.equipped_outfit_key??null,skyAppearance:(adventure.player.current ?? adventure.worn.data)?.gear_stats?.appearance??{},flying:adventure.enabled&&adventure.flying}:{}), z: g.position.z, ry: g.rotation.y, moving: movingRef.current } });
    }
  }, -2);
  const mine=showcases.data?.find(s=>s.player_id===me.id)?.fish ?? null;
  const displayFish=fishing && fishing.stage!=="idle" && fishing.stage!=="missed" ? null : mine;
  return (<>
    <group ref={ref} position={[zone==='lake'?8:0.8, 0, zone==='plaza'?-1.8:zone==='lake'?-3:0]} rotation={[0, Math.PI, 0]}><Person a={me} sky={sky} me moving={moving} bubble={bubbles[me.id]} fish={displayFish} fishing={fishing} /></group>
    {moveTarget.on && <mesh position={[moveTarget.x, 0.01, moveTarget.z]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.08, 0.12, 24]} /><meshBasicMaterial color="#f2b632" /></mesh>}
    {others.map((o) => <group key={o.id} position={[o.x, o.y??0, o.z]} rotation={[0, o.ry, 0]} onClick={e=>{e.stopPropagation();onPlayer(o.id);}}><Person a={o} moving={!!o.moving} bubble={bubbles[o.id]} fish={showcases.data?.find(s=>s.player_id===o.id && s.fish.id===o.heldCatch)?.fish ?? null} /></group>)}
  </>);
}

function Roads({ off }: { off: number }) {
  const span = GRID * SIZE;
  return <>{Array.from({ length: GRID + 1 }).map((_, i) => {
    const p = i * SIZE - off - SIZE / 2;
    return (<group key={i}>
      <mesh position={[p, -0.155, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[0.2, span]} /><meshStandardMaterial color="#5b5f66" /></mesh>
      <mesh position={[0, -0.154, p]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[span, 0.2]} /><meshStandardMaterial color="#5b5f66" /></mesh>
    </group>);
  })}</>;
}

function Stage({ x, z }: { x: number; z: number }) {
  const lights = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (lights.current) lights.current.rotation.y = clock.elapsedTime * 1.5; });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[2.4, 0.2, 1.4]} /><meshStandardMaterial color="#2a2a35" /></mesh>
      <mesh position={[0, 0.9, -0.65]}><boxGeometry args={[2.4, 1.4, 0.1]} /><meshStandardMaterial color="#c8102e" emissive="#c8102e" emissiveIntensity={0.6} /></mesh>
      <group ref={lights} position={[0, 1.8, 0]}>
        {["#ff4d6d", "#4dd2ff", "#ffd24d", "#7dff4d"].map((c, i) => (
          <mesh key={c} position={[Math.cos(i * 1.57) * 1, 0, Math.sin(i * 1.57) * 1]}><sphereGeometry args={[0.08, 8, 8]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={3} /></mesh>
        ))}
      </group>
      <Html position={[0, 1.9, 0]} center distanceFactor={10}><div style={{ whiteSpace: "nowrap", fontWeight: 800, color: "#fff", background: "#c8102e", padding: "2px 8px", borderRadius: 8 }}>🎤 Đại nhạc hội</div></Html>
    </group>
  );
}

export default function City3D({ plots, me, selected, onSelect, decor, avatar, province, concert, bubbles, paused = false, controlsEnabled = true, zone="city",onPlayer, fishing = null, onShop, onJump, onZone, spawn, adventure = false, onAdventure, onAdventureClose }: {
  adventure?: boolean; onAdventure?: () => void; onAdventureClose?: () => void;
  plots: Plot[]; me: string; selected: number | null; onSelect: (id: number) => void;
  decor: { plot_id: number; slot: number; item_id: string }[]; avatar: Avatar; province: number; concert: boolean; bubbles: Record<string, string>; paused?: boolean; controlsEnabled?: boolean;zone?:string;onPlayer:(id:string)=>void; fishing?: WorldFishing | null; onShop?: (feature: string) => void; onJump?: () => void; onZone?: (zone: WorldZone) => void; spawn?: readonly [number,number];
}) {
  const { settings } = useGraphics();
  const sky=useSkyRpg(me,adventure);
  const off = ((GRID - 1) * SIZE) / 2;
  const homes = useMemo(()=>homeLayout(plots),[plots]);
  const [near, setNear] = useState<readonly [number,number]>([0,0]);
  const visibleHomes = useMemo(()=>nearbyHomes(homes,near[0],near[1]),[homes,near]);
  const onPosition = (x:number,z:number) => setNear(old=>Math.hypot(old[0]-x,old[1]-z)>2?[x,z]:old);
  const homeDepth = Math.max(20,6+Math.ceil(homes.length/8)*3.6);
  const water=useMemo(() => [{x:off+1.5,z:0}], [off]);
  const labelPortal = useRef<HTMLDivElement>(null);
  const cameraTarget = useRef(new THREE.Vector3(SIZE / 2, 0, SIZE / 2));
  const catchLength = useRef(0);
  const pointerStarts = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const grass = useMemo(() => grassTexture(), []);

  useEffect(() => {
    const isField = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT"); };
    const reset = () => { for (const k of Object.keys(keys)) keys[k] = false; touchMove.forward = 0; touchMove.strafe = 0; moveTarget.on = false; };
    reset();
    const dn = (e: KeyboardEvent) => { if (isField(e) || !controlsEnabled) return; const k = e.code; if (k === "Space" && !fishing) { e.preventDefault(); if (!e.repeat && !avatar.vehicle) onJump?.(); } if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) { keys[k] = true; e.preventDefault(); } };
    const up = (e: KeyboardEvent) => { keys[e.code] = false; };
    window.addEventListener("keydown", dn); window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => { reset(); window.removeEventListener("blur", reset); window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, [controlsEnabled, onJump, fishing, avatar.vehicle]);
  return (
    <div className="relative h-full w-full" data-testid="world-scene" data-scene-ready data-world-zone={zone}
      onPointerDownCapture={e => { if (!(e.target instanceof HTMLCanvasElement)) return; if (!pointerStarts.current.size) dragged.current = false; pointerStarts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pointerStarts.current.size > 1) dragged.current = true; }}
      onPointerMoveCapture={e => { const start = pointerStarts.current.get(e.pointerId); if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) dragged.current = true; }}
      onPointerUpCapture={e => pointerStarts.current.delete(e.pointerId)}
      onPointerCancelCapture={e => { pointerStarts.current.delete(e.pointerId); dragged.current = true; }}
      onClickCapture={e => { if (dragged.current && e.target instanceof HTMLCanvasElement) { e.stopPropagation(); dragged.current = false; } }}>
      <div ref={labelPortal} data-nameplate-viewport className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
      <Canvas frameloop={paused ? "never" : "always"} shadows={settings.shadows} camera={{ position: [0.85, 1.93, -1.95], fov: 50, near: 0.05 }} dpr={settings.dpr} gl={{ antialias: true, powerPreference: "high-performance" }}>
        <SceneLabelPortal.Provider value={labelPortal}>
        <color attach="background" args={["#cfe6f2"]} />
        <fog attach="fog" args={["#cfe6f2", 26, 52]} />
        <DayNight target={cameraTarget} />
        <SceneQuality bloom />
        <AmbientMotes zone={zone} />
        <WorldBackdrop zone={worldZone(zone)} depth={homeDepth} />
        <Rain />
        {zone!=="lake" && <><Lamps off={off} /><Walkers off={off} /></>}
        {zone==='home' && <>
          <mesh position={[0,-0.13,homeDepth/2]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[32,homeDepth+12]}/><meshStandardMaterial color="#b8bfc4"/></mesh>
          <mesh position={[0,-0.12,homeDepth/2]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[2.5,homeDepth+12]}/><meshStandardMaterial color="#6b7780"/></mesh>
        </>}
        <Environment resolution={settings.environment}>
          <Lightformer intensity={1.5} position={[0, 5, 0]} scale={[10, 10, 1]} />
          <Lightformer intensity={0.8} color="#ffd9a0" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        </Environment>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]} receiveShadow onClick={(e) => { e.stopPropagation(); moveTarget.x = e.point.x; moveTarget.z = e.point.z; moveTarget.on = true; burst.x = e.point.x; burst.z = e.point.z; burst.t = performance.now() / 1000 - startT; }}>
          <planeGeometry args={[500, 500]} /><meshStandardMaterial color="#ffffff" map={grass} roughness={1} />
        </mesh>
        {(zone==='home'?visibleHomes:[]).map(({plot:p,x,z}) => {
          const ring = selected === p.id ? SELECT : p.owner_id === me ? OWN : OTHER;
          return <group key={p.id} position={[x,0,z]} onClick={e=>{e.stopPropagation();if(!fishing)onSelect(p.id);}}>
            <mesh position={[0,-0.06,0]} receiveShadow><boxGeometry args={[2.8,0.12,2.8]}/><meshStandardMaterial color={TERRAIN_COLOR[p.terrain]}/></mesh>
            <mesh position={[0,0.01,1.05]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[0.5,0.7]}/><meshStandardMaterial color="#f5e8cc"/></mesh>
            <mesh position={[0,0.005,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.32,1.4,4,1,Math.PI/4]}/><meshBasicMaterial color={ring}/></mesh>
            {p.building && <group name="city-building" scale={1.6}><Building type={p.building} level={p.level} seed={p.id}/></group>}
            {decor.filter(d=>d.plot_id===p.id).map(d=><Decor key={d.slot} item={d.item_id} slot={d.slot}/>)}
            {Math.hypot(x-near[0],z-near[1])<5 && <Html position={[0,0.25,1.5]} center><Button size="sm" variant="secondary" aria-label={`Đất #${p.id}`} className="pointer-events-auto border text-xs shadow-card" onClick={()=>onSelect(p.id)}>#{p.id}{p.owner_id===me?' · Nhà tôi':''}</Button></Html>}
          </group>;
        })}
        {zone==='plaza' && <SkyScene sky={sky} onEnter={()=>onAdventure?.()}/>}
        {zone==='plaza' && <TownSquare x={0} z={0} {...(onShop?{onShop}:{})} {...(onZone?{onZone}:{})}/>}
        {onZone && zone!=='plaza' && <WorldPortals zone={worldZone(zone)} onZone={onZone}/>}
        {concert && <Stage x={0} z={off + SIZE * 1.4} />}
        {zone==='lake' && <>
          <LakeScene x={off+2} />
          {onShop && <Html position={[4,1,-3]} center><Button variant="secondary" className="pointer-events-auto shadow-card" onClick={()=>onShop('farm')}>Nông trại →</Button></Html>}
        </>}
        <Player key={zone} sky={sky} homeDepth={homeDepth} {...(onZone?{onZone}:{})} {...(onShop?{onShop}:{})} {...(spawn?{spawn}:{})} onPosition={onPosition} fishing={fishing} water={water} me={avatar} province={province} limit={off + SIZE} bubbles={bubbles} zone={zone} onPlayer={onPlayer} cameraTarget={cameraTarget} catchLength={catchLength}/>
        <TapBurst />
        <ClockSync />
        <CharacterCamera target={cameraTarget} catchLength={catchLength} encounter={sky.enabled&&sky.boss&&sky.boss.hp>0&&sky.inArena?sky.boss:null} enabled={controlsEnabled && !paused} fishing={!!fishing} lakeView={zone==="lake"} sceneRevision={visibleHomes} {...(sky.enabled&&sky.receipt?{impact:sky.receipt}:{})} />
        </SceneLabelPortal.Provider>
      </Canvas>
      {controlsEnabled && !sky.panel && <Joystick />}
      <SkyHUD sky={sky} look={avatar.look} onClose={()=>onAdventureClose?.()} />
    </div>
  );
}
