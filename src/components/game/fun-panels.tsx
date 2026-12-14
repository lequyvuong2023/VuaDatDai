import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ACHIEVEMENTS, WHEEL, titleLabel } from "@/lib/achievements";
import { JOBS, plotValue, titleOf, vnd, type Job, type Plot } from "@/lib/game";
import { PROVINCES } from "@/lib/provinces";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, Card, MoneyInput, type Run } from "./ui";
import { PERMANENT_TITLE_KEYS, LIVE_TITLES } from "@/lib/live-titles";
import { LiveTitlePanel } from "./live-titles";
import { TitleBadge } from "./nameplate";
import { WeeklyTitlePanel } from "./weekly-titles";
import { Button } from "@/components/ui/button";

type Quest = { key: string; label: string; kind: "day" | "week"; goal: number; reward: number; progress: number; claimed: boolean };
const errMsg = (e: unknown) => (e as { message?: string })?.message ?? "Có lỗi xảy ra";

export function useAchievements(uid: string | null) {
  return useQuery({ queryKey: ["achievements", uid], enabled: !!uid, refetchInterval: 30000, queryFn: async () => {
    if (!uid) return [];
    const { data, error } = await supabase.rpc("g_achievements", { _user: uid }); if (error) throw error; return (data ?? []) as string[];
  } });
}

// Daily/weekly quests, lucky wheel and equippable achievement titles.
export function FunPanel({ me, title, lastSpin, run }: { me: string; title: string | null; lastSpin: string | null; run: Run }) {
  const qc = useQueryClient();
  const quests = useQuery({ queryKey: ["questBoard"], queryFn: async () => { const { data } = await supabase.rpc("quest_board"); return (data ?? []) as unknown as Quest[]; } });
  const [spinning, setSpinning] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const spun = lastSpin === today;
  async function spin() {
    setSpinning(true);
    const { data, error } = await supabase.rpc("spin_wheel");
    if (error) { toast.error(errMsg(error)); setSpinning(false); return; }
    const r = data as { slot: number; prize: number };
    // brief visual spin before showing the prize
    let i = 0; const iv = setInterval(() => { setSlot(i++ % WHEEL.length); }, 80);
    setTimeout(() => { clearInterval(iv); setSlot(r.slot); setSpinning(false); qc.invalidateQueries({ queryKey: ["profiles"] });
      r.prize > 0 ? toast.success(`🎉 Trúng ${vnd(r.prize)}!`) : toast.info(WHEEL[r.slot] ? "Kho bạc tạm cạn, mai quay lại nhé" : "Chúc may mắn lần sau!"); }, 1600);
  }
  return (
    <>
      <LiveTitlePanel me={me} />
      <WeeklyTitlePanel me={me} />
      <Card title="🎡 Vòng quay may mắn · mỗi ngày 1 lần">
        <div className="grid grid-cols-3 gap-2">
          {WHEEL.map((p, i) => <div key={i} className={`rounded-lg border-2 p-2 text-center text-sm font-bold transition ${slot === i ? "scale-105 border-primary bg-accent text-accent-foreground" : "bg-card"}`}>{p ? vnd(p) : "Trượt"}</div>)}
        </div>
        <Btn disabled={spun || spinning} onClick={spin}>{spinning ? "Đang quay…" : spun ? "Hôm nay đã quay" : "Quay ngay"}</Btn>
        <p className="text-xs text-muted-foreground">Phần thưởng lấy từ kho bạc nhà nước.</p>
      </Card>
      <Card title="📅 Nhiệm vụ ngày & tuần">
        {(quests.data ?? []).map((q) => (
          <div key={q.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border-2 bg-card p-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{q.kind === "day" ? "Ngày" : "Tuần"} · {q.label}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(q.progress / q.goal) * 100}%` }} /></div>
              <p className="text-xs text-muted-foreground">{q.progress}/{q.goal} · thưởng {vnd(q.reward)}</p>
            </div>
            <button disabled={q.claimed || q.progress < q.goal} onClick={async () => { if (await run(() => supabase.rpc("claim_reward", { _key: q.key }), "Đã nhận thưởng")) qc.invalidateQueries({ queryKey: ["questBoard"] }); }}
              className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-40">{q.claimed ? "Đã nhận" : "Nhận"}</button>
          </div>
        ))}
      </Card>
      <TitleCloset me={me} title={title} run={run} />
    </>
  );
}

export function TitleCloset({ me, title, run }: { me: string; title: string | null; run: Run }) {
  const ach = useAchievements(me);
  return (
      <Card title="🏅 Tủ Danh hiệu · chọn để đeo">
        <p className="text-xs text-muted-foreground">Đang đeo: <b>{titleLabel(title) ?? "Không"}</b></p>
        {ach.isError && <p role="alert" className="text-destructive">Chưa tải được quyền danh hiệu. Hãy mở lại tủ.</p>}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Object.entries(ACHIEVEMENTS).filter(([k]) => LIVE_TITLES[k] || PERMANENT_TITLE_KEYS.has(k) || ["can_thu","can_thu_huyen_thoai","dai_gia","chu_nha_dinh_cao","cao_thu_sam"].includes(k)).map(([k, a]) => {
            const got = (ach.data ?? []).includes(k);
            return (
              <button key={k} aria-label={a.name} disabled={!got} onClick={() => run(() => supabase.rpc("equip_title", { _key: (title === k ? null : k) as string }), title === k ? "Đã tháo danh hiệu" : "Đã đeo danh hiệu")}
                className={`rounded-lg border-2 p-2 text-left text-xs ${title === k ? "border-primary bg-secondary" : "bg-card"} ${got ? "" : "opacity-50"}`}>
                <div className="flex min-h-14 justify-center"><TitleBadge title={`${a.icon} ${a.name}`} /></div><p className="text-xs font-semibold">{LIVE_TITLES[k] ? "Top tạm thời" : PERMANENT_TITLE_KEYS.has(k) ? "Thành tựu · giữ vĩnh viễn" : "Danh hiệu tuần"}</p><p className="text-muted-foreground">{got ? (title === k ? "Đang đeo · bấm để tháo" : "Bấm để đeo") : `🔒 ${a.how}`}</p>
              </button>
            );
          })}
        </div>
      </Card>
  );
}

type Profile = { id: string; username: string; coins: number; savings: number; job: string | null; province: number; player_code: number | null; title?: string | null; quests_done: number };

export function ProfileDialog({ id, profiles, plots, onClose,onInteract }: { id: string | null; profiles: Profile[]; plots: Plot[]; onClose: () => void;onInteract?:(id:string)=>void }) {
  const p = profiles.find((x) => x.id === id);
  const ach = useAchievements(id);
  const lands = plots.filter((x) => x.owner_id === id);
  const worth = p ? Number(p.coins) + Number(p.savings) + lands.reduce((a, x) => a + plotValue(plots, x), 0) : 0;
  return (
    <Dialog open={!!p} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        {p && <>
          <DialogHeader><DialogTitle>{p.username}</DialogTitle></DialogHeader>
          {onInteract&&<Button variant="outline" onClick={()=>onInteract(p.id)}>🤝 Tương tác với {p.username}</Button>}
          {titleLabel(p.title) && <p className="w-fit rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{titleLabel(p.title)}</p>}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <p>ID: <b>#{p.player_code}</b></p><p>📍 {PROVINCES[p.province]?.name}</p>
            <p>{p.job ? `${JOBS[p.job as Job]?.icon ?? ""} ${JOBS[p.job as Job]?.name ?? p.job}` : "Chưa có nghề"}</p><p>🏠 {lands.length} ô đất</p>
            <p className="col-span-2">Tài sản ước tính: <b>{vnd(worth)}</b> · {titleOf(worth)}</p>
            <p className="col-span-2">Nhiệm vụ đã làm: {p.quests_done}</p>
          </div>
          <div>
            <p className="mb-1 text-sm font-bold">Thành tựu</p>
            <div className="flex flex-wrap gap-1">{(ach.data ?? []).length === 0 && <span className="text-xs text-muted-foreground">Chưa có</span>}
              {(ach.data ?? []).map((k) => <span key={k} className="rounded-md border px-2 py-0.5 text-xs">{titleLabel(k)}</span>)}</div>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  );
}

export function GambleRank({ me, onView }: { me: string; onView: (id: string) => void }) {
  const rows = useQuery({ queryKey: ["gambleRank"], queryFn: async () => (await supabase.rpc("gamble_leaderboard")).data ?? [] });
  return (
    <Card title="🎲 Cao thủ cờ bạc tuần này">
      {(rows.data ?? []).length === 0 && <p className="text-muted-foreground">Tuần này chưa ai đặt cược.</p>}
      {(rows.data ?? []).map((r, i) => (
        <button key={r.user_id} onClick={() => onView(r.user_id)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left ${r.user_id === me ? "bg-accent text-accent-foreground" : "bg-card"}`}>
          <span className="min-w-0 truncate"><b>{i + 1}.</b> {r.username} <span className="text-xs opacity-70">{titleLabel(r.title) ?? ""} · {r.bets} cược</span></span>
          <b className={Number(r.net) >= 0 ? "" : "text-destructive"}>{Number(r.net) >= 0 ? "+" : ""}{vnd(Number(r.net))}</b>
        </button>
      ))}
    </Card>
  );
}

type Auction = { id: string; plot_id: number; seller_id: string; start_price: number; step: number; current_bid: number | null; leader_id: string | null; ends_at: string; status: string };

// Live land auctions: countdown, leader, bidding; any client settles a finished auction (idempotent on the server).
export function AuctionPanel({ me, profiles, run }: { me: string; profiles: { id: string; username: string }[]; run: Run }) {
  const qc = useQueryClient();
  const [, tick] = useState(0);
  const [bid, setBid] = useState<Record<string, string>>({});
  const list = useQuery({ queryKey: ["auctions"], queryFn: async () => ((await supabase.from("land_auctions").select("*").eq("status", "open").order("ends_at")).data ?? []) as Auction[] });
  useEffect(() => {
    const ch = supabase.channel(`auctions-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "land_auctions" }, () => { qc.invalidateQueries({ queryKey: ["auctions"] }); qc.invalidateQueries({ queryKey: ["profiles"] }); qc.invalidateQueries({ queryKey: ["ownedPlots"] }); qc.invalidateQueries({ queryKey: ["plots"] }); }).subscribe();
    const iv = setInterval(() => tick((n) => n + 1), 1000);
    return () => { clearInterval(iv); void supabase.removeChannel(ch); };
  }, [qc]);
  useEffect(() => {
    for (const a of list.data ?? []) if (Date.parse(a.ends_at) <= Date.now()) void supabase.rpc("auction_settle", { _id: a.id }).then(() => qc.invalidateQueries({ queryKey: ["auctions"] }));
  });
  const name = (id: string | null) => profiles.find((p) => p.id === id)?.username ?? "?";
  const open = list.data ?? [];
  return (
    <Card title="🔨 Phiên đấu giá đất">
      {open.length === 0 && <p className="text-muted-foreground">Chưa có phiên nào. Chọn ô đất của bạn để mở phiên.</p>}
      {open.map((a) => {
        const left = Math.max(0, Math.ceil((Date.parse(a.ends_at) - Date.now()) / 1000));
        const min = a.current_bid ? Number(a.current_bid) + Number(a.step) : Number(a.start_price);
        return (
          <div key={a.id} className="space-y-2 rounded-lg border-2 bg-card p-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <b className="min-w-0 truncate">Ô #{(a.plot_id % 100) + 1} · {PROVINCES[Math.floor(a.plot_id / 100)]?.name}</b>
              <span className={`shrink-0 rounded-md px-2 font-mono font-bold ${left <= 30 ? "bg-destructive text-destructive-foreground" : "bg-muted"}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
            </div>
            <p className="text-xs text-muted-foreground">Người bán {name(a.seller_id)} · khởi điểm {vnd(Number(a.start_price))} · bước {vnd(Number(a.step))}</p>
            <p>Dẫn đầu: <b>{a.leader_id ? `${name(a.leader_id)}${a.leader_id === me ? " (bạn)" : ""} · ${vnd(Number(a.current_bid))}` : "chưa có"}</b></p>
            {a.seller_id === me ? (!a.leader_id && <Btn variant="soft" onClick={() => run(() => supabase.rpc("auction_cancel", { _id: a.id }), "Đã hủy phiên")}>Hủy phiên</Btn>)
              : left > 0 && a.leader_id !== me && <>
                <MoneyInput value={bid[a.id] ?? String(min)} onChange={(v) => setBid((b) => ({ ...b, [a.id]: v }))} />
                <Btn onClick={() => run(() => supabase.rpc("auction_bid", { _id: a.id, _amount: Number(bid[a.id] ?? min) }), "Đã trả giá")}>Trả giá <span>tối thiểu {vnd(min)}</span></Btn>
              </>}
          </div>
        );
      })}
      <p className="text-xs text-muted-foreground">Tiền trả giá được giữ lại, bị vượt giá thì hoàn ngay. Trả giá trong 30 giây cuối gia hạn thêm 30 giây. Người bán chỉ nộp thuế lũy tiến trên phần lãi, không tính vốn.</p>
    </Card>
  );
}

type Offer = { id: string; plot_id: number; from_id: string; to_id: string; price: number; status: string };
export function OffersCard({ me, profiles, run }: { me: string; profiles: { id: string; username: string }[]; run: Run }) {
  const offers = useQuery({ queryKey: ["offers", me], refetchInterval: 10000, queryFn: async () => ((await supabase.from("land_offers").select("*").eq("status", "pending")).data ?? []) as Offer[] });
  const name = (id: string) => profiles.find((p) => p.id === id)?.username ?? "?";
  const list = offers.data ?? [];
  if (!list.length) return null;
  return (
    <Card title="🤝 Đề nghị chuyển nhượng đất">
      {list.map((o) => (
        <div key={o.id} className="space-y-2 rounded-lg border-2 bg-card p-2 text-sm">
          <p>{o.to_id === me ? `${name(o.from_id)} muốn ${Number(o.price) ? "bán" : "tặng"} bạn` : `Bạn đề nghị ${name(o.to_id)}`} ô #{(o.plot_id % 100) + 1} ({PROVINCES[Math.floor(o.plot_id / 100)]?.name}) · <b>{Number(o.price) ? vnd(Number(o.price)) : "miễn phí"}</b></p>
          {o.to_id === me ? <div className="grid grid-cols-2 gap-2">
            <Btn onClick={() => { if (window.confirm(`Xác nhận nhận ô đất với giá ${vnd(Number(o.price))} (+0,5% trước bạ)?`)) void run(() => supabase.rpc("offer_respond", { _id: o.id, _accept: true }), "Đã nhận đất"); }}>Đồng ý</Btn>
            <Btn variant="soft" onClick={() => run(() => supabase.rpc("offer_respond", { _id: o.id, _accept: false }), "Đã từ chối")}>Từ chối</Btn>
          </div> : <Btn variant="soft" onClick={() => run(() => supabase.rpc("offer_respond", { _id: o.id, _accept: false }), "Đã hủy đề nghị")}>Hủy đề nghị</Btn>}
        </div>
      ))}
    </Card>
  );
}

// Seller tools on a selected owned plot: open an auction or offer it to a player by ID.
export function SellPlotTools({ plotId, run }: { plotId: number; run: Run }) {
  const [start, setStart] = useState("50000000");
  const [step, setStep] = useState("1000000");
  const [mins, setMins] = useState(5);
  const [code, setCode] = useState("");
  const [price, setPrice] = useState("");
  return (
    <div className="space-y-2 rounded-lg border-2 border-dashed p-2">
      <p className="font-bold">🔨 Mở đấu giá</p>
      <MoneyInput value={start} onChange={setStart} placeholder="Giá khởi điểm" />
      <MoneyInput value={step} onChange={setStep} placeholder="Bước giá" />
      <label className="flex items-center gap-2 text-xs">Thời gian
        <select value={mins} onChange={(e) => setMins(Number(e.target.value))} className="h-9 rounded-lg border bg-card px-2">{[2, 5, 10, 30, 60].map((m) => <option key={m} value={m}>{m} phút</option>)}</select>
      </label>
      <Btn onClick={() => run(() => supabase.rpc("auction_create", { _plot: plotId, _start: Number(start), _step: Number(step), _minutes: mins }), "Đã mở phiên đấu giá")}>Mở phiên</Btn>
      <p className="pt-2 font-bold">🤝 Chuyển nhượng cho người chơi</p>
      <input inputMode="numeric" aria-label="ID người nhận" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="ID người nhận (#)" className="h-10 w-full rounded-lg border bg-card px-3 text-sm" />
      <MoneyInput value={price} onChange={setPrice} placeholder="Giá bán (0 = tặng)" />
      <Btn variant="soft" disabled={!code} onClick={() => { if (window.confirm("Gửi đề nghị chuyển nhượng? Người nhận phải đồng ý mới đổi chủ.")) void run(() => supabase.rpc("offer_create", { _plot: plotId, _code: Number(code), _price: Number(price || 0) }), "Đã gửi đề nghị"); }}>Gửi đề nghị</Btn>
    </div>
  );
}
