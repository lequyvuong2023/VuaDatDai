import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

export const SPECIAL_FISH_SHAPES = ["dolphin", "whale", "sunfish", "megalodon", "axolotl", "eel"];
/** Expanded species have individual silhouettes, animated tails and appendages. */
export function SpecialFish({ shape, primary, secondary, ink, paper, swim }: {
  shape: string; primary: string; secondary: string; ink: string; paper: string; swim: number;
}) {
  const tail = useRef<Group>(null), fins = useRef<Group>(null);
  const mammal = shape === "dolphin" || shape === "whale";
  const L = shape === "sunfish" ? 0.42 : shape === "eel" ? 0.85 : 0.7;
  const H = shape === "sunfish" ? 0.6 : shape === "eel" ? 0.12 : shape === "whale" ? 0.32 : 0.24;
  const W = shape === "sunfish" ? 0.15 : shape === "eel" ? 0.1 : 0.24;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * swim;
    if (tail.current) {
      tail.current.rotation.y = mammal ? 0 : Math.sin(t * 7) * 0.4;
      tail.current.rotation.z = mammal ? Math.sin(t * 6) * 0.22 : 0;
    }
    if (fins.current) fins.current.rotation.x = Math.sin(t * 5) * 0.12;
  });
  const mat = (c: string) => <meshStandardMaterial color={c} roughness={0.4} />;
  return <group>
    <mesh scale={[L / 2, H / 2, W / 2]}><sphereGeometry args={[1, 24, 16]} />{mat(primary)}</mesh>
    {shape !== "eel" && <mesh position={[0.01, -H * 0.18, 0]} scale={[L * 0.42, H * 0.32, W * 0.45]}><sphereGeometry args={[1, 20, 12]} />{mat(secondary)}</mesh>}
    {shape === "axolotl" && <mesh position={[0.23, 0.025, 0]} scale={[0.14, 0.095, 0.145]}><sphereGeometry args={[1, 20, 14]} />{mat(primary)}</mesh>}
    {[1, -1].map(side => <group key={side} position={[L * 0.3, H * 0.1, side * (shape === "axolotl" ? 0.13 : W * 0.4)]}>
      <mesh><sphereGeometry args={[0.031, 12, 8]} />{mat(paper)}</mesh>
      <mesh position={[0.011, 0, side * 0.018]}><sphereGeometry args={[0.019, 10, 8]} />{mat(ink)}</mesh>
      <mesh position={[0.018, 0.009, side * 0.028]}><sphereGeometry args={[0.006, 6, 4]} />{mat(paper)}</mesh>
    </group>)}
    {shape === "dolphin" && <mesh position={[L * 0.5, -0.02, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.035, 0.19, 16]} />{mat(primary)}</mesh>}
    {shape === "whale" && <>
      <mesh position={[0.3, -0.02, 0]} scale={[0.12, 0.1, 0.115]}><sphereGeometry args={[1, 20, 12]} />{mat(primary)}</mesh>
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[0.12, -0.115, (i - 2) * 0.027]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.003, 0.003, 0.3, 6]} />{mat(secondary)}</mesh>)}
      {Array.from({ length: 6 }, (_, i) => <mesh key={`b${i}`} position={[0.27 + (i % 3) * 0.04, 0.065, (i < 3 ? 1 : -1) * 0.07]}><sphereGeometry args={[0.014, 8, 6]} />{mat(secondary)}</mesh>)}
    </>}
    {shape === "megalodon" && <>
      <mesh position={[0.29, -0.035, 0]} scale={[0.13, 0.065, 0.115]}><sphereGeometry args={[1, 16, 12]} />{mat(ink)}</mesh>
      {[1, -1].flatMap(side => Array.from({ length: 7 }, (_, i) => <mesh key={`${side}-${i}`} position={[0.23 + (i % 4) * 0.032, -0.018, side * (0.045 + Math.floor(i / 4) * 0.018)]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.013, 0.036, 3]} />{mat(paper)}</mesh>))}
      {[1, -1].flatMap(side => Array.from({ length: 4 }, (_, i) => <mesh key={`g${side}-${i}`} position={[0.08 - i * 0.025, 0, side * 0.117]} rotation={[0, 0, -0.25]}><cylinderGeometry args={[0.002, 0.002, 0.08, 5]} />{mat(ink)}</mesh>))}
    </>}
    {shape === "axolotl" && <>
      {[1, -1].flatMap(side => Array.from({ length: 3 }, (_, i) => <group key={`${side}-${i}`} position={[0.16 + i * 0.052, 0.045, side * 0.11]} rotation={[side * (0.45 + i * 0.25), 0, (i - 1) * 0.25]}>
        <mesh position={[0, 0.07, side * 0.02]}><cylinderGeometry args={[0.008, 0.013, 0.15, 8]} />{mat(secondary)}</mesh>
        {[-1, 1].flatMap(branch => [0.045, 0.075, 0.105].map(y => <mesh key={`${branch}-${y}`} position={[branch * 0.022, y, side * 0.02]} rotation={[0, 0, branch * 0.8]}><cylinderGeometry args={[0.002, 0.005, 0.052, 6]} />{mat(secondary)}</mesh>))}
      </group>))}
      {[1, -1].flatMap(side => [-0.17, 0.1].map(x => <mesh key={`${side}-${x}`} position={[x, -0.1, side * 0.1]} scale={[0.06, 0.025, 0.075]}><sphereGeometry args={[1, 10, 8]} />{mat(primary)}</mesh>))}
    </>}
    {mammal || shape === "megalodon" ? <mesh position={[-0.04, shape === "megalodon" ? 0.2 : 0.16, 0]} rotation={[0, 0, -0.4]} scale={[1, shape === "whale" ? 0.4 : 1, 0.25]}><coneGeometry args={[0.07, 0.18, 4]} />{mat(primary)}</mesh> : null}
    <group ref={fins}>
      {shape === "sunfish" ? [1, -1].map(side => <mesh key={side} position={[-0.04, side * 0.33, 0]} rotation={[0, 0, side < 0 ? Math.PI : 0]} scale={[1, 1, 0.25]}><coneGeometry args={[0.075, 0.26, 4]} />{mat(secondary)}</mesh>)
        : mammal || shape === "megalodon" ? [1, -1].map(side => <mesh key={side} position={[0.09, -0.075, side * 0.17]} rotation={[side * 0.45, 0, -0.35]} scale={[shape === "whale" ? 0.2 : 0.11, 0.02, 0.065]}><sphereGeometry args={[1, 14, 10]} />{mat(secondary)}</mesh>) : null}
    </group>
    <group ref={tail} position={[-L / 2 + 0.02, 0, 0]}>
      {shape === "sunfish" ? <mesh position={[-0.025, 0, 0]} scale={[0.04, 0.19, 0.06]}><sphereGeometry args={[1, 12, 10]} />{mat(secondary)}</mesh>
        : shape === "eel" || shape === "axolotl" ? <>
          <mesh position={[-0.13, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.045, 0.3, 14]} />{mat(primary)}</mesh>
          <mesh position={[-0.08, 0.035, 0]} scale={[0.22, 0.065, 0.008]}><sphereGeometry args={[1, 16, 10]} />{mat(secondary)}</mesh>
        </> : [1, -1].map(side => <mesh key={side} position={[-0.1, mammal ? 0 : side * 0.08, mammal ? side * 0.095 : 0]} rotation={[mammal ? Math.PI / 2 : 0, 0, Math.PI / 2 + side * 0.6]} scale={[1, 1, 0.24]}><coneGeometry args={[0.08, 0.2, 4]} />{mat(primary)}</mesh>)}
    </group>
    {shape === "eel" && Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-0.28 + i * 0.1, 0.03, i % 2 ? -0.06 : 0.06]} rotation={[0, 0, i % 2 ? -0.6 : 0.6]}><boxGeometry args={[0.06, 0.008, 0.006]} /><meshBasicMaterial color={secondary} /></mesh>)}
  </group>;
}