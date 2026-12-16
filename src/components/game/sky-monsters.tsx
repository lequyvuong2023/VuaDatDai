import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { bossAttackProgress, bossFocus, monsterSkin, type MonsterSkin, type SkyMob } from '@/lib/sky-rpg';
import type { SkyController } from '@/hooks/use-sky-rpg';
import { SceneHtml as Html } from './scene-label';
import { blinkScale, damping, turnTowards } from '@/lib/character-motion';

// Presentation only: positions, targets and strikes come from the server; this file draws and animates them.
type Part = RefObject<THREE.Group | null>;
type Rig = { armL: Part; armR: Part; legL: Part; legR: Part; jaw: Part; wingL: Part; wingR: Part; tail: Part; lids: Part };
const INK = '#2a1f33', FANG = '#fff6e0';
const Toon = ({ c }: { c: string }) => <meshToonMaterial color={c} emissive={c} emissiveIntensity={1} />;
const Glow = ({ c }: { c: string }) => <meshBasicMaterial color={c} toneMapped={false} />;

function wingShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(0.14, 0.34); s.lineTo(0.66, 0.44);
  s.quadraticCurveTo(0.52, 0.22, 0.58, 0.02); s.quadraticCurveTo(0.44, 0.1, 0.38, -0.12);
  s.quadraticCurveTo(0.25, 0, 0.17, -0.18); s.lineTo(0, 0);
  return new THREE.ShapeGeometry(s, 6);
}

function Eyes({ skin, y, z, gap, size, lids, fierce }: { skin: MonsterSkin; y: number; z: number; gap: number; size: number; lids: Part; fierce: number }) {
  return <group ref={lids} position={[0, y, z]}>
    {[-1, 1].map(s => <group key={s} position={[s * gap, 0, 0]}>
      <mesh><sphereGeometry args={[size, 12, 10]} /><Glow c={skin.eye} /></mesh>
      <mesh position={[0, 0, size * 0.78]} scale={[0.32, 1, 0.4]}><sphereGeometry args={[size * 0.62, 8, 8]} /><meshBasicMaterial color={INK} /></mesh>
      <mesh position={[s * -0.01, size * 1.05, size * 0.5]} rotation={[0.3, 0, -s * fierce]}><boxGeometry args={[size * 2.5, size * 0.55, size * 0.9]} /><Toon c={skin.accent} /></mesh>
    </group>)}
  </group>;
}

function Jaw({ rig, y, z, width, teeth }: { rig: Rig; y: number; z: number; width: number; teeth: number }) {
  const row = Array.from({ length: teeth }, (_, n) => (n - (teeth - 1) / 2) * (width / teeth));
  return <group position={[0, y, z]}>
    {row.map(x => <mesh key={x} position={[x, -0.01, 0.02]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[width / teeth * 0.38, 0.075, 4]} /><meshBasicMaterial color={FANG} /></mesh>)}
    <group ref={rig.jaw}>
      <mesh position={[0, -0.06, -0.02]} scale={[1, 0.5, 0.6]}><sphereGeometry args={[width * 0.56, 12, 8]} /><meshBasicMaterial color={INK} /></mesh>
      {row.slice(1).map(x => <mesh key={x} position={[x - width / teeth / 2, -0.075, 0.03]}><coneGeometry args={[width / teeth * 0.34, 0.065, 4]} /><meshBasicMaterial color={FANG} /></mesh>)}
    </group>
  </group>;
}

function Mushroom({ skin, boss, rig }: { skin: MonsterSkin; boss: boolean; rig: Rig }) {
  const spots = [[0.25, 0.4], [0.75, 1.9], [0.7, 3.6], [0.72, 5.2], [1.15, 0.9], [1.12, 2.8], [1.18, 4.5], [1.1, 6]] as const;
  return <>
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.legL : rig.legR} position={[s * 0.17, 0.22, 0]}>
      <mesh position={[0, -0.08, 0]} castShadow><capsuleGeometry args={[0.095, 0.1, 4, 10]} /><Toon c={skin.belly} /></mesh>
      <mesh position={[0, -0.17, 0.06]} scale={[1, 0.55, 1.5]}><sphereGeometry args={[0.125, 12, 8]} /><Toon c={skin.accent} /></mesh>
    </group>)}
    <mesh position={[0, 0.47, 0]} scale={[1, 1, 0.92]} castShadow><capsuleGeometry args={[0.3, 0.26, 6, 16]} /><Toon c={skin.body} /></mesh>
    <mesh position={[0, 0.38, 0.19]} scale={[0.82, 0.86, 0.5]}><sphereGeometry args={[0.24, 14, 10]} /><Toon c={skin.belly} /></mesh>
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.armL : rig.armR} position={[s * 0.33, 0.56, 0.02]}>
      <group rotation={[0, 0, s * 0.45]}>
        <mesh position={[0, -0.14, 0]} castShadow><capsuleGeometry args={[boss ? 0.095 : 0.075, 0.2, 4, 10]} /><Toon c={skin.body} /></mesh>
        <mesh position={[0, -0.3, 0]}><sphereGeometry args={[boss ? 0.13 : 0.1, 12, 10]} /><Toon c={skin.accent} /></mesh>
        {[-1, 0, 1].map(c => <mesh key={c} position={[c * 0.06, -0.4, 0.04]} rotation={[Math.PI - 0.35, 0, c * 0.25]}><coneGeometry args={[0.03, boss ? 0.17 : 0.09, 5]} /><meshBasicMaterial color={FANG} /></mesh>)}
      </group>
    </group>)}
    <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.57, 0.36, 0.09, 22]} /><Toon c={skin.accent} /></mesh>
    <mesh position={[0, 0.83, 0]} scale={[1, 0.8, 1]} castShadow><sphereGeometry args={[0.62, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Toon c={skin.cap} /></mesh>
    {spots.map(([p, a], n) => <mesh key={n} position={[Math.sin(p) * Math.cos(a) * 0.61, 0.83 + Math.cos(p) * 0.61 * 0.8, Math.sin(p) * Math.sin(a) * 0.61]} scale={[1, 0.45, 1]}>
      <sphereGeometry args={[n < 4 ? 0.11 : 0.08, 10, 8]} />{boss ? <Glow c={skin.glow} /> : <Toon c={skin.belly} />}
    </mesh>)}
    {boss && Array.from({ length: 10 }, (_, n) => { const a = n * Math.PI / 5; return <mesh key={n} position={[Math.cos(a) * 0.6, 0.86, Math.sin(a) * 0.6]} rotation={[Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1]}><coneGeometry args={[0.055, 0.3, 5]} /><Toon c={skin.accent} /></mesh>; })}
    {boss && <group position={[0, 1.32, 0]}>
      <mesh><cylinderGeometry args={[0.2, 0.17, 0.1, 12, 1, true]} /><meshStandardMaterial color={skin.glow} metalness={0.7} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      {[0, 1, 2, 3, 4].map(n => <mesh key={n} position={[Math.cos(n * Math.PI * 2 / 5) * 0.19, 0.11, Math.sin(n * Math.PI * 2 / 5) * 0.19]}><coneGeometry args={[0.05, 0.17, 4]} /><meshStandardMaterial color={skin.glow} metalness={0.7} roughness={0.3} /></mesh>)}
    </group>}
    <Eyes skin={skin} y={0.6} z={0.27} gap={0.13} size={0.075} lids={rig.lids} fierce={boss ? 0.55 : 0.4} />
    <Jaw rig={rig} y={0.43} z={0.27} width={boss ? 0.3 : 0.22} teeth={boss ? 6 : 4} />
  </>;
}

function Bat({ skin, captain, rig, wing }: { skin: MonsterSkin; captain: boolean; rig: Rig; wing: THREE.ShapeGeometry }) {
  return <>
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.legL : rig.legR} position={[s * 0.12, 0.2, 0.02]}>
      <mesh position={[0, -0.06, 0]}><capsuleGeometry args={[0.04, 0.08, 4, 8]} /><Toon c={skin.accent} /></mesh>
      {[-1, 1].map(c => <mesh key={c} position={[c * 0.035, -0.15, 0.05]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.022, 0.09, 4]} /><meshBasicMaterial color={FANG} /></mesh>)}
    </group>)}
    <mesh position={[0, 0.48, 0]} scale={[1, 1.06, 0.94]} castShadow><sphereGeometry args={[0.33, 18, 14]} /><Toon c={skin.body} /></mesh>
    <mesh position={[0, 0.4, 0.2]} scale={[0.78, 0.8, 0.5]}><sphereGeometry args={[0.25, 14, 10]} /><Toon c={skin.belly} /></mesh>
    {[-1, 1].map(s => <group key={s} position={[s * 0.19, 0.8, -0.02]} rotation={[0, 0, -s * 0.38]}>
      <mesh castShadow><coneGeometry args={[0.11, 0.38, 6]} /><Toon c={skin.body} /></mesh>
      <mesh position={[0, -0.03, 0.045]} scale={[0.6, 0.75, 0.4]}><coneGeometry args={[0.11, 0.38, 6]} /><Toon c={skin.cap} /></mesh>
    </group>)}
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.wingL : rig.wingR} position={[s * 0.27, 0.52, -0.06]}>
      <mesh geometry={wing} scale={[s * (captain ? 1.25 : 1), captain ? 1.25 : 1, 1]} castShadow><meshToonMaterial color={skin.cap} side={THREE.DoubleSide} /></mesh>
      <mesh position={[s * 0.2, 0.2, 0.004]} rotation={[0, 0, s * -0.95]}><cylinderGeometry args={[0.012, 0.02, 0.5, 5]} /><Toon c={skin.accent} /></mesh>
    </group>)}
    <group ref={rig.tail} position={[0, 0.3, -0.28]}>
      <mesh position={[0, 0, -0.14]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.035, 0.32, 6]} /><Toon c={skin.accent} /></mesh>
      <mesh position={[0, 0, -0.33]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.6, 1, 0.5]}><coneGeometry args={[0.05, 0.11, 4]} /><Toon c={skin.cap} /></mesh>
    </group>
    {captain && <group position={[0, 0.74, 0]}>
      <mesh scale={[1, 0.6, 1]}><sphereGeometry args={[0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={skin.glow} metalness={0.75} roughness={0.3} /></mesh>
      <mesh position={[0, 0.18, 0]}><coneGeometry args={[0.05, 0.2, 5]} /><meshStandardMaterial color={skin.glow} metalness={0.75} roughness={0.3} /></mesh>
    </group>}
    <Eyes skin={skin} y={0.55} z={0.28} gap={0.12} size={0.08} lids={rig.lids} fierce={captain ? 0.55 : 0.32} />
    <mesh position={[0, 0.47, 0.33]}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color={INK} /></mesh>
    <Jaw rig={rig} y={0.41} z={0.29} width={0.17} teeth={2} />
  </>;
}

function Wyvern({ skin, rig, wing }: { skin: MonsterSkin; rig: Rig; wing: THREE.ShapeGeometry }) {
  return <>
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.legL : rig.legR} position={[s * 0.16, 0.36, -0.08]}>
      <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.06, 0.14, 4, 8]} /><Toon c={skin.body} /></mesh>
      {[-1, 0, 1].map(c => <mesh key={c} position={[c * 0.045, -0.23, 0.06]} rotation={[Math.PI / 2 + 0.4, 0, 0]}><coneGeometry args={[0.022, 0.11, 4]} /><meshBasicMaterial color={FANG} /></mesh>)}
    </group>)}
    <mesh position={[0, 0.55, 0]} rotation={[Math.PI / 2 - 0.15, 0, 0]} castShadow><capsuleGeometry args={[0.24, 0.5, 6, 14]} /><Toon c={skin.body} /></mesh>
    {[-0.22, 0, 0.22].map(z => <mesh key={z} position={[0, 0.37 + z * 0.15, z]} scale={[1, 0.4, 0.8]}><sphereGeometry args={[0.19, 12, 8]} /><Toon c={skin.belly} /></mesh>)}
    {[-0.3, -0.12, 0.06, 0.24].map((z, n) => <mesh key={z} position={[0, 0.8 + n * 0.035, z]} rotation={[-0.5, 0, 0]}><coneGeometry args={[0.045, 0.17, 4]} /><Toon c={skin.accent} /></mesh>)}
    <mesh position={[0, 0.82, 0.42]} rotation={[0.7, 0, 0]} castShadow><capsuleGeometry args={[0.11, 0.3, 4, 10]} /><Toon c={skin.body} /></mesh>
    <group position={[0, 1.02, 0.6]}>
      <mesh scale={[1, 0.85, 1.25]} castShadow><sphereGeometry args={[0.19, 14, 10]} /><Toon c={skin.body} /></mesh>
      <mesh position={[0, -0.04, 0.2]} scale={[0.8, 0.6, 1.2]}><sphereGeometry args={[0.13, 12, 8]} /><Toon c={skin.body} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.1, 0.14, -0.14]} rotation={[-0.9, 0, s * 0.3]}><coneGeometry args={[0.04, 0.3, 5]} /><Toon c={skin.glow} /></mesh>)}
      <Eyes skin={skin} y={0.05} z={0.12} gap={0.12} size={0.05} lids={rig.lids} fierce={0.5} />
      <Jaw rig={rig} y={-0.08} z={0.2} width={0.17} teeth={4} />
    </group>
    {[-1, 1].map(s => <group key={s} ref={s < 0 ? rig.wingL : rig.wingR} position={[s * 0.2, 0.74, 0.02]}>
      <mesh geometry={wing} scale={[s * 1.9, 1.9, 1]} castShadow><meshToonMaterial color={skin.cap} side={THREE.DoubleSide} /></mesh>
      <mesh position={[s * 0.36, 0.38, 0.005]} rotation={[0, 0, s * -0.95]}><cylinderGeometry args={[0.018, 0.035, 0.95, 5]} /><Toon c={skin.accent} /></mesh>
    </group>)}
    <group ref={rig.tail} position={[0, 0.48, -0.42]}>
      {[0, 1, 2, 3].map(n => <mesh key={n} position={[0, -n * 0.03, -n * 0.17]}><sphereGeometry args={[0.13 - n * 0.025, 10, 8]} /><Toon c={skin.body} /></mesh>)}
      <mesh position={[0, -0.12, -0.72]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.7, 1, 0.5]}><coneGeometry args={[0.08, 0.2, 4]} /><Toon c={skin.glow} /></mesh>
    </group>
  </>;
}

export function Monster({ mob, sky }: { mob: SkyMob; sky: SkyController }) {
  const root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), alert = useRef<THREE.Group>(null);
  const rig: Rig = { armL: useRef(null), armR: useRef(null), legL: useRef(null), legR: useRef(null), jaw: useRef(null), wingL: useRef(null), wingR: useRef(null), tail: useRef(null), lids: useRef(null) };
  const shown = useRef(new THREE.Vector3(mob.x, mob.y, mob.z)), goal = useRef(new THREE.Vector3());
  const motion = useRef({ yaw: 0, gait: 0, prevHp: mob.hp, diedAt: null as number | null });
  const flash = useRef<THREE.MeshToonMaterial[]>([]);
  const skin = monsterSkin(mob), winged = mob.kind !== 'mushpang';
  const wing = useMemo(() => winged ? wingShape() : null, [winged]);
  useEffect(() => () => wing?.dispose(), [wing]);
  useEffect(() => { const list: THREE.MeshToonMaterial[] = []; body.current?.traverse(o => { const m = (o as THREE.Mesh).material; if (m instanceof THREE.MeshToonMaterial) list.push(m); }); flash.current = list; }, [mob.kind]);
  const scale = mob.boss ? 1.8 : mob.kind === 'wyvern' ? 1.05 : mob.id === 'captain-aibatt' ? 0.95 : 0.68;
  const phase = Array.from(mob.id).reduce((s, c) => s + c.charCodeAt(0), 0) % 47 / 10;
  useFrame(({ clock }, dt) => {
    const g = root.current, b = body.current; if (!g || !b) return;
    const t = clock.elapsedTime + phase, m = motion.current, now = Date.now() + sky.clockOffset;
    if (m.prevHp > 0 && mob.hp <= 0) m.diedAt = t;
    if (m.prevHp <= 0 && mob.hp > 0) { m.diedAt = null; shown.current.set(mob.x, mob.y, mob.z); }
    m.prevHp = mob.hp;
    if (mob.hp <= 0) {
      // Collapse where it fell instead of blinking out of the world.
      const age = m.diedAt === null ? 9 : t - m.diedAt; g.visible = age < 0.8;
      if (g.visible) { const k = age / 0.8; b.scale.setScalar(scale * (1 - k * k)); b.rotation.set(0, k * 5, k * 1.3); b.position.y = -k * 0.25; }
      return;
    }
    g.visible = true;
    const attack = mob.boss && mob.attack && !mob.attack.resolved ? mob.attack : null;
    const wind = attack ? 1 - bossAttackProgress(attack, now) : 0;
    goal.current.set(mob.x, mob.y, mob.z);
    // The server lands a leap at the marked point when the warning ends; travel there during the windup.
    if (attack?.kind === 'leap') { const k = THREE.MathUtils.smoothstep(wind, 0.45, 1); goal.current.x += (attack.x - mob.x) * k; goal.current.z += (attack.z - mob.z) * k; }
    const bx = shown.current.x, by = shown.current.y, bz = shown.current.z;
    if (shown.current.distanceTo(goal.current) > 7) shown.current.copy(goal.current); else shown.current.lerp(goal.current, damping(attack?.kind === 'leap' ? 14 : 5, dt));
    const speed = dt > 0 ? Math.hypot(bx-shown.current.x,by-shown.current.y,bz-shown.current.z) / dt : 0;
    m.gait += (Math.min(1, speed / 1.2) - m.gait) * damping(8, dt);
    const me = sky.pose.current, focus = mob.boss ? bossFocus(mob, sky.user, me) : mob.state === 'chase' ? me : speed > 0.25 ? goal.current : null;
    const near = Math.hypot(me.x - shown.current.x, me.y - shown.current.y, me.z - shown.current.z) < 2.4;
    if (focus && Math.hypot(focus.x - shown.current.x, focus.z - shown.current.z) > 0.15) m.yaw = turnTowards(m.yaw, Math.atan2(focus.x - shown.current.x, focus.z - shown.current.z), dt);
    else if (!attack) m.yaw += Math.sin(t * 0.5) * 0.004;
    const age = sky.receipt?.target === mob.id && sky.receipt.damage ? (performance.now() - sky.receipt.at) / 1000 : 10;
    const recoil = age >= 0 && age < 0.32 ? Math.sin(age / 0.32 * Math.PI) : 0;
    const bite = !mob.boss && near ? Math.max(0, Math.sin(t * 5.2)) : 0;
    const leap = attack?.kind === 'leap' ? Math.sin(Math.max(0, (wind - 0.35) / 0.65) * Math.PI) * 1.7 : 0;
    const crouch = attack?.kind === 'leap' ? Math.min(1, wind / 0.35) * (wind < 0.35 ? 1 : 0) : 0;
    const swell = attack?.kind === 'nova' ? wind : 0, lean = attack?.kind === 'volley' ? wind : 0, raise = attack?.kind === 'zone' ? wind : 0;
    const hover = mob.airborne ? Math.sin(t * 2.5) * 0.18 : Math.abs(Math.sin(t * (mob.kind === 'aibatt' ? 6 : 9))) * (0.03 + m.gait * 0.09);
    g.position.set(shown.current.x - Math.sin(m.yaw) * recoil * 0.2 + Math.sin(m.yaw) * bite * 0.22, shown.current.y + leap + hover, shown.current.z - Math.cos(m.yaw) * recoil * 0.2 + Math.cos(m.yaw) * bite * 0.22);
    g.rotation.y = m.yaw + (swell ? Math.sin(t * 40) * 0.05 * swell : 0);
    b.position.y = 0; b.rotation.set(-recoil * 0.2 - lean * 0.3 + m.gait * 0.16 + bite * 0.2, 0, Math.sin(t * 9) * 0.04 * m.gait);
    const breathe = 1 + Math.sin(t * 2.2) * 0.02;
    b.scale.set(scale * (1 + swell * 0.16 + crouch * 0.12), scale * breathe * (1 + swell * 0.16 - crouch * 0.24), scale * (1 + swell * 0.16 + crouch * 0.12));
    const stride = Math.sin(t * 11) * 0.7 * m.gait;
    if (rig.legL.current) rig.legL.current.rotation.x = stride; if (rig.legR.current) rig.legR.current.rotation.x = -stride;
    const up = -(swell * 2.5 + lean * 1.5 + crouch * 0.6), idle = Math.sin(t * 2.2) * 0.06;
    if (rig.armL.current) rig.armL.current.rotation.set(up - stride * 0.8 + idle - bite * 1.2, 0, -swell * 0.5);
    if (rig.armR.current) rig.armR.current.rotation.set(up - raise * 2.7 + stride * 0.8 + idle - bite * 1.2, 0, swell * 0.5);
    const flap = Math.sin(t * (mob.state === 'chase' || mob.airborne ? 13 : 5)) * (mob.airborne ? 0.6 : 0.2 + m.gait * 0.35);
    if (rig.wingL.current) rig.wingL.current.rotation.set(0, 0.5 - flap, 0); if (rig.wingR.current) rig.wingR.current.rotation.set(0, -0.5 + flap, 0);
    if (rig.tail.current) rig.tail.current.rotation.y = Math.sin(t * 3) * 0.35;
    if (rig.jaw.current) rig.jaw.current.position.y = -(wind * 0.07 + bite * 0.06 + (mob.enraged ? 0.02 + Math.sin(t * 6) * 0.015 : 0));
    if (rig.lids.current) rig.lids.current.scale.y = blinkScale(clock.elapsedTime, phase);
    const lit = age >= 0 && age < 0.16 ? 0.85 : mob.boss && wind ? wind * 0.35 : 0;
    for (const mat of flash.current) { mat.emissive.copy(mat.color).multiplyScalar(0.16); mat.emissive.r += lit; mat.emissive.g += lit * (mob.boss && wind ? 0.25 : 1); mat.emissive.b += lit * (mob.boss && wind ? 0.2 : 1); }
    if (alert.current) { alert.current.visible = !mob.boss && mob.state === 'chase'; alert.current.position.y = scale * 1.55 + Math.abs(Math.sin(t * 6)) * 0.08; }
  });
  const captain = mob.id === 'captain-aibatt', alive = mob.hp > 0;
  return <group ref={root} position={[mob.x, mob.y, mob.z]} onClick={e => { e.stopPropagation(); if (alive) sky.setTarget(mob.id); }}>
    <group ref={body} scale={scale}>
      {mob.kind === 'mushpang' ? <Mushroom skin={skin} boss={mob.boss} rig={rig} /> : mob.kind === 'wyvern' && wing ? <Wyvern skin={skin} rig={rig} wing={wing} /> : wing ? <Bat skin={skin} captain={captain} rig={rig} wing={wing} /> : null}
    </group>
    <group ref={alert} visible={false}>
      <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.05, 0.028, 0.22, 6]} /><Glow c="#ff4d5e" /></mesh>
      <mesh><sphereGeometry args={[0.04, 8, 6]} /><Glow c="#ff4d5e" /></mesh>
    </group>
    {alive && mob.boss && mob.shield_until && <BossShield scale={scale} />}
    {alive && mob.boss && (mob.enraged || mob.frenzy) && <Sparkles count={mob.frenzy ? 30 : 18} scale={[scale * 1.3, scale * 1.4, scale * 1.3]} position={[0, scale * 0.6, 0]} color={mob.frenzy ? '#ff2d2d' : '#ff596c'} size={mob.frenzy ? 6 : 4} speed={mob.frenzy ? 2.4 : 1.4} />}
    {alive && sky.target === mob.id && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><ringGeometry args={[scale * 0.5, scale * 0.6, 32]} /><meshBasicMaterial color="#ffd179" /></mesh>}
    {alive && (sky.target === mob.id || Math.hypot(sky.location.x - mob.x, sky.location.y - mob.y, sky.location.z - mob.z) < 8) && <Html position={[0, scale * 1.75, 0]} center><button className="sky-monster-label" onClick={() => sky.setTarget(mob.id)}>{mob.boss ? '♛ ' : ''}{mob.name} · {mob.level}<progress value={mob.hp} max={mob.max_hp} /></button></Html>}
  </group>;
}

function BossShield({ scale }: { scale: number }) {
  const root = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (root.current) { root.current.rotation.y = clock.elapsedTime * 1.8; root.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 7) * 0.035); } });
  return <group ref={root} position={[0, scale * 0.62, 0]}>
    <mesh><sphereGeometry args={[scale * 0.82, 24, 16]} /><meshBasicMaterial color="#ad7dff" wireframe transparent opacity={0.38} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[scale * 0.86, 0.045, 8, 48]} /><meshBasicMaterial color="#ffd179" transparent opacity={0.9} /></mesh>
    <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[scale * 0.84, 0.025, 8, 48]} /><meshBasicMaterial color="#ad7dff" /></mesh>
  </group>;
}

/** A red reticle under whoever the Boss is hunting, so its choice is readable before it strikes. */
export function BossTargetMark({ mob, sky }: { mob: SkyMob; sky: SkyController }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current; if (!g) return;
    const key = mob.target_key, mine = key === `user:${sky.user}`, hunter = mine ? sky.pose.current : mob.hunters?.find(h => `user:${h.user_id}` === key);
    g.visible = mob.hp > 0 && !!hunter; if (!hunter) return;
    g.position.set(hunter.x, mob.y + 0.05, hunter.z); g.rotation.y = clock.elapsedTime * 2; g.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.08);
  });
  return <group ref={ref} visible={false}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.62, 0.72, 4, 1]} /><meshBasicMaterial color={mob.frenzy ? '#ff2d2d' : '#ff596c'} transparent opacity={0.9} depthWrite={false} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]}><ringGeometry args={[0.4, 0.46, 4, 1]} /><meshBasicMaterial color="#ffd179" transparent opacity={0.8} depthWrite={false} /></mesh>
  </group>;
}
