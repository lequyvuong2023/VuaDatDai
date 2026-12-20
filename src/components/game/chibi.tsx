import { ZodiacPiece } from "./zodiac-piece";
import { zodiacId, type ZodiacAppearance } from "@/lib/zodiac";
import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, Outlines, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import {
  OUTFIT_COLOR,
  PANTS_COLOR,
  SHOES_COLOR,
  EMOTES,
  type Look,
  type Emote,
  type Pattern,
} from "@/lib/fashion";
import { avatarColor, avatarById } from "@/lib/avatar/catalog";
import { garmentToken, artColors } from "@/lib/fishing/art";
import { itemPattern, itemShape, itemVariant } from "@/lib/fashion-procedural";
import { CHARACTER_FEEL, damping, jumpPose, blinkScale } from "@/lib/character-motion";
import { diamondCollection } from "@/lib/diamond-fashion";
import { SkyRegalia } from "./sky-equipment";
import { DiamondWearable } from "./diamond-wearable";

// Three-step toon ramp so shapes read as soft-shaded volumes instead of flat fills.
let ramp: THREE.DataTexture | null = null;
function toonRamp() {
  if (ramp) return ramp;
  const d = new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}
const patCache = new Map<string, THREE.CanvasTexture>();
function patternTex(p: Pattern, base: string) {
  const k = p + base;
  const hit = patCache.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 64);
  if (p === "stripe") {
    g.fillStyle = "#2f5fc4";
    for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 7);
  }
  if (p === "plaid") {
    g.fillStyle = "rgba(40,20,20,.35)";
    for (let i = 0; i < 64; i += 16) {
      g.fillRect(i, 0, 6, 64);
      g.fillRect(0, i, 64, 6);
    }
    g.fillStyle = "rgba(255,240,200,.5)";
    for (let i = 8; i < 64; i += 16) {
      g.fillRect(i, 0, 1, 64);
      g.fillRect(0, i, 64, 1);
    }
  }
  if (p === "star") {
    g.fillStyle = "#ffd84a";
    g.font = "14px sans-serif";
    for (let y = 10; y < 64; y += 20)
      for (let x = (y / 20) % 2 ? 4 : 14; x < 64; x += 20) g.fillText("★", x, y);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  patCache.set(k, t);
  return t;
}

function Toon({ color, map }: { color: string; map?: THREE.Texture | null }) {
  return (
    <meshToonMaterial color={map ? "#ffffff" : color} map={map ?? null} gradientMap={toonRamp()} />
  );
}
const LINE = { thickness: 0.004, color: "#3a2a2a" } as const;
const SKIN = "#ffd9bf",
  HAIR = "#4a2c22";

function Pet({ id, color }: { id: string; color: string }) {
  const g = useRef<THREE.Group>(null);
  const fly = id === "pet_rong";
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) {
      g.current.position.y = fly ? 0.32 + Math.sin(t * 3) * 0.03 : Math.abs(Math.sin(t * 6)) * 0.02;
      g.current.rotation.z = Math.sin(t * 4) * 0.08;
    }
  });
  const col = color;
  return (
    <group ref={g} position={[0.17, 0, -0.12]}>
      <mesh position={[0, 0.05, 0]} scale={[1, 0.85, 1.25]}>
        <sphereGeometry args={[0.045, 14, 12]} />
        <Toon color={col} />
        <Outlines {...LINE} />
      </mesh>
      <mesh position={[0, 0.1, 0.04]}>
        <sphereGeometry args={[0.038, 14, 12]} />
        <Toon color={col} />
        <Outlines {...LINE} />
      </mesh>
      {[-0.018, 0.018].map((x) => (
        <mesh key={x} position={[x, 0.105, 0.075]}>
          <sphereGeometry args={[0.007, 8, 8]} />
          <meshBasicMaterial color="#222" />
        </mesh>
      ))}
      {id === "pet_meo" &&
        [-0.022, 0.022].map((x) => (
          <mesh key={x} position={[x, 0.14, 0.035]} rotation={[0, 0, x > 0 ? -0.3 : 0.3]}>
            <coneGeometry args={[0.014, 0.03, 4]} />
            <Toon color={col} />
          </mesh>
        ))}
      {id === "pet_cun" &&
        [-0.035, 0.035].map((x) => (
          <mesh key={x} position={[x, 0.1, 0.03]} scale={[0.5, 1, 0.8]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <Toon color="#8a6040" />
          </mesh>
        ))}
      {fly &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.05, 0.08, -0.01]} rotation={[0, 0, s * 0.6]}>
            <coneGeometry args={[0.03, 0.06, 3]} />
            <Toon color="#c8ffd9" />
          </mesh>
        ))}
    </group>
  );
}

function Wings({ id, color }: { id: string; color: string }) {
  const L = useRef<THREE.Mesh>(null),
    R = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const a = 0.5 + Math.sin(clock.elapsedTime * 6) * 0.25;
    if (L.current) L.current.rotation.y = a;
    if (R.current) R.current.rotation.y = -a;
  });
  const fairy = id === "canh_tien";
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    if (fairy) {
      s.bezierCurveTo(0.05, 0.12, 0.16, 0.12, 0.14, 0.02);
      s.bezierCurveTo(0.13, -0.05, 0.05, -0.06, 0, 0);
    } else {
      s.lineTo(0.06, 0.1);
      s.lineTo(0.15, 0.06);
      s.lineTo(0.11, 0.02);
      s.lineTo(0.13, -0.03);
      s.lineTo(0.06, -0.01);
      s.lineTo(0, 0);
    }
    return s;
  }, [fairy]);
  const mat = (
    <meshToonMaterial
      color={color}
      gradientMap={toonRamp()}
      transparent
      opacity={fairy ? 0.75 : 1}
      side={THREE.DoubleSide}
      emissive={fairy ? "#6fc7ff" : "#000"}
      emissiveIntensity={fairy ? 0.3 : 0}
    />
  );
  return (
    <group position={[0, 0.15, -0.055]}>
      <mesh ref={L} position={[0.01, 0, 0]}>
        <shapeGeometry args={[shape]} />
        {mat}
      </mesh>
      <mesh ref={R} position={[-0.01, 0, 0]} scale={[-1, 1, 1]}>
        <shapeGeometry args={[shape]} />
        {mat}
      </mesh>
    </group>
  );
}

function Hat({ id, color }: { id: string; color: string }) {
  const avatar = avatarById.get(id);
  if (avatar) {
    const variant = itemVariant(id),
      hair = itemShape(id, "hat") === "hair";
    return (
      <group position={[0, 0.31, 0]}>
        <mesh scale={hair ? [1, 1.15, 1] : [1, 0.65, 1]}>
          <sphereGeometry args={[0.096, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Toon color={color} />
          <Outlines {...LINE} />
        </mesh>
        {hair ? (
          Array.from({ length: 3 + (variant % 3) }, (_, i) => (
            <mesh
              key={i}
              position={[-0.06 + i * 0.025, 0.04, 0.055]}
              rotation={[0.4, 0, -0.2 + i * 0.12]}
              scale={[0.7, 1, 0.5]}
            >
              <coneGeometry args={[0.022, 0.065, 10]} />
              <Toon color={color} />
            </mesh>
          ))
        ) : (
          <mesh position={[0, 0, 0.03]} scale={[1, 0.13, 1]}>
            <sphereGeometry args={[0.11, 20, 12]} />
            <Toon color={color} />
          </mesh>
        )}
      </group>
    );
  }
  if (id === "tai_meo" || id === "tai_tho") {
    const rabbit = id === "tai_tho";
    const c = rabbit ? "#ffffff" : "#ffb3c7";
    return (
      <>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.045, 0.335, 0]} rotation={[0, 0, -s * 0.25]}>
            <mesh scale={rabbit ? [0.6, 1.8, 0.4] : [1, 1, 0.5]}>
              <coneGeometry args={[0.028, 0.05, rabbit ? 12 : 4]} />
              <Toon color={c} />
              <Outlines {...LINE} />
            </mesh>
            <mesh position={[0, -0.003, 0.006]} scale={rabbit ? [0.35, 1.5, 0.3] : [0.6, 0.6, 0.3]}>
              <coneGeometry args={[0.028, 0.045, rabbit ? 12 : 4]} />
              <meshBasicMaterial color="#ff8fb0" />
            </mesh>
          </group>
        ))}
      </>
    );
  }
  if (id === "mu_luoi_trai")
    return (
      <group position={[0, 0.3, 0]}>
        <mesh>
          <sphereGeometry args={[0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Toon color="#e04848" />
          <Outlines {...LINE} />
        </mesh>
        <mesh position={[0, 0.002, 0.08]} rotation={[-0.15, 0, 0]} scale={[1, 0.15, 0.8]}>
          <cylinderGeometry args={[0.06, 0.06, 0.02, 16, 1, false, -Math.PI / 2, Math.PI]} />
          <Toon color="#ffffff" />
        </mesh>
      </group>
    );
  if (id === "mu_phu_thuy")
    return (
      <group position={[0, 0.33, 0]} rotation={[0.15, 0, -0.1]}>
        <mesh>
          <cylinderGeometry args={[0.12, 0.12, 0.012, 24]} />
          <Toon color="#3a2a6a" />
          <Outlines {...LINE} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <coneGeometry args={[0.065, 0.16, 16]} />
          <Toon color="#3a2a6a" />
          <Outlines {...LINE} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.066, 0.066, 0.02, 16]} />
          <Toon color="#ffd84a" />
        </mesh>
      </group>
    );
  return null;
}

function Glasses({ id, color }: { id: string; color: string }) {
  const c = color;
  return (
    <group position={[0, 0.255, 0.082]}>
      {[-0.032, 0.032].map((x) =>
        id === "kinh_tron" || avatarById.has(id) ? (
          <mesh key={x} position={[x, 0, 0]}>
            <torusGeometry args={[0.022, 0.004, 6, 20]} />
            <meshBasicMaterial color={c} />
          </mesh>
        ) : (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, id === "kinh_tim" ? Math.PI : 0]}>
            <circleGeometry args={[0.026, id === "kinh_sao" ? 5 : 3]} />
            <meshBasicMaterial color={c} transparent opacity={0.85} />
          </mesh>
        ),
      )}
      <mesh>
        <boxGeometry args={[0.02, 0.004, 0.004]} />
        <meshBasicMaterial color={c} />
      </mesh>
    </group>
  );
}

/** Chibi character: big round head, glossy eyes, blush, toon shading with soft outline, bouncy motion. */
export function Chibi({
  look,
  moving = false,
  emote,
  emoteAt = 0,
  sparkle = false,
  holdingFish = false,
  fishingStage = null,
  flying = false,
  combat = null,
  rightHand,
  leftHand,
  motionPhase = 0,
  bossOutfit = false,
  zodiacAppearance = {},
}: {
  look: Look;
  moving?: boolean;
  emote?: Emote | null;
  emoteAt?: number;
  sparkle?: boolean;
  holdingFish?: boolean;
  fishingStage?: string | null;
  flying?: boolean;
  combat?: { at:number; damage?:number; classId:string } | null;
  rightHand?: ReactNode;
  leftHand?: ReactNode;
  motionPhase?: number;
  bossOutfit?: boolean;
  zodiacAppearance?: ZodiacAppearance;
}) {
  const body = useRef<THREE.Group>(null),
    legL = useRef<THREE.Group>(null),
    legR = useRef<THREE.Group>(null),
    armL = useRef<THREE.Group>(null),
    armR = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Group>(null);
  const face = useRef<THREE.Group>(null), eyes = useRef<THREE.Group>(null);
  const locomotion = useRef(0);
  const stageAt = useRef(0), lastStage = useRef<string | null>(null);
  if (lastStage.current !== fishingStage) { lastStage.current = fishingStage; stageAt.current = typeof performance === "undefined" ? 0 : performance.now(); }
  const palette = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("2d", { willReadFrequently: true });
    const colors = artColors();
    if (!g) return colors;
    return Object.fromEntries(
      Object.entries(colors).map(([key, value]) => {
        g.clearRect(0, 0, 1, 1);
        g.fillStyle = value;
        g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data;
        return [key, `rgb(${d[0] ?? 0},${d[1] ?? 0},${d[2] ?? 0})`];
      }),
    );
  }, []);
  const diamondOutfit = diamondCollection(look.outfit);
  const diamondPants = diamondCollection(look.pants);
  const diamondShoes = diamondCollection(look.shoes);
  const diamondFace = diamondCollection(look.glasses);
  const diamondHair = diamondCollection(look.jewelry);
  const shirt = diamondOutfit?.base ??
    palette[garmentToken(look.outfit, "outfit")] ?? OUTFIT_COLOR[look.outfit ?? ""] ?? "#ff7a59";
  const pat = itemPattern(look.outfit);
  const patternMap = useMemo(
    () => (pat && typeof document !== "undefined" ? patternTex(pat, shirt) : null),
    [pat, shirt],
  );
  const map = patternMap;
  const pants = diamondPants?.trim ??
    palette[garmentToken(look.pants, "pants")] ?? PANTS_COLOR[look.pants ?? ""] ?? "#4a6bd0";
  const shoes = diamondShoes?.base ??
    palette[garmentToken(look.shoes, "shoes")] ?? SHOES_COLOR[look.shoes ?? ""] ?? "#ffffff";
  const skirt = itemShape(look.pants, "pants") === "skirt";
  const accessory = (kind: "hat" | "glasses" | "wings" | "pet" | "backpack") =>
    palette[garmentToken(look[kind], kind)] ?? shirt;
  const jacket = itemShape(look.outfit, "outfit") === "jacket";
  const coat = itemShape(look.outfit, "outfit") === "coat";
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const since = (performance.now() - emoteAt) / 1000;
    const jump = jumpPose(emote === "jump" ? since : -1);
    const jumping = jump.active && !fishingStage;
    const waving = emote === "wave" && since < 2;
    locomotion.current += ((moving ? 1 : 0) - locomotion.current) * damping(14, dt);
    const run = locomotion.current;
    const idle = (1 - run) * (!fishingStage && !flying && !holdingFish ? 1 : 0);
    if (eyes.current) eyes.current.scale.y = blinkScale(t, motionPhase);
    if (face.current) {
      face.current.rotation.y = Math.sin(t * 0.7 + motionPhase) * 0.045 * idle;
      face.current.rotation.z = Math.sin(t * 1.1 + motionPhase) * 0.025 * idle;
    }
    const sw = Math.sin(t * CHARACTER_FEEL.runRate) * 0.85 * run;
    const hop = jumping
      ? jump.height
      : Math.abs(Math.sin(t * CHARACTER_FEEL.runRate)) * CHARACTER_FEEL.runBounce * run;
    const squash = jumping ? jump.squash : 1 - Math.abs(Math.cos(t * 11)) * 0.055 * run + Math.sin(t * 2.2) * 0.015 * (1 - run);
    if (body.current) {
      body.current.position.y = hop;
      body.current.scale.set(2 - squash, squash, 2 - squash);
      body.current.rotation.z = Math.sin(t * 5.5) * 0.065 * run;
    }
    if (legL.current) legL.current.rotation.x = jumping ? -jump.tuck : sw;
    if (legR.current) legR.current.rotation.x = jumping ? -jump.tuck : -sw;
    // Play Together fishing poses: both hands on the rod, wind-up/throw, lean back while fighting, fish held overhead.
    const fs = fishingStage && !moving ? fishingStage : null;
    const since2 = (performance.now() - stageAt.current) / 750;
    const pose = fs === "caught" || holdingFish ? { arm: -2.8, lean: -0.1, hop: Math.abs(Math.sin(t * 5)) * 0.03 }
      : fs === "casting" ? { arm: since2 < 0.4 ? -2.6 : -1.0, lean: since2 < 0.4 ? -0.25 : 0.25, hop: 0 }
      : fs === "reeling" ? { arm: -1.9 + Math.sin(t * 18) * 0.15, lean: -0.35 + Math.sin(t * 9) * 0.06, hop: 0 }
      : fs === "bite" ? { arm: -1.6 + Math.sin(t * 25) * 0.1, lean: -0.15, hop: 0 }
      : fs && fs !== "idle" && fs !== "missed" ? { arm: -1.1, lean: 0.08, hop: 0 } : null;
    if (pose && body.current) { body.current.rotation.x = pose.lean; body.current.position.y = moving ? hop : pose.hop; body.current.rotation.z = fs === "reeling" ? Math.sin(t * 6) * 0.08 : 0; }
    else if (body.current) body.current.rotation.x = run * 0.12;
    if (armL.current) { armL.current.rotation.x = pose ? pose.arm : jumping ? -0.8 : -sw * 0.8 + Math.sin(t * 1.8 + motionPhase) * 0.035 * idle; armL.current.rotation.z = pose && fs !== "caught" && !holdingFish ? -0.45 : jumping ? -0.65 : -0.06 * idle; }
    if (armR.current) {
      armR.current.rotation.x = pose ? pose.arm : waving ? -2.6 : jumping ? -0.8 : sw * 0.8 + Math.sin(t * 1.8 + motionPhase + 1) * 0.035 * idle;
      armR.current.rotation.z = pose && fs !== "caught" && !holdingFish ? 0.45 : waving ? Math.sin(t * 12) * 0.5 : jumping ? 0.65 : 0;
    }
    const attackAge=combat?(performance.now()-combat.at)/1000:10;
    if(flying){
      if(body.current){body.current.position.y=0.01+Math.sin(t*3)*0.006;body.current.rotation.x=run*0.18;}
      if(legL.current)legL.current.rotation.x=-0.3;
      if(legR.current)legR.current.rotation.x=-0.15;
      if(armL.current)armL.current.rotation.z=-0.25;
      if(armR.current)armR.current.rotation.z=0.25;
    }
    if(combat?.damage&&attackAge>=0&&attackAge<0.4){
      const swing=Math.sin(attackAge/0.4*Math.PI);
      if(armR.current)armR.current.rotation.x=-1.5*swing;
      if(armL.current)armL.current.rotation.x=combat.classId==='acrobat'?-1.3:-0.5*swing;
      if(body.current)body.current.rotation.z=-0.15*swing;
    }
    else if(!pose&&!jumping&&!waving&&!moving&&!flying){
      if(rightHand&&armR.current)armR.current.rotation.x=-0.45+Math.sin(t*1.8+motionPhase)*0.025;
      if(leftHand&&armL.current)armL.current.rotation.x=-0.3;
    }
    if(leftHand&&!pose&&!jumping&&!(combat?.damage&&attackAge>=0&&attackAge<0.4)&&armL.current){
      armL.current.rotation.x=-0.3;
      armL.current.rotation.z=-0.12;
    }
    if (trail.current)
      trail.current.children.forEach((m, i) => {
        const life = (t * 1.4 + i / 6) % 1;
        m.visible = moving || jumping;
        m.position.set(Math.sin(i * 2.1) * 0.06, 0.03 + life * 0.18, -0.06 - life * 0.12);
        m.scale.setScalar((1 - life) * 0.9 + 0.1);
        m.rotation.y = t * 3;
      });
  });
  const em =
    emote && performance.now() - emoteAt < 3000 ? EMOTES.find((e) => e.key === emote)?.icon : null;
  return (
    <group>
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.08, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <group ref={trail}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i}>
            <octahedronGeometry args={[0.012]} />
            <meshBasicMaterial
              color={
                ["#ffd84a", "#ff8fb8", "#8fe3ff", "#ffffff", "#c49bff", "#9cff8f"][i] ?? "#ffffff"
              }
              transparent
              opacity={0.85}
            />
          </mesh>
        ))}
      </group>
      {look.pet && (diamondCollection(look.pet) ? <DiamondWearable id={look.pet}/> : <Pet id={look.pet} color={accessory("pet")} />)}
      <group ref={body}>
        {bossOutfit && <SkyRegalia part="body"/>}
        {zodiacId(zodiacAppearance.armor) && <ZodiacPiece itemKey={zodiacAppearance.armor} part="armor"/>}
        {zodiacId(zodiacAppearance.wings) && <ZodiacPiece itemKey={zodiacAppearance.wings} part="wings"/>}
        {(
          [
            [-0.026, legL],
            [0.026, legR],
          ] as const
        ).map(([x, r]) => (
          <group key={x} ref={r} position={[x, 0.07, 0]}>
            {zodiacId(zodiacAppearance.boots) && <ZodiacPiece itemKey={zodiacAppearance.boots} part="boots" side={x}/> }
            {!diamondPants && <mesh position={[0, -0.028, 0]}>
              <capsuleGeometry args={[0.02, 0.03, 4, 10]} />
              <Toon color={skirt ? SKIN : pants} />
            </mesh>}
            {diamondShoes && look.shoes ? <DiamondWearable id={look.shoes}/> : <mesh position={[0, -0.058, 0.01]} scale={[1, 0.7, 1.35]}>
              <sphereGeometry args={[0.025, 12, 10]} />
              <Toon color={shoes} />
              <Outlines {...LINE} />
            </mesh>}
            {look.shoes === "dep_tho" && (
              <mesh position={[0, -0.04, 0.03]} scale={[0.4, 1.2, 0.3]}>
                <sphereGeometry args={[0.015, 8, 8]} />
                <Toon color="#fff" />
              </mesh>
            )}
          </group>
        ))}
        {diamondPants && look.pants ? <DiamondWearable id={look.pants}/> : skirt ? (
          <mesh position={[0, 0.085, 0]}>
            <coneGeometry args={[0.07, 0.06, 16, 1, true]} />
            <meshToonMaterial color={pants} gradientMap={toonRamp()} side={THREE.DoubleSide} />
            <Outlines {...LINE} />
          </mesh>
        ) : (
          <mesh position={[0, 0.085, 0]} scale={[1, 0.6, 0.85]}>
            <sphereGeometry args={[0.052, 14, 10]} />
            <Toon color={pants} />
          </mesh>
        )}
        {diamondOutfit && look.outfit ? <DiamondWearable id={look.outfit}/> : <mesh position={[0, 0.135, 0]} scale={[1, 1.05, 0.85]}>
          <sphereGeometry args={[0.058, 18, 14]} />
          <Toon color={shirt} map={map} />
          <Outlines {...LINE} />
        </mesh>}
        {jacket && (
          <group position={[0, 0.17, 0.051]}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.014, 0, 0]} rotation={[0.15, 0, side * 0.5]}>
                <coneGeometry args={[0.013, 0.03, 3]} />
                <Toon color={palette["playing-card"] ?? shirt} />
              </mesh>
            ))}
            {[0, 1, 2].map((i) => (
              <mesh key={i} position={[0, -0.015 - i * 0.014, 0.007]}>
                <sphereGeometry args={[0.0035, 8, 6]} />
                <meshStandardMaterial
                  color={palette["gold"] ?? shirt}
                  metalness={0.7}
                  roughness={0.25}
                />
              </mesh>
            ))}
          </group>
        )}
        {coat && (
          <mesh position={[0, 0.1, -0.035]} rotation={[0.12, 0, 0]}>
            <coneGeometry args={[0.078, 0.12, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9]} />
            <meshToonMaterial
              color={shirt}
              map={map}
              gradientMap={toonRamp()}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {look.outfit === "ao_no_hong" && (
          <>
            <mesh position={[0, 0.103, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.058, 0.009, 6, 24]} />
              <Toon color="#fff0f6" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh
                key={s}
                position={[s * 0.016, 0.178, 0.048]}
                rotation={[0, 0, (s * Math.PI) / 2]}
              >
                <coneGeometry args={[0.014, 0.026, 3]} />
                <Toon color="#e0306a" />
              </mesh>
            ))}
          </>
        )}
        {look.outfit === "ao_soc_thuy_thu" && (
          <mesh position={[0, 0.172, 0.04]} rotation={[0.3, 0, Math.PI]}>
            <coneGeometry args={[0.03, 0.03, 3]} />
            <Toon color="#d9304a" />
          </mesh>
        )}
        {(look.outfit === "ao_khoac_caro" || look.outfit === "ao_da_dinh") &&
          [-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.032, 0.135, 0.02]} scale={[0.55, 1.08, 0.9]}>
              <sphereGeometry args={[0.06, 12, 10, s > 0 ? 0 : Math.PI, Math.PI]} />
              <Toon
                color={look.outfit === "ao_khoac_caro" ? "#d9534f" : "#1a1a1e"}
                map={look.outfit === "ao_khoac_caro" ? map : null}
              />
            </mesh>
          ))}
        {look.outfit === "ao_tui_hop" &&
          [-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.026, 0.12, 0.05]}>
              <boxGeometry args={[0.022, 0.02, 0.008]} />
              <Toon color="#55743f" />
              <Outlines {...LINE} />
            </mesh>
          ))}
        {look.outfit === "ao_choang_sao" && (
          <mesh position={[0, 0.12, -0.04]} rotation={[0.15, 0, 0]}>
            <coneGeometry args={[0.085, 0.13, 20, 1, true, Math.PI * 0.6, Math.PI * 0.8]} />
            <meshToonMaterial map={map} gradientMap={toonRamp()} side={THREE.DoubleSide} />
          </mesh>
        )}
        {look.backpack && diamondCollection(look.backpack) && <DiamondWearable id={look.backpack}/>}
        {look.backpack && !diamondCollection(look.backpack) && (
          <mesh position={[0, 0.14, -0.06]}>
            <boxGeometry args={[0.07, 0.07, 0.035]} />
            <Toon color={accessory("backpack")} />
            <Outlines {...LINE} />
          </mesh>
        )}
        {look.backpack === "balo_gau" &&
          [-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.028, 0.18, -0.065]}>
              <sphereGeometry args={[0.012, 8, 8]} />
              <Toon color="#c8955a" />
            </mesh>
          ))}
        {look.wings && (diamondCollection(look.wings) ? <DiamondWearable id={look.wings}/> : <Wings id={look.wings} color={accessory("wings")} />)}
        {(
          [
            [-0.065, armL],
            [0.065, armR],
          ] as const
        ).map(([x, r]) => (
          <group key={x} ref={r} position={[x, 0.165, 0]}>
            {zodiacId(zodiacAppearance.gloves) && <ZodiacPiece itemKey={zodiacAppearance.gloves} part="gloves" side={x}/> }
            {diamondOutfit && look.outfit ? <DiamondWearable id={look.outfit} sleeve/> : <mesh position={[0, -0.03, 0]}>
              <capsuleGeometry args={[0.016, 0.03, 4, 8]} />
              <Toon color={shirt} map={map} />
            </mesh>}
            <mesh position={[0, -0.06, 0]}>
              <sphereGeometry args={[0.017, 10, 10]} />
              <Toon color={SKIN} />
            </mesh>
            <group name={x > 0 ? "right-hand-socket" : "left-hand-socket"} position={[0, -0.06, 0]}>
              {x > 0 ? rightHand : leftHand}
            </group>
          </group>
        ))}
        {/* head */}
        <group ref={face} position={[0, 0.255, 0]}>
          {bossOutfit && <SkyRegalia part="head"/>}
          {zodiacId(zodiacAppearance.helmet) && <ZodiacPiece itemKey={zodiacAppearance.helmet} part="helmet"/>}
          <mesh scale={[1.05, 0.95, 1]}>
            <sphereGeometry args={[0.09, 28, 22]} />
            <Toon color={SKIN} />
            <Outlines {...LINE} />
          </mesh>
          {!diamondHair && <mesh position={[0, 0.022, -0.008]} scale={[1.1, 0.95, 1.08]}>
            <sphereGeometry args={[0.09, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <Toon color={HAIR} />
            <Outlines {...LINE} />
          </mesh>}
          {!diamondHair && <mesh position={[0.03, 0.05, 0.07]} rotation={[0.6, 0, -0.5]} scale={[1, 0.5, 0.4]}>
            <sphereGeometry args={[0.035, 10, 8]} />
            <Toon color={HAIR} />
          </mesh>}
          <group ref={eyes} position={[0, -0.005, 0.08]}>
          {[-0.032, 0.032].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh scale={[0.75, 1, 0.4]}>
                <sphereGeometry args={[0.02, 14, 12]} />
                <meshBasicMaterial color="#2b1d3a" />
              </mesh>
              <mesh position={[0, -0.006, 0.004]} scale={[0.6, 0.5, 0.3]}>
                <sphereGeometry args={[0.018, 10, 8]} />
                <meshBasicMaterial color={diamondFace?.eye ?? "#6b4fd6"} />
              </mesh>
              <mesh position={[0.005, 0.007, 0.009]}>
                <sphereGeometry args={[0.0055, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              <mesh position={[-0.004, -0.007, 0.009]}>
                <sphereGeometry args={[0.0028, 6, 6]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          </group>
          {[-0.055, 0.055].map((x) => (
            <mesh
              key={x}
              position={[x, -0.03, 0.068]}
              rotation={[0, x > 0 ? 0.6 : -0.6, 0]}
              scale={[1, 0.55, 0.3]}
            >
              <sphereGeometry args={[0.016, 10, 8]} />
              <meshBasicMaterial color="#ff9fb0" transparent opacity={0.7} />
            </mesh>
          ))}
          <mesh position={[0, -0.038, 0.085]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.009, 0.0025, 6, 12, Math.PI]} />
            <meshBasicMaterial color="#8a3a3a" />
          </mesh>
        </group>
        {!bossOutfit && !zodiacId(zodiacAppearance.helmet) && look.hat && (diamondCollection(look.hat) ? <DiamondWearable id={look.hat}/> : <Hat id={look.hat} color={accessory("hat")} />)}
        {look.glasses && (diamondFace ? <DiamondWearable id={look.glasses}/> : <Glasses id={look.glasses} color={accessory("glasses")} />)}
        {diamondHair && look.jewelry && <DiamondWearable id={look.jewelry}/>}
        {(look.jewelry === "day_chuyen_vang" || avatarById.has(look.jewelry ?? "")) && (
          <mesh position={[0, 0.178, 0.03]} rotation={[Math.PI / 2.4, 0, 0]}>
            <torusGeometry args={[0.035, 0.005, 6, 20]} />
            <meshStandardMaterial color="#f2c230" metalness={1} roughness={0.2} />
          </mesh>
        )}
        {look.jewelry === "dong_ho" && (
          <mesh position={[0.065, 0.11, 0]}>
            <torusGeometry args={[0.015, 0.005, 6, 12]} />
            <meshStandardMaterial color="#e0e0e0" metalness={1} roughness={0.15} />
          </mesh>
        )}
        {look.jewelry === "kinh_ram" && !look.glasses && (
          <mesh position={[0, 0.255, 0.085]}>
            <boxGeometry args={[0.1, 0.022, 0.008]} />
            <meshBasicMaterial color="#111" />
          </mesh>
        )}
        {look.jewelry === "vuong_mien" && !look.hat && (
          <mesh position={[0, 0.345, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 0.035, 8, 1, true]} />
            <meshStandardMaterial
              color="#ffd700"
              metalness={1}
              roughness={0.15}
              emissive="#a07800"
              emissiveIntensity={0.4}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>
      {sparkle && (
        <Sparkles
          count={30}
          scale={[0.4, 0.5, 0.4]}
          position={[0, 0.2, 0]}
          size={3}
          speed={0.8}
          color="#ffe27a"
        />
      )}
      {em && (
        <Html position={[0, 0.48, 0]} center distanceFactor={6} style={{ pointerEvents: "none" }}>
          <div
            key={emoteAt}
            style={{
              fontSize: 22,
              filter: "drop-shadow(0 2px 3px rgba(0,0,0,.3))",
              animation: "emote-pop 3s ease-out both",
            }}
          >
            {em}
          </div>
        </Html>
      )}
    </group>
  );
}
