import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { vnd } from "@/lib/game";
import { STYLES, WEAR_KINDS, wear, type Look, type Style, type WearKind } from "@/lib/fashion";
import { Chibi } from "./chibi";
import type { Run } from "./ui";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { avatarCatalog } from "@/lib/avatar/catalog";
import { buyAvatarItem } from "@/lib/avatar.functions";
import { ClothingSprite } from "./avatar-look";
import { useGraphics } from "@/hooks/use-graphics";
import { SceneQuality } from "./scene-quality";
import { DIAMOND_ITEMS, DIAMOND_COLLECTIONS, diamondItemById, collectionLook } from '@/lib/diamond-fashion';
import { useFashionPortraits } from '@/hooks/use-fashion-portraits';
import { Diamond } from 'lucide-react';

type Item = {
  id: string;
  kind: string;
  name: string;
  icon: string;
  price: number;
  style: string | null;
};
const FRAME: Record<Style, string> = {
  cute: "border-style-cute bg-linear-to-b from-style-cute/25 to-card",
  street: "border-style-street bg-linear-to-b from-style-street/25 to-card",
  royal: "border-style-royal bg-linear-to-b from-style-royal/30 to-card",
  edgy: "border-style-edgy bg-linear-to-b from-style-edgy/25 to-card",
};
const BADGE: Record<Style, string> = {
  cute: "bg-style-cute",
  street: "bg-style-street",
  royal: "bg-style-royal",
  edgy: "bg-style-edgy",
};

function Spinner({ angle, children }: { angle: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => {
    if (g.current) g.current.rotation.y += (angle - g.current.rotation.y) * Math.min(1, d * 8);
  });
  return <group ref={g}>{children}</group>;
}

/** Try-on stage: podium, soft light, the character updates instantly and can be turned left/right. */
export function TryOnStage({ look, sparkleKey }: { look: Look; sparkleKey: number }) {
  const { settings } = useGraphics();
  const [angle, setAngle] = useState(0);
  const [sparkle, setSparkle] = useState(false);
  useEffect(() => {
    if (!sparkleKey) return;
    setSparkle(true);
    const t = setTimeout(() => setSparkle(false), 1400);
    return () => clearTimeout(t);
  }, [sparkleKey]);
  return (
    <div className="relative h-56 shrink-0 overflow-hidden rounded-2xl border-2 border-style-royal/60 bg-linear-to-b from-style-cute/30 via-card to-style-street/20">
      <Canvas camera={{ position: [0, 0.36, 1.24], fov: 32 }} dpr={settings.dpr} shadows={settings.shadows} gl={{ antialias: true }}>
        <SceneQuality />
        <ambientLight intensity={0.7} />
        <directionalLight position={[1, 2, 2]} intensity={1.6} castShadow={settings.shadows} shadow-mapSize={[settings.shadowSize,settings.shadowSize]} shadow-camera-left={-1} shadow-camera-right={1} shadow-camera-top={1} shadow-camera-bottom={-1} shadow-normalBias={0.005} />
        <Environment resolution={settings.environment}>
          <Lightformer intensity={1.2} position={[0, 3, 2]} scale={[5, 5, 1]} />
        </Environment>
        <group position={[0, -0.12, 0]}>
          <mesh position={[0, -0.02, 0]}>
            <cylinderGeometry args={[0.28, 0.31, 0.04, 40]} />
            <meshStandardMaterial color="#fff3d6" roughness={0.35} metalness={0.1} />
          </mesh>
          <mesh position={[0, -0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.27, 40]} />
            <meshBasicMaterial color="#f2c14e" />
          </mesh>
          <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={0.8} blur={2} far={0.5} />
          <Suspense fallback={null}>
            <Spinner angle={angle}>
              <Chibi look={look} sparkle={sparkle} />
            </Spinner>
          </Suspense>
        </group>
      </Canvas>
      <Button
        variant="secondary"
        type="button"
        aria-label="Xoay trái"
        onClick={() => setAngle((a) => a - Math.PI / 4)}
        title="Xoay trái"
        className="absolute left-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-lg shadow-card"
      >
        ⟲
      </Button>
      <Button
        variant="secondary"
        type="button"
        aria-label="Xoay phải"
        onClick={() => setAngle((a) => a + Math.PI / 4)}
        title="Xoay phải"
        className="absolute right-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-lg shadow-card"
      >
        ⟳
      </Button>
    </div>
  );
}

export function WardrobePanel({ me, shopIndex, run }: { me: Look; shopIndex: number; run: Run }) {
  const buyAvatar = useServerFn(buyAvatarItem);
  const qc = useQueryClient();
  const portraits = useFashionPortraits();
  const wallet = useQuery({queryKey:['diamondWallet'],queryFn:async()=>{
    const {data:{user}}=await supabase.auth.getUser();
    if(!user)return 0;
    const {data,error}=await supabase.from('profiles').select('gems').eq('id',user.id).single();
    if(error)throw error;
    return data.gems;
  }});
  const items = useQuery({
    queryKey: ["shopItems"],
    staleTime: Infinity,
    queryFn: async () =>
      ((await supabase.from("shop_items").select("*").order("sort")).data as Item[]) ?? [],
  });
  const owned = useQuery({
    queryKey: ["owned"],
    queryFn: async () =>
      (await supabase.from("owned_items").select("item_id")).data?.map((r) => r.item_id) ?? [],
  });
  const [kind, setKind] = useState<WearKind>("outfit");
  const [style, setStyle] = useState<Style | null>(null);
  const [preview, setPreview] = useState<Look>(me);
  const [sel, setSel] = useState<string | null>(null);
  const [sparkle, setSparkle] = useState(0);
  const [saving, setSaving] = useState(false);
  const [collection, setCollection] = useState<"modern" | "avatar" | "diamond">("diamond");
  const [setFilter, setSetFilter] = useState('');
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const savingRef = useRef(false);
  useEffect(() => {
    setPreview(me);
  }, [
    me.outfit,
    me.pants,
    me.shoes,
    me.jewelry,
    me.hat,
    me.glasses,
    me.wings,
    me.backpack,
    me.pet,
  ]); // eslint-disable-line react-hooks/exhaustive-deps
  const price = (i: Item) => Math.round(i.price * shopIndex);
  const catalog =
    collection === "diamond" ? DIAMOND_ITEMS : collection === "avatar"
      ? avatarCatalog.map((i) => ({
          id: i.id,
          kind: i.kind,
          name: i.name,
          icon: "👗",
          price: i.price,
          style: "street",
        }))
      : (items.data ?? []).filter((i) => !i.id.startsWith("avatar_") && !diamondItemById.has(i.id));
  const list = catalog.filter(
    (i) =>
      i.kind === kind &&
      (!style || i.style === style) &&
      (collection !== 'diamond' || !setFilter || diamondItemById.get(i.id)?.collection === setFilter) &&
      i.name.toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi")),
  );
  const selItem = catalog.find((i) => i.id === sel);
  const has = (id: string) => owned.data?.includes(id);
  const worn = (id: string) => me[kind] === id;
  async function act(i: Item) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if(diamondItemById.has(i.id) && !has(i.id)){
        const {error}=await supabase.rpc('buy_gem_fashion',{_item:i.id});
        if(error){toast.error(error.message);return;}
        toast.success(`Đã mua và mặc ${i.name}`);
        setSparkle(Date.now());
        await Promise.all(['profiles','owned','diamondWallet'].map(key=>qc.invalidateQueries({queryKey:[key]})));
        return;
      }
      if (i.id.startsWith("avatar_") && !has(i.id)) {
        const r = await buyAvatar({ data: { id: i.id } });
        if ("error" in r) {
          toast.error(r.error);
          return;
        }
        toast.success(`Đã mua và mặc ${i.name}`);
        setSparkle(Date.now());
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["profiles"] }),
          qc.invalidateQueries({ queryKey: ["owned"] }),
          qc.invalidateQueries({ queryKey: ["shopItems"] }),
        ]);
        return;
      }
      const r = has(i.id)
        ? await run(
            () =>
              supabase.rpc("shop_equip", {
                _kind: i.kind,
                _item: (worn(i.id) ? null : i.id) as string,
              }),
            worn(i.id) ? "Đã cởi" : "Đã mặc ✨",
          )
        : await run(() => supabase.rpc("shop_buy", { _item: i.id }), "Đã mua và mặc ✨");
      if (r !== null) setSparkle(Date.now());
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  return (
    <div className="space-y-3">
      <TryOnStage look={preview} sparkleKey={sparkle} />
      <div className="flex items-center justify-between gap-2 border-b pb-2">
        <h3 className="font-bold">Bộ sưu tập thời trang</h3>
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary"><Diamond className="size-4"/>{wallet.isError ? '—' : wallet.data?.toLocaleString('vi') ?? '…'} Kim Cương</span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button size="sm" variant={collection==='diamond'?'default':'outline'} onClick={()=>{setCollection('diamond');setPage(0);setSel(null);setStyle(null);}}><Diamond className="size-4"/>Bộ mới · {DIAMOND_COLLECTIONS.length} bộ</Button>
        <Button
          size="sm"
          variant={collection === "avatar" ? "default" : "outline"}
          onClick={() => {
            setCollection("avatar");
            setPage(0);
            setSel(null);
          }}
        >
          Avatar · {avatarCatalog.length} món
        </Button>
        <Button
          size="sm"
          variant={collection === "modern" ? "default" : "outline"}
          onClick={() => {
            setCollection("modern");
            setPage(0);
            setSel(null);
          }}
        >
          Chibi
        </Button>
      </div>
      {collection==='diamond' && <div className="flex flex-wrap gap-2">
        <select aria-label="Chọn bộ trang phục" value={setFilter} className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-2 text-sm" onChange={e=>{setSetFilter(e.target.value);setPage(0);setSel(null);if(e.target.value)setPreview(collectionLook(e.target.value));}}>
          <option value="">Tất cả bộ sưu tập</option>
          {DIAMOND_COLLECTIONS.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {setFilter && <Button variant="outline" onClick={()=>setPreview(collectionLook(setFilter))}>Thử cả bộ</Button>}
      </div>}
      <input
        aria-label="Tìm trang phục"
        className="h-10 w-full rounded-lg border bg-background px-3 text-sm"
        placeholder="Tìm trang phục…"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
      />
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {WEAR_KINDS.map((k) => (
          <Button
            variant="ghost"
            key={k.kind}
            type="button"
            onClick={() => {
              setKind(k.kind);
              setSel(null);
              setPreview(me);
              setPage(0);
            }}
            className={`shrink-0 rounded-full border-2 px-3 py-1 text-xs font-bold ${kind === k.kind ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {k.icon} {collection==='diamond' && k.kind==='jewelry' ? 'Tóc' : collection==='diamond' && k.kind==='glasses' ? 'Mặt / kính' : k.name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button
          variant="ghost"
          type="button"
          onClick={() => setStyle(null)}
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${!style ? "bg-foreground text-background" : "bg-muted"}`}
        >
          Tất cả
        </Button>
        {(Object.keys(STYLES) as Style[]).map((s) => (
          <Button
            variant="ghost"
            key={s}
            type="button"
            onClick={() => setStyle(s)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style === s ? `${BADGE[s]} text-foreground` : "bg-muted"}`}
          >
            {STYLES[s].icon} {STYLES[s].name}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {list.length === 0 && (
          <p className="col-span-3 text-center text-xs text-muted-foreground">
            Chưa có món nào ở mục này.
          </p>
        )}
        {list.slice(page * 30, (page + 1) * 30).map((i) => {
          const st = (i.style ?? "street") as Style;
          return (
            <Button
              variant="ghost"
              key={i.id}
              type="button"
              onClick={() => {
                setSel(i.id);
                setPreview(wear(me, kind, i.id));
              }}
              className={`relative h-auto flex-col whitespace-normal rounded-lg border-2 p-2 text-center shadow-tile transition active:scale-95 ${FRAME[st]} ${sel === i.id ? "-translate-y-1 ring-4 ring-primary/50" : ""}`}
            >
              <span
                className={`absolute left-1 top-1 rounded-full px-1.5 text-[9px] font-bold text-foreground ${BADGE[st]}`}
              >
                {STYLES[st].name}
              </span>
              {worn(i.id) && (
                <span className="absolute right-1 top-1 rounded-full bg-primary px-1.5 text-[9px] font-bold text-primary-foreground">
                  Đang mặc
                </span>
              )}
              <span className={`mt-3 flex w-full items-center justify-center text-3xl drop-shadow ${collection==='diamond'?'h-28':'h-16'}`}>
                {diamondItemById.has(i.id) ? (portraits[diamondItemById.get(i.id)?.collection ?? ''] ? <img className="h-full w-full object-contain" src={portraits[diamondItemById.get(i.id)?.collection ?? '']} alt={i.name}/> : <span className="text-xs text-muted-foreground">Đang tạo ảnh…</span>) : <ClothingSprite item={{ id: i.id, kind: i.kind }} />}
              </span>
              <span className="block w-full text-[11px] font-bold leading-snug">{i.name}</span>
              <span className="block text-[10px] text-muted-foreground">
                {has(i.id) ? "Đã có" : diamondItemById.has(i.id) ? `💎 ${i.price}` : vnd(price(i))}
              </span>
            </Button>
          );
        })}
      </div>
      {list.length > 30 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((n) => n - 1)}
          >
            ←
          </Button>
          <span className="text-xs">
            {page + 1}/{Math.ceil(list.length / 30)} · {list.length} món
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={(page + 1) * 30 >= list.length}
            onClick={() => setPage((n) => n + 1)}
          >
            →
          </Button>
        </div>
      )}
      {selItem && (
        <div className="sticky bottom-0 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border-2 bg-card p-2 shadow-card">
          <p className="min-w-0 truncate text-sm font-bold">
            {selItem.icon} {selItem.name}
          </p>
          <Button
            type="button"
            disabled={saving || (!has(selItem.id) && diamondItemById.has(selItem.id) && (wallet.data ?? 0) < selItem.price)}
            onClick={() => act(selItem)}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {saving
              ? "Đang lưu…"
              : has(selItem.id)
                ? worn(selItem.id)
                  ? "Cởi ra"
                  : "Mặc"
                : diamondItemById.has(selItem.id) ? `Mua 💎 ${selItem.price}` : `Mua ${vnd(price(selItem))}`}
          </Button>
        </div>
      )}
    </div>
  );
}
