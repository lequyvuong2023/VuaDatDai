import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Btn, Card, MoneyInput, type Run } from "@/components/game/ui";
import { AdminPanel, SchoolPanel, TransferCard } from "@/components/game/extra-panels";
import { CompanyPanel, MapPanel, ShopPanel, TreasuryPanel } from "@/components/game/world-panels";
import { GameHub } from "@/components/game/game-hub";
import { Button } from "@/components/ui/button";
import { useTableDriver } from "@/hooks/use-table-driver";
import { Chat } from "@/components/game/chat";
import { PROVINCES } from "@/lib/provinces";
import song1 from "@/assets/songs/song1.mp3.asset.json";
import song2 from "@/assets/songs/song2.mp3.asset.json";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useGameData } from "@/hooks/use-game-data";
import {
  BUILDINGS, JOBS, JOB_CHANGE_COST, LOAN_LTV, TERRAINS, gameHour, weatherAt, buildCost, constructionIndex, landPrice, marketIndex,
  occupancy, plotValue, rentBase, setMarketBase, titleOf, vnd, type BuildingType, type Job, type Plot,
} from "@/lib/game";

const City3D = lazy(() => import("@/components/game/City3D"));

export const Route = createFileRoute("/_authenticated/play")({
  head: () => ({
    meta: [
      { title: "Thành phố — Đế Chế Đất Vàng" },
      { name: "description", content: "Chơi Đế Chế Đất Vàng: quản lý đất, nghề, ngân hàng và đầu tư." },
      { property: "og:title", content: "Thành phố — Đế Chế Đất Vàng" },
      { property: "og:description", content: "Thành phố 3D online của bạn." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Play,
});

type Tab = "land" | "map" | "job" | "company" | "school" | "bank" | "shop" | "cards" | "treasury" | "rank" | "admin";
const TABS: [Tab, string][] = [["land", "🏙️ Đất"], ["cards", "🎮 Trò chơi"], ["map", "🌏 Bản đồ"], ["job", "💼 Nghề"], ["company", "🏢 Công ty"], ["school", "🎓 Học"], ["bank", "🏦 Ngân hàng"], ["shop", "🛍️ Shop"], ["treasury", "🏛️ Kho bạc"], ["rank", "🏆 Hạng"]];
const SONGS = [song1.url, song2.url];
const OUTFIT_COLOR: Record<string, string> = { ao_thun: "#f4f4f4", ao_ba_ba: "#8b5a2b", hoodie: "#3b4a6b", dong_phuc: "#2fa84f", ao_dai: "#c8102e", vest: "#1c1c1c" };
const PANTS_COLOR: Record<string, string> = { quan_jean: "#2c4a7a", quan_kaki: "#b59a6a", quan_au: "#1c1c1c", vay: "#c8102e" };
const SHOES_COLOR: Record<string, string> = { dep_to_ong: "#4a90d9", giay_the_thao: "#f4f4f4", giay_da: "#5a3418", cao_got: "#c8102e" };
const VEHICLE_SPEED: Record<string, number> = { xe_dap: 1.4, xe_may: 2, xe_ga: 2.2, o_to: 3, sieu_xe: 4 };
const WEATHER = { sun: "☀️ Nắng", cloud: "☁️ Nhiều mây", rain: "🌧️ Mưa" } as const;

function errMsg(e: unknown) { return (e as { message?: string })?.message ?? "Có lỗi xảy ra"; }

function Play() {
  const { userId: me } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const d = useGameData(me);
  useTableDriver();
  const [tab, setTab] = useState<Tab>("land");
  const [sel, setSel] = useState<number | null>(null);
  const [, setNow] = useState(0);
  const [bubbles, setBubbles] = useState<Record<string, string>>({});
  const onBubbles = useCallback((b: Record<string, string>) => setBubbles((old) => JSON.stringify(old) === JSON.stringify(b) ? old : b), []);
  useEffect(() => {
    const t = setInterval(async () => {
      const { data } = await supabase.rpc("state_audit");
      const r = data as { result: string; amount: number } | null;
      if (r?.result === "caught") toast.error(`🚨 Nhà nước kiểm tra: phát hiện tiền trộm! Tịch thu ${vnd(r.amount)} và tạm giam 3 ngày.`, { duration: 10000 });
      else if (r?.result === "clean") toast.info(`🏛️ Nhà nước kiểm tra tài sản trên 10 tỷ: hợp pháp. Thuế tài sản ${vnd(r.amount)}.`, { duration: 8000 });
    }, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { const t = setInterval(() => setNow((n) => n + 1), 1000); return () => clearInterval(t); }, []);

  const plots = d.plots.data ?? [];
  const owned = d.ownedPlots.data ?? [];
  const profiles = d.profiles.data ?? [];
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

  if (!meP || !d.plots.data) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Đang vào thành phố…</div>;

  if (meP.banned) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-3xl font-extrabold text-destructive">🚫 Tài khoản đã bị khóa</h1>
      <p className="text-muted-foreground">Tài khoản của bạn đã bị quản trị viên khóa.</p>
      <button onClick={signOut} className="underline">Đăng xuất</button>
    </div>
  );

  if (!meP.approved && !isAdmin) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-3xl font-extrabold text-primary">⏳ Đang chờ duyệt</h1>
      <p className="max-w-md text-muted-foreground">Tài khoản <b>{meP.username}</b> (ID #{meP.player_code}) đã được tạo. Quản trị viên sẽ duyệt để bạn vào thành phố. Trang này tự cập nhật.</p>
      <button onClick={signOut} className="underline">Đăng xuất</button>
    </div>
  );

  const myPlots = owned.filter((p) => p.owner_id === me);
  const worth = Number(meP.coins) + Number(meP.savings) + myPlots.reduce((a, p) => a + plotValue(owned, p), 0);
  const province = meP.province;
  const concert = (d.events.data ?? []).find((e) => e.kind === "concert" && new Date(e.ends_at).getTime() > Date.now());
  const towers = [...owned.filter((p) => p.building === "tower" && p.owner_id === me),
    ...owned.filter((p) => p.building === "tower" && (d.rentals.data ?? []).some((r) => r.plot_id === p.id && r.tenant_id === me))];
  const hour = gameHour();
  const avatar = { id: me, name: meP.username, color: OUTFIT_COLOR[meP.outfit ?? ""] ?? "#d94b3d", pants: PANTS_COLOR[meP.pants ?? ""] ?? "#3b4a6b",
    shoes: SHOES_COLOR[meP.shoes ?? ""] ?? "#2a2a2a", jewelry: meP.jewelry, vehicle: meP.vehicle, speed: VEHICLE_SPEED[meP.vehicle ?? ""] ?? 1 };

  return (
    <main className="flex min-h-svh min-w-0 flex-col lg:h-svh lg:overflow-hidden lg:flex-row">
      <section className="relative h-[42svh] min-h-[300px] shrink-0 lg:h-auto lg:min-w-0 lg:flex-1">
        <Suspense fallback={<div className="flex h-full items-center justify-center bg-sky">Đang dựng thành phố…</div>}>
          <City3D plots={plots} me={me} selected={sel} onSelect={(id) => { setSel(id); setTab("land"); }}
            decor={d.decor.data ?? []} avatar={avatar} province={province} concert={!!concert && concert.province === province} bubbles={bubbles} />
        </Suspense>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
          <Stat label="Tiền mặt" value={vnd(Number(meP.coins))} hl />
          <Stat label="Tài sản" value={vnd(worth)} />
          <Stat label="Danh hiệu" value={titleOf(worth)} />
          <Stat label={PROVINCES[province]?.name ?? ""} value={`${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")} ${WEATHER[weatherAt()]}`} />
        </div>
        {concert && <ConcertBar title={concert.title} where={PROVINCES[concert.province ?? 0]?.name ?? ""} song={SONGS[concert.song ?? 0] ?? SONGS[0]!} />}
        {meP.jail_until && new Date(meP.jail_until).getTime() > Date.now() && (
          <div className="absolute inset-x-3 top-1/3 z-20 rounded-2xl bg-foreground/85 p-4 text-center text-background">
            <p className="text-2xl font-extrabold">🚔 Bạn đang bị tạm giam</p>
            <p className="text-sm">Còn {Math.ceil((new Date(meP.jail_until).getTime() - Date.now()) / 60000)} phút (3 ngày trong game). Không thể tiêu tiền, nhận việc hay đi tỉnh khác.</p>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-card/90 px-3 py-1.5 text-xs shadow-tile">
          Đất <b>{(marketIndex() * 100).toFixed(1)}</b> · Xây <b>{(constructionIndex() * 100).toFixed(1)}</b> · Chạm đất để đi · WASD/mũi tên
        </div>
      </section>

      <aside className="flex min-h-0 w-full min-w-0 shrink-0 flex-col border-l bg-card lg:w-[440px] xl:w-[480px]">
        <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold leading-tight text-primary">Đế Chế Đất Vàng</h1>
            <p className="text-xs text-muted-foreground">{meP.username} · ID #{meP.player_code} · 📍 {PROVINCES[province]?.name} · {meP.job ? `${JOBS[meP.job as Job].icon} ${JOBS[meP.job as Job].name}` : "Chưa có nghề"}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            {isAdmin && <Link to="/admin" className="text-xs font-bold text-primary underline">Trang quản trị</Link>}
            <button onClick={signOut} className="text-xs text-muted-foreground underline">Đăng xuất</button>
          </div>
        </header>
        <nav aria-label="Menu game" className="flex shrink-0 gap-1 overflow-x-auto border-b p-2">
          {[...TABS, ...(isAdmin ? [["admin", "🛡️ Quản trị"] as [Tab, string]] : [])].map(([k, l]) => (
            <Button key={k} variant={tab === k ? "default" : "ghost"} aria-pressed={tab === k} onClick={() => setTab(k)} className="h-9 shrink-0 rounded-lg px-3 text-xs font-bold">{l}</Button>
          ))}
        </nav>
        <Chat province={province} profiles={profiles} onBubbles={onBubbles} />
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
          {tab === "map" && <MapPanel province={province} coins={Number(meP.coins)} run={run} />}
          {tab === "company" && <CompanyPanel me={me} towers={towers} profiles={profiles} demand={(d.market.data?.demand ?? {}) as Record<string, number>} note={d.market.data?.npc_note ?? null} run={run} />}
          {tab === "shop" && <ShopPanel me={meP} myPlots={myPlots} shopIndex={Number(d.market.data?.shop_index ?? 1)} run={run} />}
          {tab === "cards" && <GameHub me={me} profiles={profiles} />}
          {tab === "treasury" && <TreasuryPanel events={d.events.data ?? []} />}
          {tab === "land" && <LandPanel owned={owned} plots={plots} sel={sel} me={me} coins={Number(meP.coins)} profiles={profiles} rentals={d.rentals.data ?? []} run={run} />}
          {tab === "job" && meP.job === "thief" && <ThiefPanel me={me} province={province} profiles={profiles} run={run} />}
          {tab === "job" && <JobPanel me={meP} quests={d.quests.data ?? []} run={run} />}
          {tab === "school" && <SchoolPanel me={meP} run={run} />}
          {tab === "bank" && <TransferCard myCode={meP.player_code} me={me} transfers={d.transfers.data ?? []} profiles={profiles} run={run} />}
          {tab === "bank" && <BankPanel plots={owned} myPlots={myPlots} savings={Number(meP.savings)} loans={d.loans.data ?? []} run={run} />}
          {tab === "admin" && isAdmin && <AdminPanel plots={plots} profiles={profiles} market={d.market.data} run={run} />}
          {tab === "rank" && <RankPanel plots={owned} profiles={profiles} me={me} />}
        </div>
      </aside>
    </main>
  );
}

function LandPanel({ owned, plots, sel, me, coins, profiles, rentals, run }: {
  owned: Plot[]; plots: Plot[]; sel: number | null; me: string; coins: number;
  profiles: { id: string; username: string }[]; rentals: { plot_id: number; tenant_id: string }[]; run: Run;
}) {
  const p = sel !== null ? plots.find((x) => x.id === sel) : undefined;
  const rentPlot = (id: number) => owned.find((x) => x.id === id);
  const myRental = rentals.find((r) => r.tenant_id === me);
  const rentalHere = p ? rentals.find((r) => r.plot_id === p.id) : undefined;
  const name = (id: string | null) => profiles.find((x) => x.id === id)?.username ?? "?";
  const act = (a: string, b?: BuildingType) => run(() => supabase.rpc("game_action", b ? { _action: a, _plot: p!.id, _building: b } : { _action: a, _plot: p!.id }));
  return (
    <>
      {myRental && (
        <Card title="🔑 Nơi bạn đang thuê">
          <p>Ô #{(myRental.plot_id % 100) + 1} ({PROVINCES[Math.floor(myRental.plot_id / 100)]?.name}) của {name(rentPlot(myRental.plot_id)?.owner_id ?? null)} · {rentPlot(myRental.plot_id) ? vnd(rentBase(owned, rentPlot(myRental.plot_id)!)) : ""}/ngày</p>
          <Btn variant="soft" onClick={() => run(() => supabase.rpc("game_action", { _action: "unrent", _plot: 0 }), "Đã trả nhà")}>Trả nhà</Btn>
        </Card>
      )}
      {!p ? <p className="text-muted-foreground">👆 Bấm vào một ô đất trên thành phố. Kéo để xoay, cuộn để phóng to.</p> : (
        <Card title={`Ô #${(p.id % 100) + 1} · ${TERRAINS[p.terrain].name}`}>
          <p>Giá đất thị trường: <b>{vnd(landPrice(plots, p))}</b></p>
          {!p.owner_id && <Btn disabled={coins < landPrice(plots, p) * 1.005} onClick={() => act("buy")}>Mua đất <span>{vnd(landPrice(plots, p) * 1.005)}</span></Btn>}
          {!p.owner_id && <p className="text-xs text-muted-foreground">Đã gồm lệ phí trước bạ 0,5%.</p>}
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
          {p.owner_id === me && (p.loan_id
            ? <p className="text-xs font-bold text-destructive">🔒 Đang thế chấp ngân hàng</p>
            : <Btn variant="danger" onClick={() => act("sell")}>Bán (thuế 2%) <span>{vnd(plotValue(plots, p) * 0.85 * 0.98)}</span></Btn>)}
          {p.owner_id && p.owner_id !== me && p.building && p.building !== "farm" && !rentalHere && !myRental && (
            <Btn onClick={() => run(() => supabase.rpc("game_action", { _action: "rent", _plot: p.id }), "Thuê thành công")}>
              Thuê {p.building === "shop" ? "để kinh doanh" : "để ở (+15% thưởng nhiệm vụ)"} <span>{vnd(rentBase(plots, p))}/ngày</span></Btn>
          )}
        </Card>
      )}
      <p className="text-xs text-muted-foreground">NPC thích ở khu đông đúc: càng nhiều công trình xung quanh, càng nhiều người thuê và giá đất càng cao. 1 ngày trong game = 24 phút thật, có ngày, đêm và thời tiết.</p>
    </>
  );
}
const BuildingKeys = Object.keys(BUILDINGS) as BuildingType[];

function JobPanel({ me, quests, run }: {
  me: { job: string | null; quest_id: string | null; quest_ends_at: string | null; quests_done: number };
  quests: { id: string; job: string; npc: string; npc_icon: string; title: string; duration_sec: number; reward: number }[]; run: Run;
}) {
  const mine = quests.filter((q) => q.job === me.job);
  const active = quests.find((q) => q.id === me.quest_id);
  const left = me.quest_ends_at ? Math.max(0, Math.ceil((new Date(me.quest_ends_at).getTime() - Date.now()) / 1000)) : 0;
  return (
    <>
      {active && (
        <Card title="⏳ Đang làm nhiệm vụ">
          <p>{active.npc_icon} {active.npc}: {active.title}</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${100 - (left / active.duration_sec) * 100}%` }} /></div>
          <Btn disabled={left > 0} onClick={() => run(() => supabase.rpc("claim_quest"), "Đã nhận thưởng!")}>{left > 0 ? `Còn ${left} giây` : "Nhận thưởng"} <span>{vnd(active.reward)}</span></Btn>
        </Card>
      )}
      <Card title={me.job ? `Nhiệm vụ cho ${JOBS[me.job as Job].name}` : "Chọn nghề để nhận nhiệm vụ"}>
        {mine.map((q) => (
          <div key={q.id} className="rounded-xl border-2 bg-card p-2">
            <p className="font-bold">{q.npc_icon} {q.npc}</p>
            <p className="text-muted-foreground">“{q.title}” · {q.duration_sec}s</p>
            <div className="mt-1"><Btn variant="soft" disabled={!!active} onClick={() => run(() => supabase.rpc("start_quest", { _quest: q.id }), "Đã nhận việc")}>Nhận việc <span>+{vnd(q.reward)}</span></Btn></div>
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
              #{(p.id % 100) + 1} {PROVINCES[Math.floor(p.id / 100)]?.name} {p.building ? BUILDINGS[p.building].icon : ""} {vnd(plotValue(plots, p))}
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

function RankPanel({ plots, profiles, me }: { plots: Plot[]; profiles: { id: string; username: string; coins: number; savings: number }[]; me: string }) {
  const rows = profiles.map((p) => ({
    ...p,
    worth: Number(p.coins) + Number(p.savings) + plots.filter((x) => x.owner_id === p.id).reduce((a, x) => a + plotValue(plots, x), 0),
    lands: plots.filter((x) => x.owner_id === p.id).length,
  })).sort((a, b) => b.worth - a.worth).slice(0, 20);
  return (
    <Card title="🏆 Bảng xếp hạng tài sản">
      {rows.map((r, i) => (
        <div key={r.id} className={`flex items-center justify-between rounded-xl px-3 py-2 ${r.id === me ? "bg-accent text-accent-foreground" : "bg-card"}`}>
          <span><b>{i + 1}.</b> {r.username} <span className="text-xs opacity-70">· {r.lands} ô · {titleOf(r.worth)}</span></span>
          <b>{vnd(r.worth)}</b>
        </div>
      ))}
    </Card>
  );
}

function Stat({ label, value, hl }: { label: string; value: string; hl?: boolean }) {
  return (
    <div className={`rounded-xl border-2 px-3 py-1 shadow-card ${hl ? "bg-accent text-accent-foreground" : "bg-card"}`}>
      <div className="text-[10px] uppercase tracking-wide opacity-70">{label}</div>
      <div className="font-display text-lg font-extrabold leading-tight">{value}</div>
    </div>
  );
}

function ConcertBar({ title, where, song }: { title: string; where: string; song: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className="absolute left-1/2 top-16 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-destructive px-4 py-1.5 text-sm font-bold text-destructive-foreground shadow-tile">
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
      <p className="text-xs text-muted-foreground">Trộm 1–5% tiền mặt (tối đa 20 triệu) của người cùng tỉnh. Mỗi 5 phút một lần. Bị bắt: phạt tới 5 triệu và giam 3 ngày game. Có tiền trộm mà giàu trên 10 tỷ sẽ bị nhà nước kiểm tra, tịch thu gấp đôi.</p>
      {targets.length === 0 && <p className="text-muted-foreground">Không có ai đáng trộm quanh đây.</p>}
      {targets.map((t) => (
        <Btn key={t.id} variant="danger" onClick={async () => {
          const r = (await run(() => supabase.rpc("steal", { _target: t.id }))) as { ok: boolean; amount?: number; fine?: number } | null;
          if (r) r.ok ? toast.success(`Trót lọt! Lấy được ${vnd(r.amount ?? 0)}`) : toast.error(`🚔 Bị công an bắt! Phạt ${vnd(r.fine ?? 0)}, giam 3 ngày.`);
        }}>Trộm của {t.username} <span>{vnd(Number(t.coins))}</span></Btn>
      ))}
    </Card>
  );
}
