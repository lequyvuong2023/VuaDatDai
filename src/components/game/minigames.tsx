import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ROUNDS, STOCKS, TAX, roundState, stockPrice, vnd, winningsAfterTax } from "@/lib/game";

type Profile = { id: string; username: string; coins: number };
type Bet = { id: number; user_id: string; pick: string; amount: number; payout: number; settled: boolean };
type Game = keyof typeof ROUNDS;

function useRound(game: Game, round: number) {
  const qc = useQueryClient();
  const bets = useQuery({ queryKey: ["bets", game, round], queryFn: async () => (await supabase.from("round_bets").select("*").eq("game", game).eq("round", round).order("id")).data as Bet[] ?? [] });
  const result = useQuery({ queryKey: ["roundResult", game, round], queryFn: async () => (await supabase.from("game_rounds").select("result").eq("game", game).eq("round", round).maybeSingle()).data?.result as Record<string, unknown> | null ?? null });
  useEffect(() => {
    const ch = supabase.channel(`rb-${game}-${round}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "round_bets", filter: `game=eq.${game}` }, () => qc.invalidateQueries({ queryKey: ["bets", game, round] }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "game_rounds", filter: `game=eq.${game}` }, () => qc.invalidateQueries({ queryKey: ["roundResult", game, round] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [game, round, qc]);
  return { bets: bets.data ?? [], result: result.data };
}

// When betting closes, anyone online settles the round on the server (idempotent).
function useSettle(game: Game, round: number, betting: boolean) {
  const qc = useQueryClient();
  const done = useRef<number>(-1);
  useEffect(() => { supabase.rpc("round_settle", { _game: game, _round: round - 1 }); }, [game]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (betting || done.current === round) return;
    done.current = round;
    supabase.rpc("round_settle", { _game: game, _round: round }).then(() => {
      qc.invalidateQueries({ queryKey: ["roundResult", game, round] });
      setTimeout(() => { qc.invalidateQueries({ queryKey: ["profiles"] }); qc.invalidateQueries({ queryKey: ["bets", game, round] }); }, 500);
    });
  }, [betting, round, game, qc]);
}

function BetList({ bets, profiles, label }: { bets: Bet[]; profiles: Profile[]; label: (p: string) => string }) {
  return (
    <div className="max-h-28 space-y-0.5 overflow-y-auto text-xs">
      {bets.length === 0 && <p className="text-muted-foreground">Chưa ai đặt cửa ván này.</p>}
      {bets.map((b) => {
        const p = profiles.find((x) => x.id === b.user_id);
        return <p key={b.id} className="flex justify-between gap-2"><span className="truncate">🧑 {p?.username ?? "?"} <span className="opacity-60">({vnd(Number(p?.coins ?? 0))})</span> → {label(b.pick)}</span>
          <b className={b.settled ? (b.payout > 0 ? "text-primary" : "text-destructive") : ""}>{b.settled ? (b.payout > 0 ? `+${vnd(b.payout)}` : `-${vnd(b.amount)}`) : vnd(b.amount)}</b></p>;
      })}
    </div>
  );
}

function bet(game: Game, pick: string, amount: number, qc: ReturnType<typeof useQueryClient>) {
  supabase.rpc("round_bet", { _game: game, _pick: pick, _amount: amount }).then(({ error }) => {
    if (error) toast.error(error.message); else { toast.success("Đã đặt cửa"); qc.invalidateQueries({ queryKey: ["profiles"] }); }
  });
}

const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
function TaiXiu({ profiles, amount }: { profiles: Profile[]; amount: number }) {
  const qc = useQueryClient();
  const s = roundState("taixiu");
  const { bets, result } = useRound("taixiu", s.round);
  useSettle("taixiu", s.round, s.betting);
  const reveal = !s.betting && s.phaseT >= 6 && result;
  const sum = (side: string) => bets.filter((b) => b.pick === side).reduce((a, b) => a + Number(b.amount), 0);
  const dice = (result?.["dice"] as number[] | undefined) ?? [];
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><b>Ván #{s.round % 10000}</b><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${s.betting ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>{s.betting ? `Đặt cửa · ${s.left}s` : `Đang lắc · ${s.left}s`}</span></div>
      <div className="flex h-16 items-center justify-center gap-2 rounded-xl bg-muted text-5xl">
        {s.betting ? "🥣" : reveal ? dice.map((d, i) => <span key={i} className="flex h-12 w-12 items-center justify-center rounded-lg bg-linear-to-br from-white to-[#e9e2d3] text-4xl text-[#c8102e] shadow-[inset_0_-3px_0_rgba(0,0,0,.15),0_3px_6px_rgba(0,0,0,.25)]">{DICE[d]}</span>) : <span className="animate-bounce">🎲🎲🎲</span>}
      </div>
      {reveal && <p className="text-center font-bold">Tổng {String(result["sum"])} — {result["result"] === "tai" ? "TÀI" : result["result"] === "xiu" ? "XỈU" : "BỘ BA (nhà cái ăn)"}</p>}
      <div className="grid grid-cols-2 gap-2">
        {(["tai", "xiu"] as const).map((side) => (
          <button key={side} disabled={!s.betting} onClick={() => bet("taixiu", side, amount, qc)}
            className={`rounded-xl py-2 font-bold text-primary-foreground disabled:opacity-40 ${side === "tai" ? "bg-primary" : "bg-destructive"}`}>
            {side === "tai" ? "TÀI 11–17" : "XỈU 4–10"}<br /><span className="text-xs font-normal">{vnd(sum(side))} đã cược</span></button>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">Thắng x2, thực nhận {vnd(winningsAfterTax(amount, 2))} sau thuế {TAX.winnings * 100}%.</p>
      <BetList bets={bets} profiles={profiles} label={(p) => (p === "tai" ? "Tài" : "Xỉu")} />
    </div>
  );
}

const HORSE_COLORS = ["#d94b3d", "#2f6fb0", "#e0b23a", "#3f9a5a", "#8b5cb8"];
function Horses({ profiles, amount }: { profiles: Profile[]; amount: number }) {
  const qc = useQueryClient();
  const s = roundState("horse");
  const { bets, result } = useRound("horse", s.round);
  useSettle("horse", s.round, s.betting);
  const order = (result?.["order"] as number[] | undefined) ?? [];
  const t = s.betting || !order.length ? 0 : Math.min(1, s.phaseT / 25);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><b>Ván #{s.round % 10000}</b><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${s.betting ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>{s.betting ? `Đặt cửa · ${s.left}s` : `Đang đua · ${s.left}s`}</span></div>
      <div className="space-y-1 rounded-xl bg-[#7fb069]/40 p-2">
        {[1, 2, 3, 4, 5].map((h) => {
          const place = order.indexOf(h);
          const wobble = Math.sin(s.phaseT * 3 + h) * 0.03;
          const pos = t === 0 ? 0 : Math.min(1, t * (1 - place * 0.06) + (t < 1 ? wobble : 0));
          return (
            <div key={h} className="relative h-6 rounded bg-background/40">
              <span className="absolute top-0 text-lg transition-all duration-1000" style={{ left: `calc(${pos * 88}%)` }}>🏇</span>
              <span className="absolute right-1 top-0.5 text-xs font-bold" style={{ color: HORSE_COLORS[h - 1] }}>#{h}{t >= 1 ? ` · hạng ${place + 1}` : ""}</span>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((h) => <button key={h} disabled={!s.betting} onClick={() => bet("horse", String(h), amount, qc)} className="rounded-lg border-2 py-1.5 text-sm font-bold disabled:opacity-40" style={{ borderColor: HORSE_COLORS[h - 1] }}>🐎{h}</button>)}
      </div>
      <p className="text-[11px] text-muted-foreground">Ngựa về nhất x4,5, thực nhận {vnd(winningsAfterTax(amount, 4.5))} sau thuế.</p>
      <BetList bets={bets} profiles={profiles} label={(p) => `Ngựa ${p}`} />
    </div>
  );
}

function Stocks({ profiles }: { profiles: Profile[] }) {
  const qc = useQueryClient();
  const [qty, setQty] = useState("10");
  const holdings = useQuery({ queryKey: ["holdings"], queryFn: async () => (await supabase.from("stock_holdings").select("*")).data ?? [] });
  const trades = useQuery({ queryKey: ["stockTrades"], queryFn: async () => (await supabase.from("stock_trades").select("*").order("id", { ascending: false }).limit(12)).data ?? [] });
  useEffect(() => {
    const ch = supabase.channel(`st-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "stock_trades" }, () => qc.invalidateQueries({ queryKey: ["stockTrades"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);
  const trade = (ticker: string, q: number) => supabase.rpc("trade_stock", { _ticker: ticker, _qty: q }).then(({ error }) => {
    if (error) toast.error(error.message); else { toast.success(q > 0 ? "Đã khớp lệnh mua" : "Đã khớp lệnh bán"); qc.invalidateQueries(); }
  });
  const now = Date.now();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm"><b>Sàn VDX · khớp lệnh mỗi 10s</b><span className="text-xs">Phiên mới sau {10 - (Math.floor(now / 1000) % 10)}s</span></div>
      <input inputMode="numeric" className="w-full rounded-xl border-2 bg-card px-3 py-1.5" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="Số cổ phiếu" />
      {STOCKS.map((s) => {
        const hist = Array.from({ length: 24 }, (_, i) => stockPrice(s.ticker, now - (23 - i) * 10_000));
        const min = Math.min(...hist), max = Math.max(...hist), cur = hist[23]!, prev = hist[22]!;
        const pts = hist.map((v, i) => `${(i / 23) * 100},${30 - ((v - min) / Math.max(1, max - min)) * 28}`).join(" ");
        const have = holdings.data?.find((h) => h.ticker === s.ticker)?.shares ?? 0;
        return (
          <div key={s.ticker} className="rounded-xl border-2 bg-card p-2">
            <div className="flex items-center justify-between"><b>{s.ticker}</b><svg viewBox="0 0 100 32" className="h-8 w-24"><polyline points={pts} fill="none" stroke={cur >= prev ? "#2f8f6b" : "#d94b3d"} strokeWidth="2" /></svg><b className={cur >= prev ? "text-primary" : "text-destructive"}>{vnd(cur)}</b></div>
            <p className="text-[11px] text-muted-foreground">{s.name} · giữ {have} cp</p>
            <div className="mt-1 grid grid-cols-2 gap-1">
              <button className="rounded-lg bg-primary py-1 text-xs font-bold text-primary-foreground" onClick={() => trade(s.ticker, Number(qty))}>Mua</button>
              <button className="rounded-lg bg-muted py-1 text-xs font-bold" onClick={() => trade(s.ticker, -Number(qty))}>Bán (thuế 0,1%)</button>
            </div>
          </div>
        );
      })}
      <div className="text-xs">
        <b>Khớp lệnh gần đây</b>
        {(trades.data ?? []).map((t) => <p key={t.id}>{profiles.find((p) => p.id === t.user_id)?.username ?? "?"} {t.qty > 0 ? "mua" : "bán"} {Math.abs(t.qty)} {t.ticker} @ {vnd(t.price)}</p>)}
      </div>
    </div>
  );
}

// Floating mini tab over the city with live, shared games.
export function MiniGames({ profiles }: { profiles: Profile[] }) {
  const [open, setOpen] = useState<"taixiu" | "horse" | "stock" | null>(null);
  const [amount, setAmount] = useState("1000000");
  const [, tick] = useState(0);
  useEffect(() => { if (!open) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, [open]);
  return (
    <div className="absolute bottom-12 right-3 z-10 flex flex-col items-end gap-2">
      {open && (
        <div className="w-[300px] max-w-[calc(100vw-1.5rem)] rounded-2xl border-2 bg-card p-3 shadow-tile">
          <div className="mb-2 flex items-center justify-between"><b>{open === "taixiu" ? "🎲 Tài xỉu" : open === "horse" ? "🐎 Đua ngựa" : "📈 Chứng khoán"}</b><button onClick={() => setOpen(null)} aria-label="Đóng">✕</button></div>
          {open !== "stock" && <input inputMode="numeric" className="mb-2 w-full rounded-xl border-2 bg-background px-3 py-1.5" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="Tiền cược" />}
          {open === "taixiu" && <TaiXiu profiles={profiles} amount={Number(amount)} />}
          {open === "horse" && <Horses profiles={profiles} amount={Number(amount)} />}
          {open === "stock" && <Stocks profiles={profiles} />}
        </div>
      )}
      <div className="flex gap-1">
        {([["taixiu", "🎲"], ["horse", "🐎"], ["stock", "📈"]] as const).map(([k, i]) => (
          <button key={k} onClick={() => setOpen(open === k ? null : k)} className={`h-11 w-11 rounded-full border-2 text-xl shadow-tile ${open === k ? "bg-primary" : "bg-card"}`}>{i}</button>
        ))}
      </div>
    </div>
  );
}
