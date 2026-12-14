import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import * as THREE from "three";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { vnd } from "@/lib/game";
import type { Run } from "./ui";
import { Chibi } from "./chibi";
import { useGraphics } from "@/hooks/use-graphics";
import { SceneQuality } from "./scene-quality";
import { Nameplate } from "./nameplate";
import { TitleOrnament } from "./title-ornament";
import { EMPTY_LOOK, type Look } from "@/lib/fashion";
import { titleLabel } from "@/lib/achievements";
import { SceneHtml as Html, SceneLabelPortal } from "./scene-label";

type HomeProfile = { id: string; username: string; player_code: number | null; title?: string | null } & Partial<Look>;

type HomeItem = { id: string; user_id: string; item_id: string; x: number; z: number; rot: number; placed: boolean };
type Item = { id: string; kind: string; name: string; icon: string; price: number };
const N = 8; // room is N x N cells
const FLAT = new Set(["tham_hoa", "tranh_tuong"]);
const cell = (v: number) => v - N / 2 + 0.5;

function woodTex() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d")!;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 64;
    for (let x = -64; x < 256; x += 128) {
      const l = 52 + ((r * 7 + x) % 9);
      g.fillStyle = `hsl(28, 48%, ${l}%)`; g.fillRect(x + off, r * 32, 128, 32);
      g.strokeStyle = "rgba(90,50,20,.18)"; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + off, r * 32 + 6 + k * 7); g.bezierCurveTo(x + off + 40, r * 32 + 3 + k * 7, x + off + 80, r * 32 + 10 + k * 7, x + off + 128, r * 32 + 6 + k * 7); g.stroke(); }
      g.fillStyle = "rgba(60,30,10,.45)"; g.fillRect(x + off, r * 32, 2, 32);
    }
    g.fillStyle = "rgba(60,30,10,.4)"; g.fillRect(0, r * 32, 256, 2);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rugTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
  g.fillStyle = "#c94f6d"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#ffe3b0"; g.lineWidth = 6; g.strokeRect(10, 10, 108, 108);
  g.lineWidth = 2; g.strokeRect(22, 22, 84, 84); g.fillStyle = "#ffe3b0"; g.beginPath(); g.arc(64, 64, 18, 0, 7); g.fill(); g.fillStyle = "#7a2f45"; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill();
  for (let i = 4; i < 128; i += 8) { g.fillStyle = "#ffe3b0"; g.fillRect(i, 0, 3, 5); g.fillRect(i, 123, 3, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const M = (c: string, r = 0.6) => <meshStandardMaterial color={c} roughness={r} />;

/** Procedural furniture with several layers of detail. Origin at floor center of its cell. */
function Furniture({ id, rug }: { id: string; rug: THREE.Texture | null }) {
  switch (id) {
    case "sofa": return <group>
      <mesh position={[0, 0.18, 0]} castShadow><boxGeometry args={[0.9, 0.22, 0.5]} />{M("#e58c6a", 0.9)}</mesh>
      <mesh position={[0, 0.42, -0.2]} castShadow><boxGeometry args={[0.9, 0.36, 0.12]} />{M("#d9775a", 0.9)}</mesh>
      {[-0.45, 0.45].map((x) => <mesh key={x} position={[x, 0.3, 0]} castShadow><boxGeometry args={[0.1, 0.3, 0.5]} />{M("#cf6c50", 0.9)}</mesh>)}
      {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.33, 0.02]} castShadow><boxGeometry args={[0.36, 0.08, 0.42]} />{M("#f2a283", 0.95)}</mesh>)}
      {[-0.28, 0.28].map((x, i) => <mesh key={x} position={[x, 0.45, -0.1]} rotation={[0.3, 0, i ? 0.2 : -0.2]} castShadow><boxGeometry args={[0.2, 0.2, 0.07]} />{M(i ? "#ffd27a" : "#8fb7e8", 0.95)}</mesh>)}
      {[[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]].map(([x, z], i) => <mesh key={i} position={[x!, 0.04, z!]}><cylinderGeometry args={[0.025, 0.02, 0.08, 8]} />{M("#5a3418")}</mesh>)}
    </group>;
    case "ban_tra": return <group>
      <mesh position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.32, 0.32, 0.05, 32]} /><meshStandardMaterial color="#a8744a" roughness={0.25} /></mesh>
      <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.04, 0.12, 0.28, 12]} />{M("#7a5233")}</mesh>
      <mesh position={[0.12, 0.38, 0.05]}><cylinderGeometry args={[0.035, 0.03, 0.1, 12]} /><meshStandardMaterial color="#bfe4ff" transparent opacity={0.6} roughness={0.05} /></mesh>
      {["#ff6b8b", "#ffd84a", "#ff9f43"].map((c, i) => <mesh key={c} position={[0.12 + (i - 1) * 0.03, 0.46, 0.05]}><sphereGeometry args={[0.025, 8, 8]} />{M(c)}</mesh>)}
      <mesh position={[-0.12, 0.34, -0.04]} rotation={[0, 0.4, 0]}><boxGeometry args={[0.16, 0.03, 0.11]} />{M("#4a6bb0")}</mesh>
      <mesh position={[-0.05, 0.345, 0.12]}><cylinderGeometry args={[0.035, 0.03, 0.05, 12]} />{M("#ffffff", 0.3)}</mesh>
    </group>;
    case "giuong": return <group>
      <mesh position={[0, 0.15, 0]} castShadow><boxGeometry args={[0.8, 0.16, 0.95]} />{M("#8a5a35")}</mesh>
      <mesh position={[0, 0.5, -0.47]} castShadow><boxGeometry args={[0.84, 0.6, 0.06]} />{M("#7a4c2c")}</mesh>
      <mesh position={[0, 0.27, 0.02]} castShadow><boxGeometry args={[0.76, 0.1, 0.9]} />{M("#ffffff", 0.95)}</mesh>
      <mesh position={[0, 0.33, 0.12]} castShadow><boxGeometry args={[0.78, 0.06, 0.66]} />{M("#8fb7e8", 0.95)}</mesh>
      <mesh position={[0, 0.365, 0.3]}><boxGeometry args={[0.79, 0.015, 0.06]} />{M("#ffffff", 0.95)}</mesh>
      {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.37, -0.32]} castShadow><boxGeometry args={[0.3, 0.09, 0.18]} />{M("#fff6e6", 0.95)}</mesh>)}
    </group>;
    case "ke_sach": return <group position={[0, 0, -0.32]}>
      <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[0.8, 1.4, 0.3]} />{M("#7a5233")}</mesh>
      {[0.3, 0.7, 1.1].map((y) => <group key={y}>
        <mesh position={[0, y, 0.03]}><boxGeometry args={[0.72, 0.3, 0.26]} />{M("#4a2f1c")}</mesh>
        {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[-0.28 + i * 0.09, y - 0.03, 0.06]} castShadow><boxGeometry args={[0.06, 0.2 + (i % 3) * 0.03, 0.18]} />{M(["#d9534f", "#4a6bb0", "#ffd27a", "#5fb35f", "#c49bff", "#ff8fb8"][i]!)}</mesh>)}
      </group>)}
      <mesh position={[0.25, 1.48, 0.02]} castShadow><sphereGeometry args={[0.07, 12, 12]} /><meshStandardMaterial color="#9fe0ff" roughness={0.05} metalness={0.3} /></mesh>
    </group>;
    case "den_cay": return <group>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.14, 0.16, 0.04, 20]} />{M("#3a3a3a", 0.4)}</mesh>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.015, 0.015, 1.15, 8]} /><meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, 1.22, 0]} castShadow><coneGeometry args={[0.2, 0.25, 20, 1, true]} /><meshStandardMaterial color="#ffe9b0" emissive="#ffcf70" emissiveIntensity={0.9} side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 1.1, 0]} intensity={2.5} distance={3.5} color="#ffcf80" />
    </group>;
    case "tham_hoa": return <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[0.96, 0.96]} /><meshStandardMaterial map={rug} roughness={1} /></mesh>;
    case "cay_chau": return <group>
      <mesh position={[0, 0.14, 0]} castShadow><cylinderGeometry args={[0.15, 0.11, 0.28, 20]} /><meshStandardMaterial color="#d9774a" roughness={0.35} /></mesh>
      <mesh position={[0, 0.27, 0]}><torusGeometry args={[0.15, 0.02, 8, 24]} /><meshStandardMaterial color="#c4643a" roughness={0.35} /></mesh>
      {[[0, 0.55, 0, 0.18], [0.1, 0.45, 0.06, 0.12], [-0.1, 0.48, -0.04, 0.13], [0.02, 0.68, -0.05, 0.1]].map(([x, y, z, r], i) => <mesh key={i} position={[x!, y!, z!]} castShadow><icosahedronGeometry args={[r!, 1]} />{M(i % 2 ? "#5fb35f" : "#3f8f45", 0.8)}</mesh>)}
    </group>;
    case "tranh_tuong": return <group position={[0, 1.5, -0.47]}>
      <mesh castShadow><boxGeometry args={[0.7, 0.5, 0.04]} /><meshStandardMaterial color="#c9a24a" metalness={0.6} roughness={0.3} /></mesh>
      <mesh position={[0, 0, 0.022]}><planeGeometry args={[0.6, 0.4]} /><meshStandardMaterial color="#8fd3ff" /></mesh>
      <mesh position={[0, -0.08, 0.024]}><planeGeometry args={[0.6, 0.18]} /><meshStandardMaterial color="#5fb35f" /></mesh>
      <mesh position={[0.15, 0.08, 0.025]}><circleGeometry args={[0.05, 16]} /><meshBasicMaterial color="#ffd84a" /></mesh>
    </group>;
    case "tu_lanh": return <group position={[0, 0, -0.2]}>
      <mesh position={[0, 0.65, 0]} castShadow><boxGeometry args={[0.55, 1.3, 0.5]} /><meshStandardMaterial color="#e8eef2" roughness={0.2} metalness={0.2} /></mesh>
      <mesh position={[0, 0.85, 0.252]}><planeGeometry args={[0.53, 0.005]} />{M("#9aa")}</mesh>
      {[1.05, 0.55].map((y) => <mesh key={y} position={[0.2, y, 0.27]}><boxGeometry args={[0.03, 0.2, 0.03]} /><meshStandardMaterial color="#b0b8c0" metalness={0.8} roughness={0.2} /></mesh>)}
      <mesh position={[-0.12, 1.1, 0.254]}><circleGeometry args={[0.04, 12]} />{M("#ff6b8b")}</mesh>
    </group>;
    case "ghe_luoi": return <group>
      <mesh position={[0, 0.2, 0]} scale={[1, 0.7, 1]} castShadow><sphereGeometry args={[0.32, 24, 16]} />{M("#9b6bd6", 0.95)}</mesh>
      <mesh position={[0, 0.33, -0.12]} rotation={[0.4, 0, 0]} scale={[1, 0.6, 0.6]} castShadow><sphereGeometry args={[0.24, 20, 12]} />{M("#8a5ac4", 0.95)}</mesh>
    </group>;
    default: return <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.4, 0.4, 0.4]} />{M("#ccc")}</mesh>;
  }
}

/** Drops in with a small bounce whenever its position changes, then rests on the floor. */
function Placed({ it, selected, rug, onPick }: { it: HomeItem; selected: boolean; rug: THREE.Texture | null; onPick?: () => void }) {
  const g = useRef<THREE.Group>(null);
  const t0 = useRef(performance.now());
  useEffect(() => { t0.current = performance.now(); }, [it.x, it.z, it.rot]);
  useFrame(() => {
    if (!g.current) return;
    const t = (performance.now() - t0.current) / 1000;
    const y = t < 0.5 ? Math.max(0, 0.6 * (1 - t / 0.35)) + (t > 0.35 ? Math.sin((t - 0.35) / 0.15 * Math.PI) * 0.04 : 0) : 0;
    g.current.position.y = y + (selected ? 0.06 + Math.sin(performance.now() / 200) * 0.02 : 0);
  });
  return <group position={[cell(it.x), 0, FLAT.has(it.item_id) && it.item_id === "tranh_tuong" ? cell(0) : cell(it.z)]} rotation={[0, (-it.rot * Math.PI) / 180, 0]}
    onClick={(e) => { if (!onPick) return; e.stopPropagation(); onPick(); }}>
    <group ref={g}><Furniture id={it.item_id} rug={rug} /></group>
    {selected && <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.42, 0.48, 4, 1, Math.PI / 4]} /><meshBasicMaterial color="#ffcf40" /></mesh>}
  </group>;
}

function Room({ items, editing, selected, onCell, onPick, people, me }: { items: HomeItem[]; editing: HomeItem | null; selected: string | null; onCell: (x: number, z: number) => void; onPick: (id: string) => void; people: HomeProfile[]; me: string }) {
  const { settings, quality } = useGraphics();
  const wood = useMemo(() => woodTex(), []);
  const rug = useMemo(() => rugTex(), []);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const occupied = (x: number, z: number) => !!editing && items.some((i) => i.placed && i.id !== editing.id && i.x === x && i.z === z && FLAT.has(i.item_id) === FLAT.has(editing.item_id));
  const H = N / 2;
  return <>
    <ambientLight intensity={0.55} />
    <directionalLight key={quality} position={[-3, 7, 6]} intensity={1.8} castShadow={settings.shadows} shadow-normalBias={0.02} shadow-radius={2} shadow-mapSize={[settings.shadowSize, settings.shadowSize]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} color="#fff1d6" />
    <Environment resolution={settings.environment}><Lightformer intensity={1.2} position={[0, 5, 5]} scale={[10, 10, 1]} /><Lightformer intensity={0.8} color="#ffd9a0" position={[-5, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} /></Environment>
    {/* floor */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onPointerMove={(e) => { const x = Math.floor(e.point.x + H), z = Math.floor(e.point.z + H); if (x >= 0 && z >= 0 && x < N && z < N) setHover([x, z]); }} onPointerLeave={() => setHover(null)}
      onClick={(e) => { const x = Math.floor(e.point.x + H), z = Math.floor(e.point.z + H); if (x >= 0 && z >= 0 && x < N && z < N) onCell(x, z); }}>
      <planeGeometry args={[N, N]} /><meshStandardMaterial map={wood} roughness={0.35} metalness={0.05} />
    </mesh>
    {/* walls with baseboard, crown molding and a sunny window */}
    <mesh position={[0, 1.5, -H]} receiveShadow><boxGeometry args={[N, 3, 0.1]} />{M("#fbe9d0", 0.9)}</mesh>
    <mesh position={[-H, 1.5, 0]} receiveShadow><boxGeometry args={[0.1, 3, N]} />{M("#f6dfc2", 0.9)}</mesh>
    <mesh position={[0, 0.08, -H + 0.07]}><boxGeometry args={[N, 0.16, 0.05]} />{M("#ffffff", 0.4)}</mesh>
    <mesh position={[-H + 0.07, 0.08, 0]}><boxGeometry args={[0.05, 0.16, N]} />{M("#ffffff", 0.4)}</mesh>
    <mesh position={[0, 2.95, -H + 0.08]}><boxGeometry args={[N, 0.1, 0.08]} />{M("#ffffff", 0.4)}</mesh>
    <mesh position={[-H + 0.08, 2.95, 0]}><boxGeometry args={[0.08, 0.1, N]} />{M("#ffffff", 0.4)}</mesh>
    <group position={[-H + 0.06, 1.6, 0.8]} rotation={[0, Math.PI / 2, 0]}>
      <mesh><planeGeometry args={[1.6, 1.1]} /><meshBasicMaterial color="#9fdcff" /></mesh>
      <mesh position={[0.3, 0.2, 0.001]}><circleGeometry args={[0.12, 20]} /><meshBasicMaterial color="#fff3a0" /></mesh>
      <mesh position={[-0.3, -0.35, 0.002]}><planeGeometry args={[1.0, 0.4]} /><meshBasicMaterial color="#7fd17f" /></mesh>
      {[[0, 0.58, 1.7, 0.06], [0, -0.58, 1.7, 0.06], [0.82, 0, 0.06, 1.2], [-0.82, 0, 0.06, 1.2], [0, 0, 0.04, 1.1]].map(([x, y, w, h], i) => <mesh key={i} position={[x!, y!, 0.02]}><boxGeometry args={[w!, h!, 0.04]} />{M("#ffffff", 0.4)}</mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.98, -0.05, 0.06]}><boxGeometry args={[0.28, 1.4, 0.04]} />{M("#ff9fb0", 0.95)}</mesh>)}
    </group>
    <spotLight position={[-H + 0.3, 2.4, 0.8]} angle={0.6} penumbra={0.8} intensity={6} distance={7} color="#fff3c4" target-position={[0, 0, 1]} />
    {items.filter((i) => i.placed).map((i) => <Placed key={i.id} it={i} selected={selected === i.id} rug={rug} onPick={() => onPick(i.id)} />)}
    {editing && hover && <mesh position={[cell(hover[0]), 0.015, cell(hover[1])]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.96, 0.96]} /><meshBasicMaterial color={occupied(hover[0], hover[1]) ? "#ff5a5a" : "#4dd17a"} transparent opacity={0.45} />
    </mesh>}
    <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={N} blur={2.2} far={1.5} />
    {people.map((person, i) => <group key={person.id} position={[1.3 - i * 2, 0.02, 1.8]} rotation={[0, Math.PI / 4, 0]}>
      <group scale={2.4}><Chibi look={{ ...EMPTY_LOOK, ...person }} /></group>
      <TitleOrnament title={titleLabel(person.title)} height={1.85} scale={1.8} />
      <Html position={[0, 1.3, 0]} center style={{ pointerEvents: "none" }}><Nameplate name={person.username} title={titleLabel(person.title)} mine={person.id === me} /></Html>
    </group>)}
  </>;
}

export function HomePanel({ me, owner, profiles, run, onVisit }: { me: string; owner: string; profiles: HomeProfile[]; run: Run; onVisit: (id: string) => void }) {
  const { settings } = useGraphics();
  const qc = useQueryClient();
  const labelPortal = useRef<HTMLDivElement>(null);
  const mine = owner === me;
  const home = useQuery({ queryKey: ["home", owner], queryFn: async () => (await supabase.from("home_items").select("*").eq("user_id", owner).order("created_at")).data as HomeItem[] ?? [] });
  const shop = useQuery({ queryKey: ["shopItems"], staleTime: Infinity, queryFn: async () => (await supabase.from("shop_items").select("*").order("sort")).data as Item[] ?? [] });
  const [items, setItems] = useState<HomeItem[]>([]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => { setItems(home.data ?? []); }, [home.data]);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"room" | "shop" | "friends">("room");
  const [code, setCode] = useState("");
  const editing = mine ? items.find((i) => i.id === sel) ?? null : null;
  const name = (id: string) => shop.data?.find((s) => s.id === id);
  async function save(it: HomeItem, patch: Partial<HomeItem>) {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true);
    const next = { ...it, ...patch };
    setItems((xs) => xs.map((x) => (x.id === it.id ? next : x)));
    try {
      const { error } = await supabase.rpc("home_place", { _id: it.id, _x: next.x, _z: next.z, _rot: next.rot, _placed: next.placed });
      if (error) throw error;
      qc.setQueryData(["home", owner], (old: HomeItem[] | undefined) => old?.map(x => x.id === it.id ? next : x));
    } catch (e) { toast.error((e as Error).message ?? "Chưa lưu được nội thất"); setItems(home.data ?? []); }
    finally { savingRef.current = false; setSaving(false); }
  }
  const stored = items.filter((i) => !i.placed);
  const ownerName = profiles.find((p) => p.id === owner)?.username ?? "?";
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold">🏠 Nhà của {mine ? "bạn" : ownerName} {saving && <span className="text-xs font-normal text-muted-foreground">· Đang lưu…</span>}</p>
        {!mine && <button type="button" onClick={() => onVisit(me)} className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">Về nhà mình</button>}
      </div>
      <div data-nameplate-viewport className="relative h-72 overflow-hidden rounded-2xl border-2 bg-linear-to-b from-style-street/20 to-card">
        <div ref={labelPortal} data-nameplate-viewport className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
        <Canvas shadows={settings.shadows} dpr={settings.dpr} gl={{ antialias: true }}>
          <SceneQuality bloom />
          <SceneLabelPortal.Provider value={labelPortal}>
          <OrthographicCamera makeDefault position={[9, 9, 9]} zoom={34} near={0.1} far={100} onUpdate={(c) => c.lookAt(0, 0.6, 0)} />
          <Suspense fallback={null}>
            <Room items={items} editing={editing} selected={sel} people={profiles.filter(p => p.id === owner || p.id === me)} me={me} onPick={(id) => mine && setSel(id)}
              onCell={(x, z) => { if (editing) void save(editing, { x, z, placed: true }); }} />
          </Suspense>
          </SceneLabelPortal.Provider>
        </Canvas>
        {editing && <div className="absolute inset-x-2 bottom-2 grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-1.5 rounded-xl bg-card/95 p-1.5 shadow-card">
          <p className="min-w-0 truncate text-xs font-bold">{name(editing.item_id)?.icon} {editing.placed ? "Chạm ô sàn để di chuyển" : "Chạm ô sàn để đặt"}</p>
          <button type="button" disabled={!editing.placed || saving} onClick={() => save(editing, { rot: (editing.rot + 90) % 360 })} className="rounded-lg bg-secondary px-2 py-1.5 text-xs font-bold disabled:opacity-40">⟳ 90°</button>
          <button type="button" disabled={!editing.placed || saving} onClick={() => { void save(editing, { placed: false }); setSel(null); }} className="rounded-lg bg-muted px-2 py-1.5 text-xs font-bold disabled:opacity-40">Cất</button>
          <button type="button" onClick={() => setSel(null)} className="rounded-lg bg-primary px-2 py-1.5 text-xs font-bold text-primary-foreground">Xong</button>
        </div>}
      </div>
      {mine && <div className="grid grid-cols-3 gap-1.5">
        {([["room", "🧺 Đồ đã cất"], ["shop", "🛋️ Mua nội thất"], ["friends", "💌 Mời / thăm"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-xl border-2 py-1.5 text-xs font-bold ${tab === k ? "border-primary bg-secondary" : "bg-card"}`}>{l}</button>)}
      </div>}
      {mine && tab === "room" && <div className="grid grid-cols-4 gap-1.5">
        {stored.length === 0 && <p className="col-span-4 text-center text-xs text-muted-foreground">Không có đồ cất. Chạm món trong phòng để chọn, xoay hoặc cất.</p>}
        {stored.map((i) => <button key={i.id} type="button" onClick={() => setSel(i.id)} className={`rounded-xl border-2 bg-card p-1.5 text-center ${sel === i.id ? "border-primary ring-2 ring-primary/40" : ""}`}><span className="block text-2xl">{name(i.item_id)?.icon}</span><span className="block truncate text-[10px]">{name(i.item_id)?.name}</span></button>)}
      </div>}
      {mine && tab === "shop" && <div className="grid grid-cols-2 gap-1.5">
        {(shop.data ?? []).filter((s) => s.kind === "furniture").map((s) => <div key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl border-2 bg-card p-1.5">
          <span className="text-2xl">{s.icon}</span>
          <div className="min-w-0"><p className="truncate text-xs font-bold">{s.name}</p>
            <button type="button" onClick={() => run(() => supabase.rpc("shop_buy", { _item: s.id }), "Đã mua — vào mục Đồ đã cất để đặt")} className="mt-0.5 w-full rounded-lg bg-primary py-1 text-[11px] font-bold text-primary-foreground">{vnd(Math.round(s.price))}</button></div>
        </div>)}
      </div>}
      {mine && tab === "friends" && <div className="space-y-2">
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void run(() => supabase.rpc("home_invite", { _code: Number(code) }), "Đã gửi lời mời"); }}>
          <input aria-label="Mã người chơi" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="Mã người chơi (#ID)" className="h-10 min-w-0 flex-1 rounded-xl border-2 bg-card px-3 text-sm" />
          <button type="submit" disabled={!code} className="rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-40">Mời</button>
        </form>
        <p className="text-xs font-bold">Đi thăm nhà người khác</p>
        <div className="max-h-40 space-y-1 overflow-y-auto">
          {profiles.filter((p) => p.id !== me).slice(0, 40).map((p) => <button key={p.id} type="button" onClick={() => onVisit(p.id)} className="flex w-full justify-between rounded-lg border bg-card px-3 py-1.5 text-left text-sm"><span className="truncate">{p.username}</span><span className="text-xs text-muted-foreground">#{p.player_code}</span></button>)}
        </div>
      </div>}
    </div>
  );
}
