import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Btn, Card, MoneyInput, type Run } from "@/components/game/ui";
import { AdminPanel, SchoolPanel, TransferCard } from "@/components/game/extra-panels";
import { CompanyPanel, MapPanel, ShopPanel, TreasuryPanel } from "@/components/game/world-panels";
import { CardsPanel } from "@/components/game/cards-panel";
import { BoardsPanel } from "@/components/game/boards-panel";
import { MiniGames } from "@/components/game/minigames";
import { Button } from "@/components/ui/button";
import { Pencil, ArrowUpFromLine } from "lucide-react";
import { homeLayout, worldZone, zoneName, type WorldZone } from "@/lib/world";
import { CHARACTER_FEEL } from "@/lib/character-motion";
import { SocialPanel } from "@/components/game/social";
import { RenameDialog } from "@/components/game/rename-dialog";
import { WeeklyTitlePanel } from "@/components/game/weekly-titles";
import { useWeeklyTitles } from "@/hooks/use-weekly-titles";
import { canWearWeeklyTitle } from "@/lib/weekly-titles";
import { useLiveTitles } from "@/hooks/use-live-titles";
import { canWearLiveTitle, PERMANENT_TITLE_KEYS } from "@/lib/live-titles";
import { LiveTitlePanel } from "@/components/game/live-titles";
import { useTableDriver } from "@/hooks/use-table-driver";
import { requestFeatureClose } from "@/lib/feature-close";
import { Chat } from "@/components/game/chat";
import { WardrobePanel } from "@/components/game/wardrobe";
import { HomePanel } from "@/components/game/home";
import { LandscapeGuard } from "@/components/game/landscape-guard";
import { GraphicsSettings } from "@/components/game/graphics-settings";
import type { WorldFishing } from "@/lib/fishing/world";
import { Fishing } from "@/components/game/fishing";
import { Pool } from "@/components/game/pool";
import { EMOTES, OUTFIT_COLOR, PANTS_COLOR, SHOES_COLOR, VEHICLE_SPEED, type Emote } from "@/lib/fashion";
import { AuctionPanel, FunPanel, TitleCloset, GambleRank, OffersCard, ProfileDialog, SellPlotTools, useAchievements } from "@/components/game/fun-panels";
import { titleLabel } from "@/lib/achievements";
import { PROVINCES } from "@/lib/provinces";
import song1 from "@/assets/songs/song1.mp3.asset.json";
import song2 from "@/assets/songs/song2.mp3.asset.json";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useGameData } from "@/hooks/use-game-data";
import { useEconomySummary } from "@/hooks/use-economy";
import { incrementalTax } from "@/lib/tax";
import {
  BUILDINGS, JOBS, JOB_CHANGE_COST, LOAN_LTV, TERRAINS, gameHour, weatherAt, buildCost, constructionIndex, landPrice, marketIndex,
  occupancy, plotValue, rentBase, setMarketBase, titleOf, vnd, type BuildingType, type Job, type Plot,
} from "@/lib/game";

const City3D = lazy(() => import("@/components/game/City3D"));
const PlayerMarket = lazy(() => import("@/components/game/player-market").then(m => ({ default: m.PlayerMarket })));
const Farm = lazy(() => import("@/components/game/farm").then(m => ({ default: m.Farm })));

export const Route = createFileRoute("/_authenticated/play")({
  head: () => ({
    meta: [
      { title: "Thế giới & Thiên Mạch — Đế Chế Đất Vàng" },
      { name: "description", content: "Một thế giới 3D kết hợp đời thường, đất đai và phiêu lưu đảo bay." },
      { property: "og:title", content: "Thế giới & Thiên Mạch — Đế Chế Đất Vàng" },
      { property: "og:description", content: "Thành phố 3D online của bạn." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Play,
});

type Feature = "market" | "sky" | "arcade" | "minigame" | "finance" | "farm" | "map" | "land" | "bank" | "job" | "company" | "stock" | "cards" | "boards" | "school" | "family" | "tax" | "stats" | "chat" | "profile" | "corp" | "newbie" | "shop" | "social" | "baucua" | "taixiu" | "horse" | "wardrobe" | "home" | "fishing" | "pool" | "admin" | "donate" | "inbox" | "rewards" | "rank";
type MiniTab = "taixiu" | "horse" | "baucua" | "cards" | "boards";
type FinanceTab = "bank" | "stock" | "land";
const MINIGAME_FEATURES: [Feature, string, string][] = [["taixiu","🎲","Tài xỉu"],["horse","🐎","Đua ngựa"],["baucua","🦀","Bầu cua"],["cards","🃏","Bài"],["boards","♟️","Cờ"],["pool","🎱","Bida 8 Pool"]];
const FINANCE_FEATURES: [Feature, string, string][] = [["bank","🏦","Ngân hàng"],["stock","📈","Đầu tư"],["land","🏘️","Đất đai"]];
const FEATURES: [Feature, string, string][] = [["sky","✦","Phiêu lưu"],["market","🛒","Chợ"],["minigame","🎮","Minigame"],["finance","💰","Tài chính"],["map", "🗺️", "Bản đồ"], ["job", "💼", "Việc làm"],
  ["company", "🏢", "Doanh nghiệp"], ["farm", "🌾", "Nông trại"], ["fishing", "🎣", "Câu cá"], ["home", "🏠", "Nhà riêng"], ["wardrobe", "👗", "Tủ đồ"], ["profile", "🪪", "Hồ sơ"],
  ["school", "🎓", "Giáo dục"], ["family", "👨‍👩‍👧", "Gia đình"], ["tax", "🏛️", "Thuế"], ["stats", "📊", "Thống kê"], ["chat", "💬", "Chat"], ["corp", "🤝", "Tập đoàn"], ["newbie", "🎁", "Ưu đãi"], ["shop", "🛍️", "Cửa hàng"], ["social", "👥", "Xã hội"]];
const ALL_FEATURES = [...FEATURES, ...MINIGAME_FEATURES, ...FINANCE_FEATURES];
const EXTRA: [Feature, string, string][] = [["donate", "❤️", "Donate"], ["inbox", "📬", "Hộp thư"], ["rewards", "🎟️", "Đổi thưởng"], ["rank", "🏆", "Xếp hạng"]];
const QUICK: Feature[] = ["map", "finance", "minigame", "job"];
const SONGS = [song1.url, song2.url];
const WEATHER = { sun: "☀️ Nắng", cloud: "☁️ Nhiều mây", rain: "🌧️ Mưa" } as const;

// Re-render only the component that shows a countdown, not the whole screen.
function useTick(ms = 1000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]); }

function errMsg(e: unknown) { return (e as { message?: string })?.message ?? "Có lỗi xảy ra"; }

function Play() {
  const { userId: me } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const d = useGameData(me);
  const weeklyTitles = useWeeklyTitles();
  const liveTitles = useLiveTitles();
  const profiles = useMemo(() => (d.profiles.data ?? []).map(p => ({ ...p, title: (p.title && (PERMANENT_TITLE_KEYS.has(p.title) || canWearLiveTitle(liveTitles.data, p.id, p.title) || canWearWeeklyTitle(weeklyTitles.data, p.id, p.title))) ? p.title : null })), [d.profiles.data, weeklyTitles.data, liveTitles.data]);
  useTableDriver();
  useAchievements(me);
  const [worldFishing,setWorldFishing]=useState<WorldFishing | null>(null);
  const [adventure,setAdventure]=useState(false);
  const [active, setActive] = useState<Feature | null>(null);
  const [challengeTable,setChallengeTable]=useState<string|null>(null);
  const [socialTarget,setSocialTarget]=useState<string|null>(null);
  const [menu, setMenu] = useState(true);
  const [minigameTab, setMinigameTab] = useState<MiniTab>("taixiu");
  const [financeTab, setFinanceTab] = useState<FinanceTab>("bank");
  const [menuMore, setMenuMore] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [noticeOff, setNoticeOff] = useState<string | null>(null);
  const [personal, setPersonal] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [emote, setEmote] = useState<{ key: Emote; id: number; at: number } | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const jump = useCallback(() => {
    const now = performance.now();
    setEmote(old => old?.key === "jump" && now - old.at < CHARACTER_FEEL.jumpDuration * 1000
      ? old : { key: "jump", id: Date.now(), at: now });
  }, []);
  const [changingZone,setChangingZone] = useState(false);
  const zoneLock = useRef(false), enteredWorld = useRef(false);
  const [spawn,setSpawn] = useState<readonly [number,number] | undefined>();
  const [homeOf, setHomeOf] = useState<string | null>(null);
  const closeFeature = useCallback(() => requestFeatureClose(() => {
    setActive(null); setChallengeTable(null);
  }), []);
  useEffect(() => { if (active === "chat") { setChatOpen(true); setMenu(false); setActive(null); } }, [active]);
  useEffect(() => {
    let alive = true;
    const pull = async () => {
      const { data } = await supabase.from("notices").select("id,body,visit").eq("seen", false).order("created_at").limit(10);
      if (!alive || !data?.length) return;
      data.forEach((n) => n.visit
        ? toast(n.body, { duration: 20000, action: { label: "Đến thăm", onClick: () => requestFeatureClose(() => { setHomeOf(n.visit); setActive("home"); }) } })
        : toast.warning(n.body, { duration: 12000 }));
      setPersonal(data[data.length - 1]?.body ?? null);
      await supabase.from("notices").update({ seen: true }).in("id", data.map((n) => n.id));
    };
    pull();
    const t = setInterval(pull, 8000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) closeFeature(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [closeFeature]);
  const [sel, setSel] = useState<number | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [bubbles, setBubbles] = useState<Record<string, string>>({});
  const onBubbles = useCallback((b: Record<string, string>) => setBubbles((old) => JSON.stringify(old) === JSON.stringify(b) ? old : b), []);
  useEffect(() => {
    const t = setInterval(async () => {
      const { data } = await supabase.rpc("state_audit");
      const r = data as { result: string; amount: number } | null;
      if (r?.result === "caught") toast.error(`🚨 Nhà nước kiểm tra: phát hiện tiền trộm! Tịch thu ${vnd(r.amount)} và tạm giam 3 ngày.`, { duration: 10000 });
      else if (r?.result === "clean") toast.info("🏛️ Nhà nước kiểm tra: tài sản hợp pháp, miễn thuế vốn.", { duration: 8000 });
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const meRow = profiles.find((p) => p.id === me);
  useEffect(() => {
    if (!meRow?.approved || meRow.banned || enteredWorld.current) return;
    enteredWorld.current=true;
    // A fresh game session always enters the common plaza, not a legacy region.
    void supabase.rpc('world_move',{_zone:'plaza'}).then(({error}) => {
      if(error) toast.error(error.message);
      void qc.invalidateQueries({queryKey:['profiles']});
    });
  }, [meRow?.approved,meRow?.banned,qc]);
  const avatar = useMemo(() => meRow ? { id: me, name: meRow.username, title: titleLabel(meRow.title), color: OUTFIT_COLOR[meRow.outfit ?? ""] ?? "#d94b3d", pants: PANTS_COLOR[meRow.pants ?? ""] ?? "#3b4a6b",
    shoes: SHOES_COLOR[meRow.shoes ?? ""] ?? "#2a2a2a", jewelry: meRow.jewelry, vehicle: meRow.vehicle, speed: VEHICLE_SPEED[meRow.vehicle ?? ""] ?? 1,
    look: { outfit: meRow.outfit, pants: meRow.pants, shoes: meRow.shoes, jewelry: meRow.jewelry, hat: meRow.hat, glasses: meRow.glasses, wings: meRow.wings, backpack: meRow.backpack, pet: meRow.pet },
    emote: emote?.key ?? null, emoteId: emote?.id ?? 0, emoteAt: emote?.at ?? 0 } : null,
    [me, meRow?.username, meRow?.title, meRow?.outfit, meRow?.pants, meRow?.shoes, meRow?.jewelry, meRow?.vehicle, meRow?.hat, meRow?.glasses, meRow?.wings, meRow?.backpack, meRow?.pet, emote]); // eslint-disable-line react-hooks/exhaustive-deps
  const onSelect = useCallback((id: number) => requestFeatureClose(() => { setSel(id); setFinanceTab("land"); setActive("finance"); }), []);
  const plots = d.plots.data ?? [];
  const owned = d.ownedPlots.data ?? [];
  const meP = profiles.find((p) => p.id === me);
  const isAdmin = !!d.isAdmin.data;
  if (d.market.data) setMarketBase(Number(d.market.data.base_index));

  async function run(fn: () => PromiseLike<{ error: unknown; data?: unknown }>, ok?: string) {
    const { error, data } = await fn();
    if (error) { toast.error(errMsg(error)); return null; }
    if (ok) toast.success(ok);
    qc.invalidateQueries();
    return data ?? true;
  }

  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (!meP || !d.plots.data || !avatar) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Đang vào thành phố…</div>;

  if (meP.banned) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-3xl font-extrabold text-destructive">🚫 Tài khoản đã bị khóa</h1>
      <p className="text-muted-foreground">Tài khoản của bạn đã bị quản trị viên khóa.</p>
      <button onClick={signOut} className="underline">Đăng xuất</button>
    </div>
  );

  const myPlots = owned.filter((p) => p.owner_id === me);
  const worth = Number(meP.coins) + Number(meP.savings) + myPlots.reduce((a, p) => a + plotValue(owned, p), 0);
  const province = meP.province;
  const zone = worldZone(meP.world_zone);
  const concert = (d.events.data ?? []).find((e) => e.kind === "concert" && new Date(e.ends_at).getTime() > Date.now());
  const lastEvent = (d.events.data ?? [])[0];
  const noticeText = personal ?? (lastEvent ? `${lastEvent.title} · Thế giới chung` : "Chào mừng tới Đế Chế Đất Vàng! Bấm ✕ để xem thành phố, chạm đất để đi.");
  const notice = noticeOff === noticeText ? null : noticeText;
  const towers = [...owned.filter((p) => p.building === "tower" && p.owner_id === me),
    ...owned.filter((p) => p.building === "tower" && (d.rentals.data ?? []).some((r) => r.plot_id === p.id && r.tenant_id === me))];

  async function moveZone(to: WorldZone, target?: readonly [number,number]) {
    if(zoneLock.current)return false;
    zoneLock.current=true;setChangingZone(true);
    try {
      const {error} = await supabase.rpc('world_move',{_zone:to,_expected:zone});
      if(error){toast.error(error.message);return false;}
      setSpawn(target); setWorldFishing(null); setActive(null); setMenu(false);
      qc.setQueryData<NonNullable<typeof d.profiles.data>>(['profiles'],old=>old?.map(p=>p.id===me?{...p,world_zone:to}:p));
      return true;
    } finally { zoneLock.current=false;setChangingZone(false); }
  }
  const goZone = (to: WorldZone) => requestFeatureClose(()=>{void moveZone(to);});
  const locate = (id:number) => {
    const address=homeLayout(owned).find(h=>h.plot.id===id);
    if(address)requestFeatureClose(()=>{void moveZone('home',[address.x,address.z+1.8]);});
  };
  const open = (k: Feature) => requestFeatureClose(() => {
    if(k==='sky'){setActive(null);setMenu(false);if(zone!=='plaza')void moveZone('plaza').then(ok=>{if(ok)setAdventure(true);});else setAdventure(true);}
    else if(k==='fishing'&&zone!=='lake')void moveZone('lake').then(ok=>{if(ok){setActive(k);setMenu(false);}});
    else if(k==='land'||k==='bank'||k==='stock'){setFinanceTab(k);setActive('finance');}
    else setActive(k);
  });
  const chooseMini = (k: Feature) => {
    if(k==='pool'){open('pool');return;}
    requestFeatureClose(()=>setMinigameTab(k as MiniTab));
  };
  const tiles = [...FEATURES, ...(isAdmin ? [["admin", "🛡️", "Quản trị"] as [Feature, string, string]] : [])];
  const primaryMenu: Feature[] = ["sky","market","minigame","finance","farm","fishing","home","profile"];
  const visibleTiles = menuMore ? [...tiles,...EXTRA] : tiles.filter(([k])=>primaryMenu.includes(k));
  const featureTitle = [...ALL_FEATURES, ...EXTRA, ...(isAdmin ? [["admin", "🛡️", "Quản trị"] as [Feature, string, string]] : []), ["arcade","🎮","Game Center"] as [Feature,string,string]].find((f) => f[0] === active);
  return (
    <main className="game-shell relative h-dvh w-full overflow-hidden">
      <LandscapeGuard fishing={active === "fishing"} />
      <section className={`absolute inset-0 ${active !== null && active !== "fishing" ? "invisible" : ""}`}>
        <Suspense fallback={<div className="flex h-full items-center justify-center bg-sky">Đang dựng thành phố…</div>}>
          <City3D key={zone} plots={plots} me={me} selected={sel} onSelect={onSelect} onJump={jump}
            adventure={adventure} onAdventure={()=>open("sky")} onAdventureClose={()=>setAdventure(false)} decor={d.decor.data ?? []} avatar={adventure?{...avatar,vehicle:null}:avatar} province={province} concert={!adventure && !!concert && concert.province === province} bubbles={bubbles} fishing={active === "fishing" ? worldFishing : null} paused={active !== null && active !== "fishing"} controlsEnabled={active === "fishing" ? !worldFishing?.blocked : !menu && active === null} zone={zone} onZone={goZone} {...(spawn?{spawn}:{})} onPlayer={setViewing} onShop={(k) => { if (active === null && !menu) open(k as Feature); }} />
        </Suspense>
        {concert && !adventure && !menu && active === null && <ConcertBar title={concert.title} where={zoneName(zone)} song={SONGS[concert.song ?? 0] ?? song1.url} />}
        {meP.jail_until && <JailBanner until={meP.jail_until} />}
      </section>

      {changingZone && <div className="absolute inset-0 z-50 grid place-items-center bg-background/90 text-lg font-bold">Đang chuyển khu…</div>}
      {!adventure && !menu && active !== "fishing" && (
        <div className="pointer-events-none absolute inset-x-2 top-2 z-30 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5"><Stat label="Tiền mặt" value={vnd(Number(meP.coins))} hl /><ClockStat place={zoneName(zone)} /></div>
          <nav className="world-quick-bubbles" aria-label="Lối tắt thế giới">
            {(["sky","minigame","finance"] as const).map(k=>{const f=ALL_FEATURES.find(item=>item[0]===k);return f?<button key={k} aria-label={`Mở ${f[2]}`} title={f[2]} onClick={()=>open(k)}>{f[1]}</button>:null;})}
            <button aria-label="Mở menu" title="Menu" onClick={() => setMenu(true)}>☰</button>
          </nav>
        </div>
      )}

      {menu && active !== "fishing" && (
        <div className="game-menu-overlay absolute inset-0 z-20 flex justify-end bg-foreground/10 p-2 sm:p-3">
          <div className="game-menu-frame game-menu-modern flex h-full w-full flex-col justify-between gap-2 overflow-hidden rounded-2xl [&>*]:shrink-0 border bg-card/95 p-3 shadow-card backdrop-blur-sm sm:max-w-[440px] [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:p-2">
            {/* user card */}
            <div className="space-y-2 [@media(max-height:500px)]:space-y-1">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-background/70 p-2">
                <button onClick={() => open("profile")} aria-label="Hồ sơ" className="flex size-11 items-center justify-center rounded-full border-2 border-teal text-xl" style={{ background: avatar.color }}>🧑</button>
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1">
                    <p className="min-w-0 truncate text-sm font-extrabold">{meP.username} <span className="text-xs font-normal text-muted-foreground">#{meP.player_code}</span></p>
                    <Button variant="ghost" size="icon" aria-label="Đổi tên" title="Đổi tên" className="size-7 shrink-0 text-primary" onClick={() => setRenaming(true)}><Pencil /></Button>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">📍 {zoneName(zone)} · {meP.job ? `${JOBS[meP.job as Job].icon} ${JOBS[meP.job as Job].name}` : "Chưa có nghề"} · 👥 {profiles.length}</p>
                  <p className="truncate text-[11px] font-bold text-primary [@media(max-height:500px)]:hidden">{titleLabel(meP.title) ?? titleOf(worth)}</p>
                </div>
                <button onClick={() => open("inbox")} aria-label="Thông báo" className="relative flex size-9 items-center justify-center rounded-full border bg-card">🔔</button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-accent px-3 py-1.5 text-accent-foreground">
                <span className="text-xs font-bold">💰 Số dư</span><b className="font-display text-lg">{vnd(Number(meP.coins))}</b>
                <span className="hidden text-[11px] sm:inline">Tài sản {vnd(worth)}</span>
              </div>
              {notice && (
                <div className="flex items-center gap-2 rounded-xl border bg-background/70 px-3 py-1.5 text-xs [@media(max-height:500px)]:hidden">
                  <span className="min-w-0 flex-1 truncate">📢 {notice}</span>
                  <button aria-label="Tắt thông báo" onClick={() => setNoticeOff(notice)} className="flex size-6 shrink-0 items-center justify-center rounded-full bg-teal text-teal-foreground">✕</button>
                </div>
              )}
              <div className="flex flex-wrap gap-1 text-[10px] font-bold [@media(max-height:700px)]:hidden">
                <span className="rounded-full bg-secondary px-2 py-0.5">🟢 Online</span>
                <span className="rounded-full bg-secondary px-2 py-0.5">{concert ? "🎶 Đang có nhạc hội" : "🎵 Yên tĩnh"}</span>
                <span className="rounded-full bg-secondary px-2 py-0.5">🏙️ Đất {(marketIndex() * 100).toFixed(0)}% · Xây {(constructionIndex() * 100).toFixed(0)}%</span>
                <ClockBadge />
              </div>
            </div>

            {/* 4-column feature grid */}
            <nav aria-label="Chức năng" className="game-menu-bubbles !shrink !flex-1 grid min-h-0 grid-cols-4 content-center gap-1.5 overflow-y-auto overscroll-contain [@media(max-height:700px)]:content-start">
              {visibleTiles.map(([k, icon, label]) => (
                <button key={k} onClick={() => open(k)} className="game-menu-tile flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border bg-background/70 px-0.5 py-1.5 transition">
                  <span className="text-xl leading-none">{icon}</span>
                  <span className={`w-full text-center font-bold leading-tight ${label.length > 12 ? "text-[9px]" : "text-[10px]"}`}>{label}</span>
                </button>
              ))}
              <button onClick={()=>setMenuMore(value=>!value)} aria-expanded={menuMore} className="game-menu-tile flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border bg-background/70 px-0.5 py-1.5 transition"><span className="text-xl leading-none">{menuMore?"↙":"•••"}</span><span className="w-full text-center text-[10px] font-bold leading-tight">{menuMore?"Thu gọn":"Tất cả"}</span></button>
            </nav>

            {/* action row */}
            <div className="game-menu-extras flex items-center justify-between gap-2">
              <button onClick={() => open("donate")} className="rounded-xl bg-destructive px-3 py-2 text-xs font-bold text-destructive-foreground">❤️ Donate</button>
              <div className="flex gap-1.5">
                {EXTRA.filter((e) => e[0] !== "donate").map(([k, icon, label]) => (
                  <button key={k} onClick={() => open(k)} className="flex flex-col items-center rounded-xl border bg-background/70 px-2 py-1 text-[10px] font-bold shadow-card"><span className="text-base leading-none">{icon}</span>{label}</button>
                ))}
              </div>
            </div>

            <GraphicsSettings />
            {/* bottom bar */}
            <div className="flex items-center gap-1.5 border-t pt-2">
              {QUICK.map((k) => { const f = FEATURES.find((x) => x[0] === k); if (!f) return null; return (
                <button key={k} onClick={() => open(k)} className="flex min-w-0 flex-1 flex-col items-center rounded-lg py-1 text-[10px] font-bold hover:bg-secondary"><span className="text-base leading-none">{f[1]}</span><span className="truncate">{f[2]}</span></button>
              ); })}
              <button onClick={() => setMenu(false)} aria-label="Đóng menu" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal text-lg font-bold text-teal-foreground shadow-card">✕</button>
            </div>
          </div>
        </div>
      )}

      {/* emotes: float above your character for everyone nearby */}
      {!adventure && !chatOpen && !menu && active === null && <Button aria-label="Nhảy" title="Nhảy" variant="ghost" disabled={!!avatar.vehicle} onClick={jump} className="fixed bottom-[max(3.5rem,env(safe-area-inset-bottom))] right-2 z-30 size-16 touch-none rounded-full border-2 border-card bg-teal text-teal-foreground shadow-card hover:bg-teal"><ArrowUpFromLine className="size-7" /></Button>}
      <div className={`fixed bottom-[max(8.2rem,calc(env(safe-area-inset-bottom)+4.7rem))] right-2 z-30 flex flex-col items-end gap-1.5 ${adventure || chatOpen || menu || active !== null ? "hidden" : ""}`}>
        {emoteOpen && <div className="flex flex-col gap-1 rounded-2xl border bg-card/95 p-1.5 shadow-card">
          {EMOTES.map((e) => <Button key={e.key} type="button" variant="ghost" aria-label={`Cảm xúc ${e.key}`} onClick={() => { if (e.key === "jump") jump(); else setEmote({ key: e.key, id: Date.now(), at: performance.now() }); setEmoteOpen(false); }} className="flex size-10 items-center justify-center rounded-xl text-xl transition active:scale-90">{e.icon}</Button>)}
        </div>}
        <button type="button" aria-label="Cảm xúc" aria-expanded={emoteOpen} onClick={() => setEmoteOpen((o) => !o)} className="flex size-12 items-center justify-center rounded-full border-2 border-card bg-teal text-2xl shadow-card">😊</button>
      </div>

      {/* floating chat dock on the main screen; collapsible */}
      <div className={`fixed right-3 top-20 z-30 ${adventure || (menu && !chatOpen) || active === "fishing" || active === "pool" ? "hidden" : ""} ${chatOpen ? "w-[min(20rem,calc(100vw-1.5rem))]" : "w-12"}`}>
        <Chat me={me} profiles={profiles} onBubbles={onBubbles} onView={setViewing} open={chatOpen} onOpenChange={setChatOpen} />
      </div>

      {/* feature window */}
      {active === "fishing" && <Fishing me={me} profiles={profiles} bubbles={bubbles} onWorldState={setWorldFishing} onClose={() => { setWorldFishing(null); setActive(null); setMenu(false); }} />}
      {active === "pool" && <Pool me={me} profiles={profiles} onClose={closeFeature} />}
      {active === "market" && <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-card">Đang mở chợ…</div>}><PlayerMarket me={me} onClose={closeFeature} /></Suspense>}
      {active === "farm" && <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-terrain-plain">Đang vào nông trại…</div>}><Farm me={me} profiles={profiles} onClose={() => setActive(null)} /></Suspense>}
      <div className={active && active !== "fishing" && active !== "farm" && active !== "pool" && active !== "market" ? "fixed inset-0 z-40 flex items-center justify-center bg-foreground/30 p-2 backdrop-blur-[2px] sm:p-6" : "hidden"} onClick={closeFeature}>
        <div role="dialog" aria-label={featureTitle?.[2] ?? ""} onClick={(e) => e.stopPropagation()} className="game-feature-window flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5">
            <h2 className="truncate text-base font-extrabold">{featureTitle ? `${featureTitle[1]} ${featureTitle[2]}` : ""}</h2>
            <Button onClick={closeFeature} aria-label="Đóng cửa sổ" size="icon" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal text-teal-foreground">✕</Button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
            {active === 'arcade' && <div className="grid grid-cols-3 gap-2">{MINIGAME_FEATURES.map(([k,icon,label])=><Button key={k} variant="secondary" className="h-20 flex-col border" onClick={()=>open(k)}><span className="text-2xl">{icon}</span>{label}</Button>)}</div>}
            {active === 'minigame' && <div className="game-feature-hub">
              <nav className="game-feature-bubbles" aria-label="Chọn minigame">{MINIGAME_FEATURES.map(([k,icon,label])=><button key={k} aria-pressed={minigameTab===k} onClick={()=>chooseMini(k)}><span>{icon}</span><small>{label}</small></button>)}</nav>
              <div className="game-feature-stage">
                {minigameTab==='taixiu'&&<MiniGames game="taixiu" profiles={profiles} />}
                {minigameTab==='horse'&&<MiniGames game="horse" profiles={profiles} />}
                {minigameTab==='baucua'&&<MiniGames game="baucua" profiles={profiles} />}
                {minigameTab==='cards'&&<CardsPanel me={me} profiles={profiles} initialTableId={challengeTable} />}
                {minigameTab==='boards'&&<BoardsPanel me={me} profiles={profiles} initialTableId={challengeTable} />}
              </div>
            </div>}
            {active === 'finance' && <div className="game-feature-hub">
              <nav className="game-feature-bubbles" aria-label="Chọn mục tài chính">{FINANCE_FEATURES.map(([k,icon,label])=><button key={k} aria-pressed={financeTab===k} onClick={()=>setFinanceTab(k as FinanceTab)}><span>{icon}</span><small>{label}</small></button>)}</nav>
              <div className="game-feature-stage">
                {financeTab==='bank'&&<><TransferCard myCode={meP.player_code} me={me} transfers={d.transfers.data ?? []} profiles={profiles} run={run} /><BankPanel plots={owned} myPlots={myPlots} savings={Number(meP.savings)} loans={d.loans.data ?? []} run={run} /></>}
                {financeTab==='stock'&&<MiniGames game="stock" profiles={profiles} />}
                {financeTab==='land'&&<><OffersCard me={me} profiles={profiles} run={run} /><LandPanel owned={owned} plots={plots} sel={sel} me={me} coins={Number(meP.coins)} profiles={profiles} rentals={d.rentals.data ?? []} run={run} /><AuctionPanel me={me} profiles={profiles} run={run} /></>}
              </div>
            </div>}
            {active === "map" && <MapPanel zone={zone} plots={owned} me={me} profiles={profiles} onLocate={locate} />}
            {(active === "company" || active === "corp") && <CompanyPanel me={me} towers={towers} profiles={profiles} demand={(d.market.data?.demand ?? {}) as Record<string, number>} note={d.market.data?.npc_note ?? null} run={run} />}
            {active === "shop" && <><p className="rounded-lg bg-secondary p-2 text-xs">Cửa hàng dùng tiền ảo trong game. Game không nhận nạp tiền thật.</p><ShopPanel me={meP} myPlots={myPlots} shopIndex={Number(d.market.data?.shop_index ?? 1)} run={run} /></>}
            {active === "cards" && <CardsPanel me={me} profiles={profiles} initialTableId={challengeTable} />}
            {active === "boards" && <BoardsPanel me={me} profiles={profiles} initialTableId={challengeTable} />}
            {active === "stock" && <MiniGames game="stock" profiles={profiles} />}
            {active === "wardrobe" && <WardrobePanel me={{ outfit: meP.outfit, pants: meP.pants, shoes: meP.shoes, jewelry: meP.jewelry, hat: meP.hat, glasses: meP.glasses, wings: meP.wings, backpack: meP.backpack, pet: meP.pet }} shopIndex={Number(d.market.data?.shop_index ?? 1)} run={run} />}
            {active === "home" && <HomePanel me={me} owner={homeOf ?? me} profiles={profiles} run={run} onVisit={(id) => setHomeOf(id)} />}
            {active === "taixiu" && <MiniGames game="taixiu" profiles={profiles} />}
            {active === "horse" && <MiniGames game="horse" profiles={profiles} />}
            {active === "baucua" && <MiniGames game="baucua" profiles={profiles} />}
            {active === "tax" && <TreasuryPanel events={d.events.data ?? []} />}
            {(active === "newbie" || active === "rewards") && <FunPanel me={me} title={meP.title} lastSpin={meP.last_spin} run={run} />}
            {(active === "land" || active === "inbox") && <OffersCard me={me} profiles={profiles} run={run} />}
            {active === "land" && <LandPanel owned={owned} plots={plots} sel={sel} me={me} coins={Number(meP.coins)} profiles={profiles} rentals={d.rentals.data ?? []} run={run} />}
            {active === "land" && <AuctionPanel me={me} profiles={profiles} run={run} />}
            {active === "job" && meP.job === "thief" && <ThiefPanel me={me} province={province} profiles={profiles} run={run} />}
            {active === "job" && <JobPanel me={meP} quests={d.quests.data ?? []} run={run} />}
            {active === "school" && <SchoolPanel me={meP} run={run} />}
            {(active === "bank" || active === "donate" || active === "inbox") && <TransferCard myCode={meP.player_code} me={me} transfers={d.transfers.data ?? []} profiles={profiles} run={run} />}
            {active === "bank" && <BankPanel plots={owned} myPlots={myPlots} savings={Number(meP.savings)} loans={d.loans.data ?? []} run={run} />}
            {active === "admin" && isAdmin && <><Link to="/admin" className="text-sm font-bold text-primary underline">Mở trang quản trị đầy đủ</Link><AdminPanel plots={plots} profiles={profiles} market={d.market.data} run={run} /></>}
            {(active === "stats" || active === "rank") && <><LiveTitlePanel me={me} /><WeeklyTitlePanel me={me} /><RankPanel plots={owned} profiles={profiles} me={me} onView={setViewing} /></>}
            {(active === "stats" || active === "rank") && <GambleRank me={me} onView={setViewing} />}
            {active === "social" && <SocialPanel me={me} initialTarget={socialTarget} profiles={profiles.filter(p=>p.approved&&!p.banned)} onView={setViewing} onChallenge={(id,game)=>{requestFeatureClose(()=>{setChallengeTable(id);setActive(game==="sam"||game==="tienlen"?"cards":"boards");});}} onEmote={key=>setEmote({key,id:Date.now(),at:performance.now()})} />}
            {active === "family" && <p className="text-muted-foreground">👨‍👩‍👧 Tính năng Gia đình (kết hôn, con cái, thừa kế) đang được xây dựng.</p>}
            {active === "profile" && <><Card title="Tài khoản">
              <p>{meP.username} · ID #{meP.player_code} · {titleLabel(meP.title) ?? "Chưa đeo danh hiệu"}</p>
              <Button variant="outline" onClick={() => setRenaming(true)}><Pencil />Đổi tên</Button>
              <Button variant="outline" onClick={() => open("rewards")}>🏅 Chọn danh hiệu</Button>
              <p>Tài sản: <b>{vnd(worth)}</b> · {myPlots.length} ô đất · Tiết kiệm {vnd(Number(meP.savings))}</p>
              <Btn variant="soft" onClick={() => setViewing(me)}>Xem hồ sơ như người khác thấy</Btn>
              <Btn variant="soft" onClick={() => open("rewards")}>Thành tựu & danh hiệu</Btn>
              <Btn variant="danger" onClick={signOut}>Đăng xuất</Btn>
            </Card><TitleCloset me={me} title={meP.title} run={run} /></>}
          </div>
        </div>
      </div>
      <ProfileDialog id={viewing} profiles={profiles} plots={owned} onClose={() => setViewing(null)} onInteract={id=>requestFeatureClose(()=>{setViewing(null);setSocialTarget(id===me?null:id);setActive("social");})} />
      {renaming && <RenameDialog id={me} current={meP.username} coins={Number(meP.coins)} onClose={() => setRenaming(false)} />}
    </main>
  );
}

function LandPanel({ owned, plots, sel, me, coins, profiles, rentals, run }: {
  owned: Plot[]; plots: Plot[]; sel: number | null; me: string; coins: number;
  profiles: { id: string; username: string }[]; rentals: { plot_id: number; tenant_id: string }[]; run: Run;
}) {
  const p = sel !== null ? plots.find((x) => x.id === sel) : undefined;
  const economy = useEconomySummary();
  const gross = p ? Math.round(plotValue(plots, p) * 0.85) : 0;
  const basis = (p as (Plot & { cost_basis?: number }) | undefined)?.cost_basis ?? gross;
  const saleTax = incrementalTax(economy.data?.income ?? 0, Math.max(0, gross-basis), economy.data?.newcomer ?? false, economy.data?.policy.relief_multiplier ?? 0.8);
  const rentPlot = (id: number) => owned.find((x) => x.id === id);
  const myRental = rentals.find((r) => r.tenant_id === me);
  const rentedPlot = myRental ? rentPlot(myRental.plot_id) : undefined;
  const rentalHere = p ? rentals.find((r) => r.plot_id === p.id) : undefined;
  const name = (id: string | null) => profiles.find((x) => x.id === id)?.username ?? "?";
  const act = (a: string, b?: BuildingType) => { if (!p) return; if (a === "sell" && !window.confirm(`Bán đất: ${vnd(gross)} · thuế lãi dự kiến ${vnd(saleTax)} · nhận ${vnd(gross-saleTax)}. Không tính thuế vốn. Xác nhận?`)) return; return run(() => supabase.rpc("game_action", b ? { _action: a, _plot: p.id, _building: b } : { _action: a, _plot: p.id })); };
  return (
    <>
      {myRental && (
        <Card title="🔑 Nơi bạn đang thuê">
          <p>Đất #{myRental.plot_id} (Home Town) của {name(rentPlot(myRental.plot_id)?.owner_id ?? null)} · {rentedPlot ? vnd(rentBase(owned, rentedPlot)) : ""}/ngày</p>
          <Btn variant="soft" onClick={() => run(() => supabase.rpc("game_action", { _action: "unrent", _plot: 0 }), "Đã trả nhà")}>Trả nhà</Btn>
        </Card>
      )}
      {!p ? <p className="text-muted-foreground">👆 Bấm vào một ô đất trên thành phố. Kéo để xoay, cuộn để phóng to.</p> : (
        <Card title={`Đất #${p.id} · ${TERRAINS[p.terrain].name}`}>
          <p>Giá đất thị trường: <b>{vnd(landPrice(plots, p))}</b></p>
          {!p.owner_id && <Btn disabled={coins < landPrice(plots, p)} onClick={() => act("buy")}>Mua đất <span>{vnd(landPrice(plots, p))}</span></Btn>}
          {!p.owner_id && <p className="text-xs text-muted-foreground">Miễn thuế mua đất; vốn được lưu để tính lãi khi bán.</p>}
          {p.owner_id && p.owner_id !== me && <p>Chủ: <b>{name(p.owner_id)}</b></p>}
          {p.building && (
            <p>{BUILDINGS[p.building].icon} {BUILDINGS[p.building].name} cấp {p.level} · Giá thuê {vnd(rentBase(plots, p))}/ngày
              {rentalHere ? ` · Người thuê: ${name(rentalHere.tenant_id)}` : p.building !== "farm" ? ` · NPC thuê ${Math.round(occupancy(plots, p) * 100)}%` : ""}</p>
          )}
          {p.owner_id === me && !p.building && (BuildingKeys.map((t) => {
            const ok = BUILDINGS[t].allowed.includes(p.terrain);
            return <Btn key={t} variant="soft" disabled={!ok || coins < buildCost(t)} onClick={() => act("build", t)}>
              <span>{BUILDINGS[t].icon} Xây {BUILDINGS[t].name}</span><span className="text-xs">{ok ? vnd(buildCost(t)) : "Không hợp đất"}</span></Btn>;
          }))}
          {p.owner_id === me && p.building && p.level < 5 && (
            <Btn disabled={coins < buildCost(p.building) * (p.level + 1)} onClick={() => act("upgrade")}>Nâng cấp <span>{vnd(buildCost(p.building) * (p.level + 1))}</span></Btn>
          )}
          {p.owner_id === me && !p.loan_id && <SellPlotTools plotId={p.id} run={run} />}
          {p.owner_id === me && (p.loan_id
            ? <p className="text-xs font-bold text-destructive">🔒 Đang thế chấp ngân hàng</p>
            : <Btn variant="danger" onClick={() => act("sell")}>Bán · thuế lãi {vnd(saleTax)} <span>{vnd(gross-saleTax)}</span></Btn>)}
          {p.owner_id && p.owner_id !== me && p.building && p.building !== "farm" && !rentalHere && !myRental && (
            <Btn onClick={() => run(() => supabase.rpc("game_action", { _action: "rent", _plot: p.id }), "Thuê thành công")}>
              Thuê {p.building === "shop" ? "để kinh doanh" : "để ở (+15% thưởng nhiệm vụ)"} <span>{vnd(rentBase(plots, p))}/ngày</span></Btn>
          )}
        </Card>
      )}
      <p className="text-xs text-muted-foreground">NPC thích ở khu đông đúc: càng nhiều công trình xung quanh, càng nhiều người thuê và giá đất càng cao. 1 ngày trong game = 1 phút thật, có ngày, đêm và thời tiết.</p>
    </>
  );
}
const BuildingKeys = Object.keys(BUILDINGS) as BuildingType[];

function JobPanel({ me, quests, run }: {
  me: { job: string | null; quest_id: string | null; quest_ends_at: string | null; quests_done: number; province: number };
  quests: { id: string; job: string; npc: string; npc_icon: string; title: string; duration_sec: number; reward: number }[]; run: Run;
}) {
  useTick();
  const economy = useEconomySummary();
  const mult = Number(economy.data?.policy.wage_multiplier ?? 1.3) * (PROVINCES[me.province]?.wage ?? 1);
  const mine = quests.filter((q) => q.job === me.job);
  const active = quests.find((q) => q.id === me.quest_id);
  const left = me.quest_ends_at ? Math.max(0, Math.ceil((new Date(me.quest_ends_at).getTime() - Date.now()) / 1000)) : 0;
  return (
    <>
      <p className="text-xs text-primary">Trợ lương ×{mult.toFixed(2)} · ca đầu mỗi ngày có thưởng chăm chỉ. Thuế chỉ tính trên lãi theo ngày Việt Nam, dưới 10 triệu được miễn.</p>
      {active && (
        <Card title="⏳ Đang làm nhiệm vụ">
          <p>{active.npc_icon} {active.npc}: {active.title}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${100 - (left / active.duration_sec) * 100}%` }} /></div>
          <Btn disabled={left > 0} onClick={() => { if (window.confirm("Nhận lương: thuế chỉ tính trên phần lãi, theo bậc ngày Việt Nam 0–9%; người mới và lãi dưới 10 triệu được miễn. Xác nhận nhận lương?")) void run(() => supabase.rpc("claim_quest"), "Đã nhận thưởng!"); }}>{left > 0 ? `Còn ${left} giây` : "Nhận thưởng"} <span>Từ {vnd(active.reward * mult)}</span></Btn>
        </Card>
      )}
      <Card title={me.job ? `Nhiệm vụ cho ${JOBS[me.job as Job].name}` : "Chọn nghề để nhận nhiệm vụ"}>
        {mine.map((q) => (
          <div key={q.id} className="rounded-xl border-2 bg-card p-2">
            <p className="font-bold">{q.npc_icon} {q.npc}</p>
            <p className="text-muted-foreground">“{q.title}” · {q.duration_sec}s</p>
            <div className="mt-1"><Btn variant="soft" disabled={!!active} onClick={() => run(() => supabase.rpc("start_quest", { _quest: q.id }), "Đã nhận việc")}>Nhận việc <span>Từ +{vnd(q.reward * mult)}</span></Btn></div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Đã hoàn thành {me.quests_done} nhiệm vụ</p>
      </Card>
      <Card title="Đổi nghề">
        <p className="text-xs text-muted-foreground">{me.job ? `Phí đổi nghề ${vnd(JOB_CHANGE_COST)}` : "Chọn nghề miễn phí"}</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(JOBS) as Job[]).map((j) => (
            <button key={j} disabled={j === me.job} onClick={() => run(() => supabase.rpc("choose_job", { _job: j }), `Bạn giờ là ${JOBS[j].name}`)}
              className={`rounded-xl border-2 p-2 text-left ${j === me.job ? "border-primary bg-secondary" : "bg-card"}`}>
              <div>{JOBS[j].icon} <b>{JOBS[j].name}</b></div><div className="text-xs text-muted-foreground">{JOBS[j].desc}</div>
            </button>
          ))}
        </div>
      </Card>
    </>
  );
}

function BankPanel({ plots, myPlots, savings, loans, run }: {
  plots: Plot[]; myPlots: Plot[]; savings: number; loans: { id: string; principal: number; balance: number }[]; run: Run;
}) {
  const [amt, setAmt] = useState("");
  const [loanAmt, setLoanAmt] = useState("");
  const [pick, setPick] = useState<number[]>([]);
  const free = myPlots.filter((p) => !p.loan_id);
  const limit = Math.floor(pick.reduce((a, id) => { const q = plots.find((x) => x.id === id); return a + (q ? plotValue(plots, q) : 0); }, 0) * LOAN_LTV);
  return (
    <>
      <Card title="💰 Gửi tiết kiệm · 5%/năm">
        <p>Số dư: <b>{vnd(savings)}</b></p>
        <MoneyInput value={amt} onChange={setAmt} />
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => run(() => supabase.rpc("bank_action", { _action: "deposit", _amount: Number(amt) }), "Đã gửi tiết kiệm")}>Gửi</Btn>
          <Btn variant="soft" onClick={() => run(() => supabase.rpc("bank_action", { _action: "withdraw", _amount: Number(amt) }), "Đã rút")}>Rút</Btn>
        </div>
      </Card>
      <Card title="🏠 Vay thế chấp · 9%/năm">
        <p className="text-xs text-muted-foreground">Chọn đất thế chấp. Vay tối đa 60% giá trị. Nợ vượt giá trị đất thì ngân hàng tịch thu.</p>
        {free.length === 0 && <p className="text-muted-foreground">Không còn đất để thế chấp.</p>}
        <div className="flex flex-wrap gap-1">
          {free.map((p) => (
            <button key={p.id} onClick={() => setPick((s) => s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id])}
              className={`rounded-lg border-2 px-2 py-1 text-xs ${pick.includes(p.id) ? "border-primary bg-secondary" : "bg-card"}`}>
              #{p.id} Home Town {p.building ? BUILDINGS[p.building].icon : ""} {vnd(plotValue(plots, p))}
            </button>
          ))}
        </div>
        <p>Hạn mức: <b>{vnd(limit)}</b></p>
        <MoneyInput value={loanAmt} onChange={setLoanAmt} />
        <Btn disabled={!pick.length} onClick={async () => { if (await run(() => supabase.rpc("bank_action", { _action: "borrow", _amount: Number(loanAmt), _plots: pick }), "Giải ngân thành công")) setPick([]); }}>Vay</Btn>
      </Card>
      {loans.map((l) => (
        <Card key={l.id} title={`Khoản vay ${vnd(l.principal)}`}>
          <p>Dư nợ hiện tại: <b className="text-destructive">{vnd(Number(l.balance))}</b></p>
          <Btn onClick={() => run(() => supabase.rpc("bank_action", { _action: "repay", _amount: Math.ceil(Number(l.balance)), _loan: l.id }), "Đã tất toán")}>Tất toán <span>{vnd(Math.ceil(Number(l.balance)))}</span></Btn>
        </Card>
      ))}
    </>
  );
}

function RankPanel({ plots, profiles, me, onView }: { plots: Plot[]; profiles: { id: string; username: string; coins: number; savings: number; title?: string | null }[]; me: string; onView: (id: string) => void }) {
  const rows = profiles.map((p) => ({
    ...p,
    worth: Number(p.coins) + Number(p.savings) + plots.filter((x) => x.owner_id === p.id).reduce((a, x) => a + plotValue(plots, x), 0),
    lands: plots.filter((x) => x.owner_id === p.id).length,
  })).sort((a, b) => b.worth - a.worth).slice(0, 20);
  return (
    <Card title="🏆 Bảng xếp hạng tài sản">
      {rows.map((r, i) => (
        <button key={r.id} onClick={() => onView(r.id)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left ${r.id === me ? "bg-accent text-accent-foreground" : "bg-card"}`}>
          <span className="min-w-0 truncate"><b>{i + 1}.</b> {r.username} <span className="text-xs opacity-70">· {r.lands} ô · {titleLabel(r.title) ?? titleOf(r.worth)}</span></span>
          <b className="shrink-0">{vnd(r.worth)}</b>
        </button>
      ))}
    </Card>
  );
}

function ClockBadge() {
  useTick(5000);
  const hour = gameHour();
  return <span className="rounded-full bg-secondary px-2 py-0.5">{String(Math.floor(hour)).padStart(2, "0")}:{String(Math.floor((hour % 1) * 60)).padStart(2, "0")} {WEATHER[weatherAt()]}</span>;
}

function ClockStat({ place }: { place: string }) {
  useTick(5000);
  const hour = gameHour();
  return <Stat label={place} value={`${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")} ${WEATHER[weatherAt()]}`} />;
}

function JailBanner({ until }: { until: string }) {
  useTick();
  const left = new Date(until).getTime() - Date.now();
  if (left <= 0) return null;
  return (
    <div className="absolute inset-x-3 top-1/3 z-20 rounded-2xl bg-foreground/85 p-4 text-center text-background">
      <p className="text-2xl font-extrabold">🚔 Bạn đang bị tạm giam</p>
      <p className="text-sm">Còn {Math.ceil(left / 60000)} phút (3 ngày trong game). Không thể tiêu tiền, nhận việc hay chuyển khu.</p>
    </div>
  );
}

function Stat({ label, value, hl, className = "" }: { label: string; value: string; hl?: boolean; className?: string }) {
  return (
    <div className={`rounded-lg border-2 px-2 py-0.5 shadow-card sm:px-3 sm:py-1 ${hl ? "bg-accent text-accent-foreground" : "bg-card/95"} ${className}`}>
      <div className="text-[9px] uppercase tracking-wide opacity-70 sm:text-[10px]">{label}</div>
      <div className="font-display text-sm font-extrabold leading-tight sm:text-lg">{value}</div>
    </div>
  );
}

function ConcertBar({ title, where, song }: { title: string; where: string; song: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className="absolute left-1/2 top-14 z-10 flex max-w-[92%] -translate-x-1/2 items-center gap-2 truncate rounded-full bg-destructive px-3 py-1 text-xs font-bold text-destructive-foreground shadow-tile">
      🎶 {title} · {where}
      <button className="rounded-full bg-background/20 px-2" onClick={() => setOn((v) => !v)}>{on ? "🔇 Tắt" : "🔊 Nghe"}</button>
      {on && <audio src={song} autoPlay loop />}
    </div>
  );
}

function ThiefPanel({ me, province, profiles, run }: { me: string; province: number; profiles: { id: string; username: string; coins: number; province: number; approved: boolean }[]; run: Run }) {
  const targets = profiles.filter((p) => p.id !== me && p.province === province && p.approved && Number(p.coins) >= 1_000_000);
  return (
    <Card title="🥷 Ra tay (nghề Ăn trộm)">
      <p className="text-xs text-muted-foreground">Trộm 1–5% tiền mặt (tối đa 20 triệu) của người cùng tỉnh. Mỗi 5 phút một lần, tối đa 10 lần/ngày, chỉ lấy tiền mặt. Bị bắt: giam 5 phút, phạt gấp 5 lần số định trộm (2 phần bồi thường nạn nhân, 3 phần vào kho bạc); thiếu tiền thì trừ tiết kiệm rồi tịch thu đất. Có tiền trộm mà giàu trên 10 tỷ sẽ bị nhà nước kiểm tra, tịch thu gấp đôi.</p>
      {targets.length === 0 && <p className="text-muted-foreground">Không có ai đáng trộm quanh đây.</p>}
      {targets.map((t) => (
        <Btn key={t.id} variant="danger" onClick={async () => {
          const r = (await run(() => supabase.rpc("steal", { _target: t.id }))) as { ok: boolean; amount?: number; fine?: number } | null;
          if (r) r.ok ? toast.success(`Trót lọt! Lấy được ${vnd(r.amount ?? 0)}`) : toast.error(`🚔 Bị công an bắt! Phạt ${vnd(r.fine ?? 0)}, giam 5 phút.`);
        }}>Trộm của {t.username} <span>{vnd(Number(t.coins))}</span></Btn>
      ))}
    </Card>
  );
}
