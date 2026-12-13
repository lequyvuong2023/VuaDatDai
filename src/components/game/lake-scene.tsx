import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LivingWater } from "./living-water";

// All scenery is composed locally, batched by palette role, with no model downloads.
const ROLES = ["wood", "wood-light", "wood-dark", "rope", "grass", "leaf", "pine", "rock", "sand", "teal", "canvas", "orange", "pink", "lamp"] as const;
type Role = typeof ROLES[number];
type Vec = [number, number, number];
function palette() {
  const css = getComputedStyle(document.documentElement);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  return Object.fromEntries(ROLES.map(role => {
    if (!context) return [role, new THREE.Color()];
    context.fillStyle = css.getPropertyValue(`--lake-${role}`).trim();
    context.fillRect(0, 0, 1, 1);
    const d = context.getImageData(0, 0, 1, 1).data;
    return [role, new THREE.Color().setRGB((d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255, THREE.SRGBColorSpace)];
  })) as Record<Role, THREE.Color>;
}

/** Static low-poly scenery is merged into one mesh per palette role. */
export function buildLakeScenery() {
  const buckets = new Map<Role, THREE.BufferGeometry[]>();
  const put = (role: Role, geometry: THREE.BufferGeometry, position: Vec, rotation: Vec = [0, 0, 0], scale: Vec = [1, 1, 1]) => {
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale)));
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.deleteAttribute("uv");
    const list = buckets.get(role) ?? []; list.push(flat); buckets.set(role, list);
  };
  const box = (role: Role, p: Vec, size: Vec, rotation: Vec = [0, 0, 0]) => put(role, new THREE.BoxGeometry(...size), p, rotation);
  const rock = (p: Vec, r: number, role: Role = "rock", scale: Vec = [1, 0.8, 1]) => put(role, new THREE.IcosahedronGeometry(r, 0), p, [0.3, p[0], 0.15], scale);
  const beam = (role: Role, a: Vec, b: Vec, radius: number) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(radius, radius * 1.12, direction.length(), 7);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    put(role, geometry, start.add(end).multiplyScalar(0.5).toArray() as Vec);
  };
  const lantern = (x: number, z: number) => {
    beam("wood-dark", [x, -0.13, z], [x, 1.12, z], 0.035);
    beam("wood", [x - 0.05, 1.12, z], [x + 0.28, 1.12, z], 0.027);
    beam("wood-dark", [x + 0.22, 1.12, z], [x + 0.22, 0.98, z], 0.009);
    box("lamp", [x + 0.22, 0.87, z], [0.12, 0.19, 0.12]);
    put("wood-dark", new THREE.ConeGeometry(0.12, 0.07, 4), [x + 0.22, 0.995, z], [0, Math.PI / 4, 0]);
    box("wood-dark", [x + 0.22, 0.755, z], [0.14, 0.025, 0.14]);
    for (const dx of [-0.055, 0.055]) for (const dz of [-0.055, 0.055]) box("wood-dark", [x + 0.22 + dx, 0.865, z + dz], [0.012, 0.2, 0.012]);
  };
  const fence = (x: number, z: number, length: number, angle = 0) => {
    const v = (t: number, y: number): Vec => [x + Math.cos(angle) * t, y, z + Math.sin(angle) * t];
    const n = Math.ceil(length / 0.8);
    for (let i = 0; i <= n; i++) beam("wood-dark", v(i * length / n, -0.13), v(i * length / n, 0.47), 0.032);
    for (const y of [0.16, 0.36]) beam("wood", v(0, y), v(length, y), 0.022);
  };
  const flower = (x: number, z: number, r = 0.16) => {
    rock([x, -0.02, z], r, "leaf");
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4;
      rock([x + Math.sin(a) * r * 0.6, 0.07 + (j % 2) * 0.04, z + Math.cos(a) * r * 0.6], 0.027, "pink");
    }
  };
  const tree = (x: number, z: number, height: number, pine: boolean) => {
    beam("wood-dark", [x, -0.16, z], [x, height * 0.75, z], 0.055);
    if (pine) for (let j = 0; j < 3; j++) put(j === 1 ? "leaf" : "pine", new THREE.ConeGeometry(height * (0.24 - j * 0.055), height * 0.48, 7), [x, height * (0.38 + j * 0.22), z]);
    else {
      rock([x, height * 0.75, z], height * 0.29, "leaf", [1, 1.15, 1]);
      rock([x - height * 0.2, height * 0.68, z + 0.12], height * 0.23, "grass");
      rock([x + height * 0.19, height * 0.8, z - 0.1], height * 0.24, "leaf");
    }
  };
  const tent = (x: number, z: number, role: Role, angle: number) => {
    const shape = new THREE.Shape(); shape.moveTo(-0.65, 0); shape.lineTo(0, 0.95); shape.lineTo(0.65, 0); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -0.6); put(role, g, [x, -0.13, z], [0, angle, 0]);
    const entrance = new THREE.Shape(); entrance.moveTo(-0.3, 0); entrance.lineTo(0, 0.69); entrance.lineTo(0.3, 0); entrance.closePath();
    put("wood-dark", new THREE.ShapeGeometry(entrance), [x + Math.sin(angle) * 0.605, -0.13, z + Math.cos(angle) * 0.605], [0, angle, 0]);
    for (const side of [-1, 1]) {
      const a: Vec = [x + Math.cos(angle) * side * 0.67, -0.1, z - Math.sin(angle) * side * 0.67];
      const b: Vec = [x + Math.cos(angle) * side * 1.0, -0.13, z - Math.sin(angle) * side * 1.0 + 0.35];
      beam("rope", a, b, 0.008); beam("wood-dark", b, [b[0], 0.01, b[2]], 0.012);
    }
  };
  const picnic = (x: number, z: number) => {
    for (let i = 0; i < 5; i++) box(i % 2 ? "wood" : "wood-light", [x, 0.37, z + (i - 2) * 0.115], [1.25, 0.05, 0.105]);
    for (const side of [-1, 1]) {
      box("wood-light", [x, 0.12, z + side * 0.49], [1.4, 0.05, 0.22]);
      for (const dx of [-0.42, 0.42]) beam("wood-dark", [x + dx, -0.14, z + side * 0.42], [x + dx, 0.34, z + side * 0.18], 0.035);
    }
    for (let i = 0; i < 3; i++) put(i % 2 ? "teal" : "canvas", new THREE.CylinderGeometry(0.035, 0.026, 0.085, 8), [x + (i - 1) * 0.21, 0.44, z]);
  };

  // Broad dirt loop, inner sand bank and a second trail connecting camp to the portal.
  put("sand", new THREE.RingGeometry(3.65, 4.1, 72), [0, -0.12, 0], [-Math.PI / 2, 0, 0], [1.13, 1, 1]);
  put("grass", new THREE.RingGeometry(3.4, 3.65, 72), [0, -0.125, 0], [-Math.PI / 2, 0, 0], [1.13, 1, 1]);
  box("sand", [-4.7, -0.14, -3.6], [5.2, 0.018, 0.55], [0, -0.22, 0]);
  // Walkable pier: deck stays at character foot height; individual boards, ropes and submerged posts.
  for (let i = 0; i < 19; i++) box(i % 3 ? "wood" : "wood-light", [-0.7, -0.04, -4.6 + i * 0.14], [0.92, 0.08, 0.13]);
  for (const side of [-1, 1]) {
    const x = -0.7 + side * 0.43;
    for (let i = 0; i < 5; i++) {
      const z = -4.5 + i * 0.56;
      beam("wood-dark", [x, -0.55, z], [x, 0.38, z], 0.043);
      put("wood-light", new THREE.CylinderGeometry(0.057, 0.057, 0.035, 8), [x, 0.39, z]);
      for (const y of [0.28, 0.32]) put("rope", new THREE.TorusGeometry(0.047, 0.009, 4, 9), [x, y, z], [Math.PI / 2, 0, 0]);
      if (i < 4) for (let k = 0; k < 4; k++) beam("rope", [x, 0.31 - Math.sin(k / 4 * Math.PI) * 0.07, z + k * 0.14], [x, 0.31 - Math.sin((k + 1) / 4 * Math.PI) * 0.07, z + (k + 1) * 0.14], 0.009);
    }
  }
  lantern(-1.08, -2.03);
  put("rock", new THREE.CylinderGeometry(0.075, 0.057, 0.12, 10, 1, true), [-0.99, 0.06, -2.55]);
  put("wood-dark", new THREE.TorusGeometry(0.069, 0.007, 4, 12, Math.PI), [-0.99, 0.13, -2.55]);
  // Hollow boat hulls with separate gunwales, ribs, benches and a paddle.
  for (let i = 0; i < 3; i++) {
    const x = 2.6 - i * 0.43, z = 0.85 + i * 0.66, angle = -0.45 + i * 0.2;
    const v = (a: number, y: number, b: number): Vec => [x + a * Math.cos(angle) + b * Math.sin(angle), y, z - a * Math.sin(angle) + b * Math.cos(angle)];
    const shape = new THREE.Shape(); shape.moveTo(0, -0.65); shape.quadraticCurveTo(0.42, -0.3, 0.29, 0.4); shape.quadraticCurveTo(0.2, 0.61, 0, 0.68); shape.quadraticCurveTo(-0.2, 0.61, -0.29, 0.4); shape.quadraticCurveTo(-0.42, -0.3, 0, -0.65);
    put("wood-dark", new THREE.ShapeGeometry(shape, 6), v(0, -0.04, 0), [-Math.PI / 2, 0, -angle]);
    for (const side of [-1, 1]) for (let j = 0; j < 8; j++) {
      const a = j / 8 * Math.PI, b = (j + 1) / 8 * Math.PI;
      beam("wood", v(side * Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.65), v(side * Math.sin(b) * 0.3, 0.1, Math.cos(b) * 0.65), 0.045);
      beam("wood-light", v(side * Math.sin(a) * 0.3, 0.16, Math.cos(a) * 0.65), v(side * Math.sin(b) * 0.3, 0.16, Math.cos(b) * 0.65), 0.018);
    }
    for (const b of [-0.26, 0.24]) box("wood-light", v(0, 0.1, b), [0.51, 0.045, 0.14], [0, angle, 0]);
    beam("wood-light", v(-0.2, 0.18, -0.38), v(0.4, 0.18, 0.35), 0.015);
    box("wood-light", v(0.4, 0.18, 0.35), [0.13, 0.026, 0.3], [0, angle - 0.7, 0]);
  }
  // Reed clusters, rocks and lilies leave the casting lane unobstructed.
  for (let i = 0; i < 27; i++) {
    const a = i * 2.39996, r = 3.5;
    const x = Math.cos(a) * r * 1.12, z = Math.sin(a) * r;
    if (x < 0 && x > -1.45 && z < -2.2) continue;
    if (i % 3 === 0) rock([x, -0.04, z], 0.19 + i % 4 * 0.05);
    else {
      for (let j = 0; j < 4; j++) {
        const dx = (j - 1.5) * 0.045, h = 0.25 + j % 3 * 0.1;
        beam("leaf", [x + dx, -0.12, z], [x + dx + 0.07, h, z + 0.04], 0.012);
        put("wood-dark", new THREE.CapsuleGeometry(0.022, 0.08, 2, 5), [x + dx + 0.07, h, z + 0.04]);
      }
    }
  }
  for (const [x, z] of [[-2.5, -0.9], [-2.35, 0.6], [1.55, -1.7], [0.8, 2.3]] as [number, number][]) {
    for (let i = 0; i < 4; i++) put("leaf", new THREE.CircleGeometry(0.14 + (i % 2) * 0.06, 12, 0, Math.PI * 1.85), [x + (i % 2) * 0.3, -0.064, z + Math.floor(i / 2) * 0.3], [-Math.PI / 2, 0, i]);
    for (let i = 0; i < 7; i++) put("pink", new THREE.SphereGeometry(0.06, 5, 4), [x + Math.sin(i * Math.PI * 2 / 7) * 0.07, 0.0, z + Math.cos(i * Math.PI * 2 / 7) * 0.07], [0.5, i, 0], [0.55, 1, 1]);
    rock([x, 0.03, z], 0.035, "lamp");
  }
  // Campsite to the west, picnic clearing to the east.
  tent(-5.0, -0.9, "orange", 0.55); tent(-3.9, 3.1, "teal", -0.4); tent(4.6, 2.8, "canvas", -1.1);
  picnic(3.9, -2.3); picnic(-2.2, 4.6);
  for (const [x, z] of [[-4.9, -2.1], [3.5, -3.3], [3.8, 2.5], [-3.6, 3.3]] as [number, number][]) lantern(x, z);
  const fireX = -4.7, fireZ = 1.2;
  for (let i = 0; i < 9; i++) rock([fireX + Math.cos(i * 0.7) * 0.3, -0.035, fireZ + Math.sin(i * 0.7) * 0.3], 0.1);
  for (let i = 0; i < 3; i++) beam("wood-dark", [fireX - 0.2, -0.04, fireZ + (i - 1) * 0.09], [fireX + 0.2, 0.02, fireZ - (i - 1) * 0.09], 0.045);
  for (const z of [fireZ - 0.7, fireZ + 0.7]) beam("wood", [fireX - 0.55, 0.02, z], [fireX + 0.55, 0.02, z], 0.12);
  for (let i = 0; i < 6; i++) beam("wood-dark", [-6, -0.01 + Math.floor(i / 3) * 0.12, 1 + i % 3 * 0.12], [-5.5, -0.01 + Math.floor(i / 3) * 0.12, 1 + i % 3 * 0.12], 0.07);
  for (const [x, z] of [[-5.9, -0.7], [-5.8, -0.25], [5.2, 2.7]] as [number, number][]) {
    box("wood", [x, 0.04, z], [0.3, 0.36, 0.3]);
    for (const dx of [-0.12, 0.12]) box("wood-light", [x + dx, 0.04, z + 0.157], [0.035, 0.34, 0.018]);
    beam("wood-dark", [x - 0.13, -0.12, z + 0.17], [x + 0.13, 0.19, z + 0.17], 0.015);
  }
  fence(0.5, -4.25, 2.3, 0.2); fence(-3.6, 4.0, 1.8, 0.1); fence(4.1, 0.1, 1.8, Math.PI / 2);
  // Forest is sparse near the camera and denser behind the lake.
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2, r = 5.7 + (i % 3) * 0.65;
    const x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r;
    if (z < -3.1 && x > -3.3 && x < 2.8) continue;
    tree(x, z, 1.4 + (i % 5) * 0.27, i % 3 !== 0);
  }
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4, r = 4.35 + i % 3 * 0.2;
    flower(Math.cos(a) * r * 1.12, Math.sin(a) * r, 0.13 + i % 3 * 0.03);
  }
  // Upstream ribbon with a planked footbridge beyond the picnic clearing.
  const stream = new THREE.Shape();
  stream.moveTo(0.15, -3.15); stream.bezierCurveTo(-0.25, -4.6, 1.15, -5.5, 0.35, -8.4);
  stream.lineTo(1.05, -8.4); stream.bezierCurveTo(1.8, -5.5, 0.55, -4.6, 0.85, -3.15); stream.closePath();
  put("teal", new THREE.ShapeGeometry(stream, 20), [0, -0.13, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 13; i++) {
    const x = -0.25 + i * 0.14;
    const y = 0.03 + Math.sin(i / 12 * Math.PI) * 0.11;
    box(i % 3 ? "wood" : "wood-light", [x, y, 5.7], [0.13, 0.05, 0.7]);
    if (i % 3 === 0) for (const z of [5.36, 6.04]) beam("wood-dark", [x, -0.25, z], [x, y + 0.4, z], 0.028);
    if (i < 12) for (const z of [5.36, 6.04]) beam("wood", [x, y + 0.33, z], [x + 0.14, 0.36 + Math.sin((i + 1) / 12 * Math.PI) * 0.11, z], 0.02);
  }
  // Low faceted backdrop hills, never a wall around the walk-through portal.
  for (let i = 0; i < 6; i++) rock([-6 + i * 2.5, 0.2, 8.2 + i % 2], 2.2, i % 2 ? "grass" : "rock", [1.3, 0.8 + i % 2 * 0.4, 1]);
  const merged = [...buckets].map(([role, geometries]) => {
    const geometry = mergeGeometries(geometries);
    for (const part of geometries) part.dispose();
    geometry?.computeBoundingSphere();
    return { role, geometry };
  });
  return merged;
}

function Campfire({ colors }: { colors: Record<Role, THREE.Color> }) {
  const flame = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime;
    if (flame.current) { flame.current.scale.set(1 + Math.sin(t * 9) * 0.12, 1 + Math.sin(t * 13) * 0.18, 1); flame.current.rotation.y = t * 0.5; }
    if (light.current) light.current.intensity = (scene.userData["night"] ? 1.2 : 0.25) + Math.sin(t * 15) * 0.08;
  });
  return <group position={[-4.7, 0, 1.2]}>
    <group ref={flame}>
      <mesh position={[0, 0.16, 0]}><coneGeometry args={[0.18, 0.4, 7]} /><meshBasicMaterial color={colors.orange} toneMapped={false} /></mesh>
      <mesh position={[0.02, 0.1, 0.02]}><coneGeometry args={[0.1, 0.27, 6]} /><meshBasicMaterial color={colors.lamp} toneMapped={false} /></mesh>
    </group>
    <pointLight ref={light} position={[0, 0.5, 0]} color={colors.orange} distance={3} decay={2} intensity={1} />
  </group>;
}

function LakeDetails({ colors }: { colors: Record<Role, THREE.Color> }) {
  const fish = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    fish.current?.children.forEach((child, i) => {
      const t = clock.elapsedTime * (0.18 + i * 0.014) + i * 1.8;
      child.position.set(Math.cos(t) * (1.15 + i * 0.12), -0.055, Math.sin(t) * (1.1 + i * 0.15));
      child.rotation.y = -t;
    });
  });
  return <group ref={fish}>{Array.from({ length: 5 }, (_, i) => <group key={i}>
    <mesh scale={[0.11 + i * 0.007, 0.008, 0.026]}><sphereGeometry args={[1, 7, 4]} /><meshBasicMaterial color={colors["wood-dark"]} transparent opacity={0.28} depthWrite={false} /></mesh>
    <mesh position={[-0.115, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.035, 0.065, 3]} /><meshBasicMaterial color={colors["wood-dark"]} transparent opacity={0.24} depthWrite={false} /></mesh>
  </group>)}</group>;
}

function WaterFacets({ colors }: { colors: Record<Role, THREE.Color> }) {
  const geometry = useMemo(() => {
    const positions: number[] = [], shades: number[] = [];
    const shade = new THREE.Color();
    for (let x = -3.3; x < 3.3; x += 0.3) for (let z = -3.3; z < 3.3; z += 0.3) {
      if (Math.hypot(x, z) > 3.05) continue;
      const n = Math.abs(Math.sin(x * 13 + z * 17));
      const vertices = n > 0.5 ? [[x, z], [x + 0.3, z], [x, z + 0.3]] : [[x + 0.3, z], [x + 0.3, z + 0.3], [x, z + 0.3]];
      shade.copy(colors.teal).lerp(colors.canvas, n * 0.8);
      for (const [a, b] of vertices) { positions.push((a ?? 0) * 1.13, -0.071, b ?? 0); shades.push(shade.r, shade.g, shade.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
    return g;
  }, [colors]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshBasicMaterial vertexColors transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} /></mesh>;
}

export function LakeScene({ x }: { x: number }) {
  const colors = useMemo(palette, []);
  const scenery = useMemo(buildLakeScenery, []);
  useEffect(() => () => { for (const part of scenery) part.geometry?.dispose(); }, [scenery]);
  return <group name="camping-lake" position={[x, 0, 0]}>
    <group scale={[1.13, 1, 1]}><LivingWater x={0} z={0} radius={3.4} /></group>
    <WaterFacets colors={colors} />
    {scenery.map(({ role, geometry }) => geometry && <mesh key={role} name={`lake-${role}`} geometry={geometry} castShadow={role !== "sand" && role !== "grass"} receiveShadow>
      <meshStandardMaterial color={colors[role]} flatShading roughness={role.startsWith("wood") ? 0.82 : 0.95} emissive={colors[role]} emissiveIntensity={role === "lamp" ? 0.8 : 0} />
    </mesh>)}
    <Campfire colors={colors} />
    <LakeDetails colors={colors} />
  </group>;
}