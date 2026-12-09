import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { artColors, species } from "@/lib/fishing/art";
import { useGraphics } from "@/hooks/use-graphics";
import { SpecialFish, SPECIAL_FISH_SHAPES } from "./fish-special";

// Resolve the semantic CSS colour tokens into sRGB strings Three accepts.
let resolved: Record<string, string> | null = null;
function palette() {
  if (resolved) return resolved;
  const c = document.createElement("canvas"); c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true }), raw = artColors();
  resolved = Object.fromEntries(Object.entries(raw).map(([k, v]) => {
    if (!g) return [k, v];
    g.clearRect(0, 0, 1, 1); g.fillStyle = v; g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; return [k, `rgb(${d[0] ?? 0},${d[1] ?? 0},${d[2] ?? 0})`];
  }));
  return resolved;
}
let ramp: THREE.DataTexture | null = null;
function toonRamp() {
  if (ramp) return ramp;
  ramp = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; return ramp;
}
function T({ c, e = 0, o = 1 }: { c: string; e?: number; o?: number }) {
  const { quality } = useGraphics();
  return quality === "high"
    ? <meshPhysicalMaterial color={c} roughness={0.38} metalness={0.08} clearcoat={0.6} clearcoatRoughness={0.25} emissive={c} emissiveIntensity={e} transparent={o < 1} opacity={o} side={o < 1 ? THREE.DoubleSide : THREE.FrontSide} />
    : <meshToonMaterial color={c} gradientMap={toonRamp()} emissive={c} emissiveIntensity={e} transparent={o < 1} opacity={o} />;
}
const shade = (c: string, k: number) => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
const rnd = (n: number) => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };

/** Chunky Play Together-style 3D fish built from primitives; faces +X, length ≈ 1 unit. */
export function Fish3D({ id, swim = 1 }: { id: string; swim?: number }) {
  const sparkle = useRef<THREE.Group>(null), tail = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), fins = useRef<THREE.Group>(null);
  const f = species(id), shape = f?.shape ?? "koi";
  const p = useMemo(() => palette(), []);
  const a = p[f?.colorPalette[0] ?? "fish-green"] ?? "#5ac46a", b = p[f?.colorPalette[1] ?? "playing-card"] ?? "#ffffff";
  const glow = f?.rarity === "Legendary" ? 0.35 : f?.rarity === "Epic" ? 0.15 : 0;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * swim;
    if (tail.current) tail.current.rotation.y = Math.sin(t * 9) * 0.55;
    if (body.current) body.current.rotation.y = Math.sin(t * 9 + 1) * 0.12;
    if (fins.current) fins.current.rotation.x = Math.sin(t * 7) * 0.4;
    if (sparkle.current) { sparkle.current.rotation.x = t * 0.8; sparkle.current.children.forEach((m, i) => m.scale.setScalar(0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i)))); }
  });
  if (shape === "boot") return <group><mesh position={[0, 0.1, 0]}><boxGeometry args={[0.3, 0.55, 0.3]} /><T c="#6b4a2f" /></mesh><mesh position={[0.2, -0.12, 0]}><boxGeometry args={[0.5, 0.2, 0.3]} /><T c="#6b4a2f" /></mesh></group>;
  if (shape === "can") return <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.5, 20]} /><T c={p["fish-orange"] ?? "#f80"} /></mesh>;
  if (SPECIAL_FISH_SHAPES.includes(shape)) return <SpecialFish shape={shape} primary={a} secondary={b} ink={p["piece-black"] ?? a} paper={p["playing-card"] ?? b} swim={swim} />;
  // proportions [length, height, width] per silhouette
  const dims: Record<string, [number, number, number]> = {
    fan: [0.42, 0.3, 0.2], slender: [0.6, 0.18, 0.14], clown: [0.45, 0.3, 0.2], stripe: [0.6, 0.22, 0.17], koi: [0.55, 0.26, 0.22],
    tuna: [0.6, 0.3, 0.24], shark: [0.75, 0.24, 0.24], hammer: [0.72, 0.22, 0.22], sword: [0.6, 0.24, 0.2], orca: [0.72, 0.3, 0.28],
    dragon: [0.85, 0.16, 0.16], prawn: [0.5, 0.16, 0.14], squid: [0.5, 0.2, 0.2], ray: [0.4, 0.08, 0.6], turtle: [0.45, 0.18, 0.4],
  };
  const [L, H, W] = dims[shape] ?? [0.55, 0.26, 0.22];
  const bellyLight = ["orca", "shark", "hammer", "tuna"].includes(shape);
  return (
    <group ref={body}>
      {/* body */}
      <mesh scale={[L / 2, H / 2, W / 2]}><sphereGeometry args={[1, 24, 18]} /><T c={shape === "orca" ? "#1c1f2b" : a} e={glow} /></mesh>
      {bellyLight && <mesh position={[0.02, -H * 0.12, 0]} scale={[L * 0.44, H * 0.34, W * 0.47]}><sphereGeometry args={[1, 20, 14]} /><T c={shape === "orca" ? "#ffffff" : b} /></mesh>}
      {shape === "orca" && <mesh position={[L * 0.27, H * 0.12, W * 0.36]} scale={[0.07, 0.035, 0.02]}><sphereGeometry args={[1, 12, 8]} /><T c="#fff" /></mesh>}
      {/* darker back, glossy highlight, gill and mouth for a livelier read */}
      {!["turtle", "squid", "prawn"].includes(shape) && <mesh position={[0, H * 0.08, 0]} scale={[L * 0.47, H * 0.44, W * 0.44]}><sphereGeometry args={[1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.6]} /><T c={shade(shape === "orca" ? "#1c1f2b" : a, 0.68)} e={glow * 0.5} /></mesh>}
      <mesh position={[L * 0.08, H * 0.36, W * 0.12]} scale={[L * 0.2, H * 0.06, W * 0.12]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.55} /></mesh>
      {!["ray", "turtle", "squid", "prawn"].includes(shape) && [1, -1].map((sd) => <mesh key={sd} position={[L * 0.2, 0, sd * W * 0.43]} rotation={[0, sd > 0 ? 0 : Math.PI, Math.PI / 2]}><torusGeometry args={[H * 0.28, 0.006, 4, 12, Math.PI * 0.8]} /><meshBasicMaterial color={shade(a, 0.45)} /></mesh>)}
      {!["ray", "turtle", "squid"].includes(shape) && <mesh position={[L * 0.49, -H * 0.06, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.022, 0.007, 6, 12]} /><meshBasicMaterial color="#5a2230" /></mesh>}
      {["koi", "tuna", "fan", "slender", "turtle", "ray"].includes(shape) && Array.from({ length: 9 }, (_, i) => <mesh key={`sp${i}`} position={[(rnd(i) - 0.55) * L * 0.75, (rnd(i + 20) - 0.2) * H * 0.55, (rnd(i + 40) > 0.5 ? 1 : -1) * W * 0.44]} scale={[0.022 + rnd(i + 7) * 0.02, 0.018, 0.008]}><sphereGeometry args={[1, 8, 6]} /><T c={shape === "koi" ? "#1c1f2b" : shade(b, 0.9)} /></mesh>)}
      {shape === "dragon" && <>{[1, -1].map((sd) => <mesh key={`w${sd}`} position={[L / 2 + 0.05, -0.02, sd * 0.05]} rotation={[sd * 0.6, 0, -1.2]}><cylinderGeometry args={[0.005, 0.002, 0.22, 5]} /><T c={p["gold"] ?? "#fd4"} e={0.4} /></mesh>)}
        {Array.from({ length: 7 }, (_, i) => <mesh key={`m${i}`} position={[L * 0.35 - i * L * 0.11, H * 0.55, 0]}><coneGeometry args={[0.025, 0.08, 4]} /><T c={p["gold"] ?? "#fd4"} e={0.3} /></mesh>)}</>}
      {glow > 0 && <group ref={sparkle}>{Array.from({ length: 6 }, (_, i) => <mesh key={`k${i}`} position={[Math.cos(i) * L * 0.7, Math.sin(i * 2) * 0.25, Math.sin(i) * 0.35]}><octahedronGeometry args={[0.025]} /><meshBasicMaterial color={p[f?.rarity === "Legendary" ? "gold" : "fish-violet"] ?? "#fd4"} /></mesh>)}</group>}
      {/* stripes */}
      {["clown", "stripe", "koi"].includes(shape) && [-0.12, 0.05, 0.2].map((x, i) => (
        <mesh key={x} position={[x * L * 1.6, shape === "koi" ? H * 0.32 : 0, 0]} scale={shape === "koi" ? [0.08, 0.03, W * 0.35] : [0.025, H * 0.48, W * 0.49]}>
          <sphereGeometry args={[1, 14, 10]} /><T c={shape === "koi" ? (i % 2 ? "#e9442e" : "#ffffff") : b} />
        </mesh>
      ))}
      {/* eyes */}
      {[1, -1].map((s) => <group key={s} position={[L * 0.34, H * 0.12, s * W * 0.36]}>
        <mesh><sphereGeometry args={[0.04, 12, 10]} /><meshBasicMaterial color="#fff" /></mesh>
        <mesh position={[0.012, 0, s * 0.02]}><sphereGeometry args={[0.024, 10, 8]} /><meshBasicMaterial color="#111" /></mesh>
        <mesh position={[0.02, 0.012, s * 0.035]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#fff" /></mesh>
      </group>)}
      {/* nose features */}
      {shape === "sword" && <mesh position={[L / 2 + 0.17, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.025, 0.4, 10]} /><T c={b} /></mesh>}
      {shape === "hammer" && <mesh position={[L / 2 - 0.02, 0.02, 0]}><boxGeometry args={[0.08, 0.06, W * 1.8]} /><T c={a} /></mesh>}
      {shape === "squid" && <group position={[-L / 2, 0, 0]}>{Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-0.1, Math.sin(i) * 0.05, Math.cos(i) * 0.05]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.02, 0.28, 6]} /><T c={b} /></mesh>)}</group>}
      {shape === "turtle" && <><mesh position={[0, H * 0.25, 0]} scale={[L * 0.5, H * 0.6, W * 0.5]}><sphereGeometry args={[1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><T c={b} /></mesh>
        <group ref={fins}>{[[0.12, 1], [0.12, -1], [-0.12, 1], [-0.12, -1]].map(([x, s], i) => <mesh key={i} position={[x ?? 0, -0.03, (s ?? 1) * W * 0.5]} scale={[0.07, 0.02, 0.09]}><sphereGeometry args={[1, 10, 8]} /><T c={a} /></mesh>)}</group></>}
      {shape === "prawn" && Array.from({ length: 4 }, (_, i) => <mesh key={i} position={[-0.15 + i * 0.09, -0.06, 0]} rotation={[0.3, 0, 0]}><cylinderGeometry args={[0.006, 0.006, 0.1, 5]} /><T c={b} /></mesh>)}
      {/* dorsal fin */}
      {!["ray", "turtle", "squid", "prawn"].includes(shape) && <mesh position={[0, H / 2 + (shape === "orca" ? 0.08 : 0.03), 0]} rotation={[0, 0, -0.35]} scale={[1, shape === "orca" || shape === "shark" ? 1.8 : 1, 0.25]}>
        <coneGeometry args={[0.06, 0.12, 4]} /><T c={shape === "orca" ? "#1c1f2b" : b} /></mesh>}
      {/* pectoral fins */}
      {!["ray", "turtle", "squid", "prawn"].includes(shape) && <group ref={fins}>{[1, -1].map((s) => <mesh key={s} position={[L * 0.1, -H * 0.2, s * W * 0.48]} rotation={[s * 0.6, 0, -0.4]} scale={[0.07, 0.015, 0.05]}><sphereGeometry args={[1, 10, 6]} /><T c={b} o={0.8} /></mesh>)}</group>}
      {shape === "ray" && <group ref={fins}>{[1, -1].map((s) => <mesh key={s} position={[0, 0, s * W * 0.32]} scale={[0.18, 0.02, 0.22]}><sphereGeometry args={[1, 14, 8]} /><T c={a} /></mesh>)}</group>}
      {/* tail */}
      {!["turtle", "squid"].includes(shape) && <group ref={tail} position={[-L / 2 + 0.02, 0, 0]}>
        {shape === "ray" || shape === "dragon"
          ? <mesh position={[-0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.03, 0.3, 6]} /><T c={a} /></mesh>
          : [1, -1].map((s) => <mesh key={s} position={[-0.08, s * 0.06 * (H / 0.26 + 0.4), 0]} rotation={[0, 0, s * 0.7 + Math.PI / 2]} scale={[shape === "fan" ? 1.6 : 1, 1, 0.22]}>
            <coneGeometry args={[0.07, 0.17, 4]} /><T c={shape === "orca" ? "#1c1f2b" : b} e={glow} o={shape === "orca" || shape === "shark" ? 1 : 0.85} /></mesh>)}
      </group>}
      {glow > 0 && <pointLight color={p[f?.rarity === "Legendary" ? "gold" : "fish-violet"] ?? "#fd4"} intensity={0.6} distance={1.2} />}
    </group>
  );
}
