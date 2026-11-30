import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookOpen,
  Fish,
  ShoppingBag,
  X,
  MessageCircle,
  Shirt,
  Volume2,
  VolumeX,
  Copy,
  Download,
  Share2,
  ArrowLeftRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  FISH,
  fishSize,
  type FishCatch,
  type FishingInventory,
  type FishingSession,
  type FishingStage,
  type Spot,
} from "@/lib/fishing";
import { FISH_CATALOG, FISHING_RODS, RARITY_NAMES } from "@/lib/fishing/catalog";
import { artColors, drawFish, fishName, fishRarity } from "@/lib/fishing/art";
import { FishingAudio } from "@/lib/fishing/audio";
import { completeLook } from "@/lib/fashion-procedural";
import type { Look } from "@/lib/fashion";
import { vnd } from "@/lib/game";
import { useEconomySummary } from "@/hooks/use-economy";
import { fishingSale } from "@/lib/tax";
import { FishArt } from "./fish-art";
import { FishingResult } from "./fishing-result";
import { RodArt } from "./rod-art";
import { FISHING_MOVE, SHOWCASE_CHANGED, type WorldFishing } from "@/lib/fishing/world";
import { WardrobePanel } from "./wardrobe";
import type { Run } from "./ui";
import { titleLabel } from "@/lib/achievements";

type Angler = { user_id: string; stage: string; aim: number; updated_at: string };
type Profile = {
  id: string;
  username: string;
  outfit: string | null;
  coins?: number;
  title?: string | null;
} & Partial<Look>;
type Action = "cast" | "hook" | "abort" | "sell" | "keep" | "rod" | "bait" | "hold" | "unhold";
type Receipt = Partial<FishingSession> & { ok?: boolean; held?: FishCatch; paid?: number };
export function Fishing({
  me,
  profiles,
  bubbles,
  onClose,
  onWorldState,
}: {
  me: string;
  profiles: Profile[];
  bubbles: Record<string, string>;
  onClose: () => void;
  onWorldState?: (state: WorldFishing | null) => void;
}) {
  const qc = useQueryClient(),
    economy = useEconomySummary();
  const [spot, setSpot] = useState<Spot>("lake"),
    [bait, setBait] = useState<"worm" | "shrimp">("worm"),
    [aim, setAim] = useState(1);
  const [stage, setStage] = useState<FishingStage>("idle"),
    [session, setSession] = useState<FishingSession | null>(null);
  const [panel, setPanel] = useState<"book" | "bag" | "gear" | "wardrobe" | "share" | null>(null),
    [busy, setBusy] = useState(false),
    [anglers, setAnglers] = useState<Angler[]>([]),
    [message, setMessage] = useState(""),
    [muted, setMuted] = useState(false);
  const live = useRef(true),
    state = useRef<FishingSession | null>(null),
    lock = useRef(false),
    offset = useRef(0),
    animation = useRef<ReturnType<typeof setTimeout> | null>(null),
    audio = useRef<FishingAudio | null>(null),
    generation = useRef(0),
    castCount = useRef(0);
  const inventory = useQuery({
    queryKey: ["fishingInventory", me],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("fishing_inventory");
      if (error) throw error;
      return data as unknown as FishingInventory;
    },
  });
  const market = useQuery({
    queryKey: ["market"],
    queryFn: async () => {
      const { data, error } = await supabase.from("market_state").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
  const refresh = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["fishingInventory", me] }),
      qc.invalidateQueries({ queryKey: ["profiles"] }),
      qc.invalidateQueries({ queryKey: ["economySummary"] }),
    ]);
  }, [qc, me]);
  const bag = inventory.data?.bag ?? [],
    book = inventory.data?.book ?? [],
    gear = inventory.data?.gear;
  const heldReceipt = inventory.data?.held;
  const held = heldReceipt
    ? {
        ...heldReceipt,
        new_record:
          fishSize(heldReceipt) >=
          Number(book.find((b) => b.fish_id === heldReceipt.fish_id)?.biggest ?? Infinity),
      }
    : null;
  const rod =
    FISHING_RODS.find((r) => r.id === gear?.equipped_rod) ??
    FISHING_RODS.find((r) => r.level === gear?.rod_level) ??
    FISHING_RODS[0];
  const meP = profiles.find((p) => p.id === me),
    look = completeLook(meP),
    active = ["casting", "waiting", "bite", "reeling"].includes(stage);
  const sale = (c: FishCatch) => fishingSale(c.value, c.bait_cost ?? 0, economy.data);
  useEffect(() => {
    audio.current = new FishingAudio();
    live.current = true;
    void supabase.rpc("fishing_action", { _action: "abort" });
    return () => {
      live.current = false;
      generation.current++;
      if (animation.current) clearTimeout(animation.current);
      audio.current?.close();
      void supabase.rpc("fishing_action", {
        _action: "abort",
        ...(state.current ? { _session: state.current.id } : {}),
      });
      void supabase.from("fishing_presence").delete().eq("user_id", me);
    };
  }, [me]);
  useEffect(() => {
    if (!inventory.data) return;
    try {
      const key = `fishing:${me}:heldFishId`;
      if (held) localStorage.setItem(key, held.id);
      else localStorage.removeItem(key);
    } catch {
      /* Storage is optional; account persistence remains authoritative. */
    }
  }, [me, held, inventory.data]);
  useEffect(() => {
    let alive = true;
    const pull = async () => {
      const { data } = await supabase
        .from("fishing_presence")
        .select("user_id,stage,aim,updated_at")
        .eq("spot", spot)
        .gt("updated_at", new Date(Date.now() - 20000).toISOString())
        .limit(12);
      if (alive) setAnglers((data ?? []).filter((a) => a.user_id !== me));
    };
    void pull();
    const channel = supabase
      .channel(`fishing-${spot}-${me}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "fishing_presence", filter: `spot=eq.${spot}` },
        () => void pull(),
      )
      .subscribe();
    const interval = setInterval(() => void pull(), 8000);
    return () => {
      alive = false;
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [spot, me]);
  useEffect(() => {
    let alive = true;
    const publish = async () => {
      await supabase
        .from("fishing_presence")
        .upsert({ user_id: me, spot, stage, aim, updated_at: new Date().toISOString() });
      if (!alive || !live.current)
        await supabase.from("fishing_presence").delete().eq("user_id", me);
    };
    void publish();
    const t = setInterval(() => void publish(), 8000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [me, spot, stage, aim]);
  const command = useCallback(
    async (what: Action, id?: string, choice?: string) => {
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      const request = generation.current;
      try {
        if (what === "cast") {
          castCount.current++;
          setStage("casting");
          setPanel(null);
          void audio.current?.resume().then(() => audio.current?.play("cast"));
        }
        const start = Date.now();
        const { data, error } = await supabase.rpc("fishing_action", {
          _action: what,
          _spot: spot,
          _bait: choice ?? bait,
          ...(id ? { _catch: id } : {}),
          ...(state.current ? { _session: state.current.id } : {}),
        });
        if (error) throw new Error(error.message);
        const receipt = data as unknown as Receipt;
        if (receipt.server_now)
          offset.current = Date.parse(receipt.server_now) - (start + Date.now()) / 2;
        if (!live.current || request !== generation.current) {
          if (what === "cast" && receipt.id)
            void supabase.rpc("fishing_action", { _action: "abort", _session: receipt.id });
          return;
        }
        if (receipt.id && receipt.stage) {
          const s = receipt as FishingSession;
          state.current = s;
          setSession(s);
          if (what === "cast") {
            animation.current = setTimeout(() => {
              if (live.current) setStage(s.stage);
            }, 750);
          } else if (s.stage === "caught" && what === "hook") {
            setStage("reeling");
            audio.current?.play("catch");
            animation.current = setTimeout(() => {
              if (live.current) setStage("caught");
            }, 850);
          } else setStage(s.stage);
          if (s.stage === "missed") {
            toast("Cá chạy mất rồi!");
            audio.current?.play("miss");
          }
        }
        if (["keep", "sell", "abort"].includes(what)) {
          if (animation.current) clearTimeout(animation.current);
          state.current = null;
          setSession(null);
          setStage("idle");
        }
        if (what === "sell") toast.success(`Đã bán cá · +${vnd(Number(receipt.paid ?? 0))}`);
        if (what === "keep") toast.success("Đã cất cá vào Túi");
        if (what === "hold") {
          if (animation.current) clearTimeout(animation.current);
          state.current = null;
          setSession(null);
          setPanel(null);
          setStage("idle");
        }
        if (["hold", "unhold", "sell", "cast"].includes(what)) window.dispatchEvent(new Event(SHOWCASE_CHANGED));
        if (what !== "abort") await refresh();
      } catch (e) {
        if (live.current) {
          toast.error((e as Error).message);
          if (what === "cast") setStage("idle");
        }
      } finally {
        lock.current = false;
        if (live.current) setBusy(false);
      }
    },
    [spot, bait, refresh],
  );
  useEffect(() => {
    onWorldState?.({ stage, session, rod: rod.id, clockOffset: offset.current, blocked: stage === "caught" || !!panel, castId: castCount.current });
  }, [onWorldState, stage, session, rod.id, panel]);
  useEffect(() => () => onWorldState?.(null), [onWorldState]);
  useEffect(() => {
    const reel = () => {
      if (!lock.current) { toast("Đã thu cần để chạy tiếp"); void command("abort"); return; }
      generation.current++; state.current = null; setSession(null); setStage("idle"); lock.current = false; setBusy(false);
    };
    window.addEventListener(FISHING_MOVE, reel);
    return () => window.removeEventListener(FISHING_MOVE, reel);
  }, [command]);
  useEffect(() => {
    if (stage !== "waiting" || !session?.bite_at) return;
    const bite = Date.parse(session.bite_at);
    const t = setTimeout(
      () => {
        if (!live.current) return;
        setStage("bite");
        audio.current?.play("bite");
        navigator.vibrate?.(80);
      },
      Math.max(0, bite - Date.now() - offset.current),
    );
    return () => clearTimeout(t);
  }, [stage, session?.bite_at]);
  useEffect(() => {
    if (stage !== "bite" || !session) return;
    const t = setTimeout(
      () => {
        if (!lock.current) void command("hook");
      },
      Math.max(
        0,
        Date.parse(session.bite_at) +
          (session.hook_window_ms ?? 2400) -
          Date.now() -
          offset.current +
          100,
      ),
    );
    return () => clearTimeout(t);
  }, [stage, session, command]);
  const run: Run = async (fn, ok) => {
    try {
      const r = await fn();
      if (r.error) throw r.error;
      await Promise.all([refresh(), qc.invalidateQueries({ queryKey: ["owned"] })]);
      if (ok) toast.success(ok);
      return r.data ?? true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không thể lưu trang phục");
      return null;
    }
  };
  const shareText = held
    ? `${meP?.username ?? "Tôi"} vừa câu ${fishName(held.fish_id)} · ${fishSize(held).toFixed(1)} cm${book.find((b) => b.fish_id === held.fish_id)?.biggest === fishSize(held) ? " · KỶ LỤC" : ""}!`
    : "";
  async function send(text: string) {
    const { error } = await supabase.rpc("send_chat", { _body: text.slice(0, 200) });
    if (error) toast.error(error.message);
    else {
      setMessage("");
      toast.success("Đã gửi vào chat");
    }
  }
  function saveCard() {
    if (!held) return;
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 640;
    const g = canvas.getContext("2d");
    if (!g) return;
    const c = artColors();
    g.fillStyle = c["sky"] ?? "";
    g.fillRect(0, 0, 800, 640);
    g.fillStyle = c["fishing-deep"] ?? "";
    g.textAlign = "center";
    g.font = "bold 32px sans-serif";
    g.fillText("BỘ SƯU TẬP CÂU CÁ", 400, 60);
    g.save();
    g.translate(400, 270);
    g.scale(4, 4);
    drawFish(g, held.fish_id, c);
    g.restore();
    g.font = "bold 38px sans-serif";
    g.fillText(fishName(held.fish_id), 400, 450);
    g.font = "26px sans-serif";
    g.fillText(
      `${fishSize(held).toFixed(1)} cm · ${RARITY_NAMES[fishRarity(held.fish_id)]}`,
      400,
      501,
    );
    g.fillText(meP?.username ?? "Người câu cá", 400, 558);
    const a = document.createElement("a");
    a.download = `ca-${held.fish_id}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }
  const caught = session?.catch,
    labels: Record<FishingStage, string> = {
      idle: "Thả Cần",
      casting: "Đang Quăng…",
      waiting: "Đang Chờ…",
      bite: "GIẬT NGAY!",
      reeling: "Đang Kéo…",
      caught: "Cất Cá",
      missed: "Thả Cần",
    };
  const allFish = [...FISH_CATALOG, ...FISH.map((f) => ({ id: f.id, name: f.name }))];
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Câu cá"
      data-fishing-stage={stage}
      className="fishing-screen fishing-world pointer-events-none fixed inset-0 z-30 flex h-dvh w-full flex-col overflow-hidden"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <header className="fishing-hud pointer-events-auto absolute inset-x-0 top-0 space-y-2 p-3">
          <div className="flex items-center justify-between gap-1">
            <h1 className="font-display text-xl font-extrabold text-primary">Câu Cá</h1>
            <nav className="flex gap-1" aria-label="Hồ câu">
              {(
                [
                  { key: "bag", label: "Túi Cá", Icon: Fish },
                  { key: "gear", label: "Shop Cần Câu", Icon: ShoppingBag },
                  { key: "book", label: "Bách Khoa Toàn Thư", Icon: BookOpen },
                  { key: "wardrobe", label: "Tủ Đồ Thời Trang", Icon: Shirt },
                ] as const
              ).map(({ key, label, Icon }) => (
                <Button
                  key={key}
                  variant="secondary"
                  size="icon"
                  title={label}
                  aria-label={label}
                  disabled={active || busy}
                  onClick={() => setPanel(key)}
                >
                  <Icon />
                </Button>
              ))}
              <Button
                size="icon"
                title="Thoát câu cá"
                aria-label="Thoát câu cá"
                className="bg-teal text-teal-foreground"
                onClick={onClose}
              >
                <X />
              </Button>
            </nav>
          </div>
          <div className="fishing-wallet flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs font-bold">
            <span>{vnd(Number(meP?.coins ?? 0))}</span>
            <span>{rod.name}</span>
            <span className="ml-auto">Túi {bag.length}/100</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              <Button
                size="sm"
                variant={spot === "lake" ? "default" : "secondary"}
                disabled={active || busy}
                onClick={() => setSpot("lake")}
              >
                Hồ Sen
              </Button>
              <Button
                size="sm"
                variant={spot === "river" ? "default" : "secondary"}
                disabled={active || busy}
                onClick={() => setSpot("river")}
              >
                Bến Sông
              </Button>
            </div>
            <Button
              variant="secondary"
              size="icon"
              title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
              aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (audio.current) audio.current.muted = next;
                void audio.current?.resume();
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </Button>
          </div>
        </header>
        {bubbles[me] && (
          <p className="absolute left-3 top-[57%] max-w-48 break-words rounded-lg border bg-card/95 p-2 text-xs">
            {bubbles[me]}
          </p>
        )}
        {held && (
          <div className="fishing-held-actions pointer-events-auto absolute flex justify-center gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => void command("unhold")}>
              <ArrowLeftRight />
              Cất cá / Đổi cần
            </Button>
            <Button disabled={busy} onClick={() => setPanel("share")}>
              <Share2 />
              Khoe
            </Button>
          </div>
        )}
        {stage === "caught" && caught && !panel && (
          <FishingResult
            fish={caught}
            record={Math.max(
              fishSize(caught),
              Number(book.find((b) => b.fish_id === caught.fish_id)?.biggest ?? 0),
            )}
            price={sale(caught).net}
            busy={busy}
            onKeep={() => void command("keep", caught.id)}
            onSell={() => void command("sell", caught.id)}
            onShow={() => void command("hold", caught.id)}
          />
        )}
        {panel && (
          <aside
            role="dialog"
            aria-label={
              panel === "bag"
                ? "Túi Cá"
                : panel === "gear"
                  ? "Shop Cần Câu"
                  : panel === "book"
                    ? "Bách Khoa Toàn Thư"
                    : panel === "share"
                      ? "Thẻ Khoe"
                      : "Tủ Đồ Thời Trang"
            }
            className="pointer-events-auto absolute inset-3 z-30 flex flex-col overflow-hidden rounded-lg border bg-card shadow-card sm:left-auto sm:w-[420px]"
          >
            <div className="flex items-center justify-between border-b p-3">
              <h2 className="font-display text-lg font-bold">
                {panel === "bag"
                  ? `Túi Cá · ${bag.length}`
                  : panel === "gear"
                    ? "Shop Cần Câu"
                    : panel === "book"
                      ? `Bách Khoa · ${book.length}/${allFish.length}`
                      : panel === "share"
                        ? "Thẻ Khoe"
                        : "Tủ Đồ Thời Trang"}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Đóng cửa sổ hồ câu"
                onClick={() => setPanel(null)}
              >
                <X />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
              {panel === "book" && (
                <div className="grid grid-cols-2 gap-2">
                  {allFish.map((f) => {
                    const b = book.find((b) => b.fish_id === f.id);
                    return (
                      <div key={f.id} className="rounded-lg border bg-background p-2 text-center">
                        <div className="h-24">
                          <FishArt id={f.id} hidden={!b} />
                        </div>
                        <b className="text-xs">{b ? f.name : "Chưa khám phá"}</b>
                        <p className="text-[11px] text-muted-foreground">
                          {b
                            ? `${b.count} lần · ${Number(b.biggest).toFixed(1)} cm`
                            : RARITY_NAMES[fishRarity(f.id)]}
                        </p>
                        {b?.catch_id && (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="mt-2 h-auto min-h-8 w-full whitespace-normal text-xs"
                            disabled={busy}
                            onClick={() => void command("hold", b.catch_id)}
                          >
                            Cầm cá đi khoe
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {panel === "bag" && (
                <div className="space-y-3">
                  {!bag.length && (
                    <p className="py-12 text-center text-muted-foreground">Túi cá đang trống.</p>
                  )}
                  {bag.map((c) => (
                    <article key={c.id} className="rounded-lg border p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-20 w-28 shrink-0">
                          <FishArt id={c.fish_id} />
                        </div>
                        <div>
                          <h3 className="font-bold">{fishName(c.fish_id)}</h3>
                          <p className="text-xs text-muted-foreground">
                            {fishSize(c).toFixed(1)} cm · {RARITY_NAMES[fishRarity(c.fish_id)]}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void command("hold", c.id)}
                        >
                          Cầm cá đi khoe
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => void command("sell", c.id)}
                        >
                          Bán {vnd(sale(c).net)}
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {panel === "gear" && (
                <div className="space-y-3">
                  {FISHING_RODS.map((r) => (
                    <article key={r.id} className="flex items-center gap-3 rounded-lg border p-3">
                      <div className="h-24 w-20 shrink-0">
                        <RodArt id={r.id} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">{r.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          Bóng lớn +{r.largeBonus}% · Giật +{r.rodBonusMs}ms
                        </p>
                        <Button
                          size="sm"
                          className="mt-2"
                          disabled={busy || rod.id === r.id}
                          onClick={() => void command("rod", undefined, r.id)}
                        >
                          {rod.id === r.id
                            ? "Đang dùng"
                            : gear?.owned_rods?.includes(r.id)
                              ? "Trang bị"
                              : `Mua ${vnd(r.price)}`}
                        </Button>
                      </div>
                    </article>
                  ))}
                  <h3 className="pt-3 font-bold">Mồi câu</h3>
                  {(["worm", "shrimp"] as const).map((b) => (
                    <div key={b} className="flex items-center justify-between">
                      <span className="text-sm">
                        {b === "worm" ? "Giun" : "Tôm"} ·{" "}
                        {b === "worm" ? gear?.worms : gear?.shrimp}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void command("bait", undefined, b)}
                      >
                        10 mồi · {vnd(b === "worm" ? 10000 : 30000)}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {panel === "wardrobe" && (
                <WardrobePanel
                  me={look}
                  shopIndex={Number(market.data?.shop_index ?? 1)}
                  run={run}
                />
              )}
              {panel === "share" && held && (
                <div className="text-center">
                  <div className="h-44">
                    <FishArt id={held.fish_id} />
                  </div>
                  <h3 className="text-2xl font-bold">{fishName(held.fish_id)}</h3>
                  <p className="mt-2">
                    {fishSize(held).toFixed(1)} cm · {RARITY_NAMES[fishRarity(held.fish_id)]}
                  </p>
                  <p className="mt-2 text-sm font-bold text-primary">{meP?.username}</p>
                  <div className="mt-5 flex justify-center gap-2">
                    <Button
                      title="Sao chép"
                      aria-label="Sao chép thẻ khoe"
                      variant="secondary"
                      size="icon"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(shareText)
                          .then(() => toast.success("Đã sao chép"))
                          .catch(() => toast.error("Không thể sao chép trên trình duyệt này"))
                      }
                    >
                      <Copy />
                    </Button>
                    <Button
                      title="Lưu thẻ"
                      aria-label="Lưu thẻ khoe"
                      variant="secondary"
                      size="icon"
                      onClick={saveCard}
                    >
                      <Download />
                    </Button>
                    <Button onClick={() => void send(shareText)}>
                      <MessageCircle />
                      Gửi chat
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
      <footer className="fishing-controls absolute inset-x-0 bottom-0 z-10 space-y-2 p-3">
        <div className="fishing-control-row flex items-end justify-between gap-3">
          <select
            aria-label="Mồi câu"
            value={bait}
            disabled={active || busy}
            onChange={(e) => setBait(e.target.value === "shrimp" ? "shrimp" : "worm")}
            className="h-10 max-w-40 rounded-lg border bg-background px-2 text-xs font-bold"
          >
            <option value="worm">Giun · {gear?.worms ?? 0}</option>
            <option value="shrimp">Tôm · {gear?.shrimp ?? 0}</option>
          </select>
          <div className="flex items-center gap-2">
            {active && (
              <Button variant="secondary" disabled={busy} onClick={() => void command("abort")}>
                Thu cần
              </Button>
            )}
            <Button
              className={`fishing-main-action size-24 shrink-0 whitespace-normal rounded-full border-4 border-card text-center text-base font-extrabold shadow-card ${stage === "bite" ? "fishing-alert bg-destructive text-destructive-foreground" : "bg-teal text-teal-foreground"}`}
              disabled={
                busy ||
                ["casting", "reeling", "caught"].includes(stage) ||
                inventory.isPending ||
                inventory.isError
              }
              onClick={() => {
                void audio.current?.resume();
                if (stage === "waiting") {
                  toast("Cá chưa cắn câu! Chờ dấu ! nhé.");
                  return;
                }
                void command(stage === "bite" ? "hook" : "cast");
              }}
            >
              {labels[stage]}
            </Button>
          </div>
        </div>
        <form
          className="fishing-chat flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (message.trim()) void send(message.trim());
          }}
        >
          <MessageCircle className="size-4 shrink-0 text-teal" />
          <input
            aria-label="Chat tại hồ câu"
            maxLength={200}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Trò chuyện tại hồ…"
            className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={!message.trim()}>
            Gửi
          </Button>
        </form>
        {inventory.isError && (
          <p className="text-center text-xs text-destructive">
            Không tải được túi cá.{" "}
            <Button size="sm" variant="ghost" onClick={() => void inventory.refetch()}>
              Thử lại
            </Button>
          </p>
        )}
      </footer>
    </section>
  );
}
