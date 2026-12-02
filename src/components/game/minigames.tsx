import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DiceBowl } from "@/components/game/dice3d";
import { BAUCUA, ROUNDS, STOCKS, roundState, stockPrice, vnd } from "@/lib/game";

import { incrementalTax } from "@/lib/tax";
import { useEconomySummary } from "@/hooks/use-economy";
import { BET_CHIPS, DICE_SECONDS, RESULT_SECONDS, PAYOUT_SECONDS, mergeBet, payoutVisible } from "@/lib/betting";

type Profile = { id: string; username: string; coins: number };
type Bet = { id: number; user_id: string; pick: string; amount: number; payout: number; settled: boolean; all_in: boolean; bonus: number };
type Game = keyof typeof ROUNDS;
type BetProps = {
  profiles: Profile[];
  amount: number;
  allIn: boolean;
  pending: boolean;
  onBet: (pick: string, round: number) => void;
};

function useRound(game: Game, round: number) {
  const qc = useQueryClient();
  const [driver,setDriver]=useState(false);
  const bets = useQuery({ queryKey: ["bets", game, round], staleTime:15000, queryFn: async () => (await supabase.from("round_bets").select("id,user_id,pick,amount,payout,settled,all_in,bonus").eq("game", game).eq("round", round).order("id").limit(1000)).data as Bet[] ?? [] });
  const result = useQuery({ queryKey: ["roundResult", game, round], queryFn: async () => (await supabase.from("game_rounds").select("result").eq("game", game).eq("round", round).maybeSingle()).data?.result as Record<string, unknown> | null ?? null });
  useEffect(() => {
    const key=crypto.randomUUID();
    const ch = supabase.channel(`round-watch-${game}-${round}`,{config:{presence:{key}}})
      .on("presence",{event:"sync"},()=>{setDriver(Object.keys(ch.presenceState()).sort()[0]===key);})
      .on("postgres_changes", { event: "*", schema: "public", table: "round_bets", filter: `game=eq.${game}` }, ({eventType,new:row,old}) => {
        if(eventType==="DELETE"){qc.setQueryData<Bet[]>(["bets",game,round],rows=>rows?.filter(b=>b.id!==old['id']));return;}
        if(row['round']!==round)return;
        qc.setQueryData<Bet[]>(["bets",game,round],rows=>rows?mergeBet(rows,row as Bet):rows);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "game_rounds", filter: `game=eq.${game}` }, ({new:row}) => { if(row['round']===round)qc.setQueryData(["roundResult",game,round],row['result']);void qc.invalidateQueries({queryKey:["history",game]}); })
      .subscribe(status=>{if(status==="SUBSCRIBED")void ch.track({watching:true});if(status==="CHANNEL_ERROR" || status==="TIMED_OUT")setDriver(true);});
    return () => { supabase.removeChannel(ch); };
  }, [game, round, qc]);
  return { bets: bets.data ?? [], result: result.data, driver };
}

// The elected viewer settles each result and payout stage once, retrying failures.
function useSettle(game: Game, round: number, betting: boolean, driver:boolean) {
  const qc = useQueryClient();
  useEffect(()=>{
    if(!driver)return;
    let alive=true,busy=false,resultDone=false,payoutDone=false;
    const settle=async()=>{
      if(busy || payoutDone || document.visibilityState==="hidden")return;
      const s=roundState(game);
      const payoutDue=betting || s.phaseT>=(game==="horse"?27:PAYOUT_SECONDS);
      if(resultDone && !payoutDue)return;
      const target=betting?round-1:round;
      busy=true;
      try{
        const {data,error}=await supabase.rpc("round_settle",{_game:game,_round:target});
        if(!alive||error||!data)return;
        resultDone=true;
        qc.setQueryData(["roundResult",game,target],data);
        if(payoutDue){
          // A competing settlement can return the result while still paying.
          // Confirm the receipt rows before stopping retries.
          const receipt=await supabase.from("round_bets").select("id",{count:"exact",head:true}).eq("game",game).eq("round",target).eq("settled",false);
          if(!alive || receipt.error || receipt.count!==0)return;
          payoutDone=true;
          void qc.invalidateQueries({queryKey:["bets",game,target]});
          void qc.invalidateQueries({queryKey:["profiles"]});
        }
      }finally{busy=false;}
    };
    void settle();const timer=setInterval(()=>void settle(),3000);
    return()=>{alive=false;if(timer)clearInterval(timer);};
  },[game,round,betting,driver,qc]);
}

function BetList({ bets, profiles, label, showMoney=true }: { bets: Bet[]; profiles: Profile[]; label: (p: string) => string; showMoney?:boolean }) {
  return (
    <div className="max-h-28 space-y-0.5 overflow-y-auto text-xs">
      {bets.length === 0 && <p className="text-muted-foreground">Chưa ai đặt cửa ván này.</p>}
      {bets.map((b) => {
        const p = profiles.find((x) => x.id === b.user_id);
        return <p key={b.id} className="flex justify-between gap-2"><span className="truncate">🧑 {p?.username ?? "?"} <span className="opacity-60">({vnd(Number(p?.coins ?? 0))})</span> → {label(b.pick)}{b.all_in ? " · ALL-IN" : ""}</span>
          <b className={b.settled&&showMoney ? (b.payout > 0 ? "text-primary" : "text-destructive") : ""}>{b.settled&&showMoney ? (b.payout > 0 ? `+${vnd(b.payout)}${b.bonus > 0 ? ` (chia ${vnd(b.bonus)})` : ""}` : `-${vnd(b.amount)}`) : vnd(b.amount)}</b></p>;
      })}
    </div>
  );
}

function TaiXiu({ profiles, amount, allIn, pending, onBet }: BetProps) {
  const economy = useEconomySummary();
  const tax = incrementalTax(economy.data?.income ?? 0, amount, economy.data?.newcomer ?? false, economy.data?.policy.relief_multiplier ?? 0.8);
  const s = roundState("taixiu");
  const { bets, result, driver } = useRound("taixiu", s.round);
  useSettle("taixiu", s.round, s.betting,driver);
  const [openedRound,setOpenedRound]=useState(-1);
  const ready = !s.betting && s.phaseT>=RESULT_SECONDS && !!result;
  const opened=openedRound===s.round;
  const reveal = ready&&opened;
  const status = s.betting ? `Đặt cửa · ${s.left}s` : ready ? `${reveal ? "Kết quả" : "Mở bát"} · ${s.left}s` : `Đang lắc · ${Math.max(0,Math.ceil(DICE_SECONDS-s.phaseT))}s`;
  const sum = (side: string) => bets.filter((b) => b.pick === side).reduce((a, b) => a + Number(b.amount), 0);
  const dice = (result?.["dice"] as number[] | undefined) ?? [];
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><b>Ván #{s.round % 10000}</b><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${s.betting ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>{status}</span></div>
      <DiceBowl phase={s.betting ? "bet" : ready ? "show" : "roll"} dice={dice} covered={!reveal} onOpen={()=>setOpenedRound(s.round)} />
      {ready&&!opened && <Button variant="outline" className="w-full" onClick={()=>setOpenedRound(s.round)}>Mở bát của tôi</Button>}
      {reveal && <p className="text-center font-bold">Tổng {String(result["sum"])} — {result["result"] === "tai" ? "TÀI" : result["result"] === "xiu" ? "XỈU" : "BỘ BA (nhà cái ăn)"}</p>}
      <div className="grid grid-cols-2 gap-2">
        {(["tai", "xiu"] as const).map((side) => (
          <Button type="button" key={side} disabled={!s.betting || pending} onClick={() => onBet(side, s.round)}
            className={`rounded-lg py-2 font-bold text-primary-foreground disabled:opacity-40 ${side === "tai" ? "bg-primary" : "bg-destructive"}`}>
            {allIn ? `ALL-IN ${side === "tai" ? "TÀI" : "XỈU"}` : side === "tai" ? "TÀI 11–17" : "XỈU 4–10"}<br /><span className="text-xs font-normal">{vnd(sum(side))} đã cược</span></Button>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">{allIn ? "Bạn đang chọn All-in: toàn bộ tiền mặt sẽ được đặt vào cửa đã chọn." : <>Thắng x2, dự kiến nhận {vnd(amount * 2 - tax)} · thuế lãi {vnd(tax)}. Vốn cược không chịu thuế.</>}</p>
      {reveal && (!payoutVisible(s.phaseT,opened) || bets.some((b)=>!b.settled)) && <p className="text-center text-xs text-muted-foreground">Đang tính tiền thưởng…</p>}
      <BetList bets={bets} profiles={profiles} showMoney={payoutVisible(s.phaseT,opened)} label={(p) => (p === "tai" ? "Tài" : "Xỉu")} />
      <History game="taixiu" round={s.round} showCurrent={reveal} />
    </div>
  );
}

function History({ game, round,showCurrent=false }: { game: "taixiu" | "baucua"; round: number;showCurrent?:boolean }) {
  const h = useQuery({ queryKey: ["history", game, round], queryFn: async () => (await supabase.from("game_rounds").select("round,result").eq("game", game).lt("round", round + 1).order("round", { ascending: false }).limit(20)).data ?? [] });
  const rows = (h.data ?? []).filter((r) => r.round < round || showCurrent);
  const tai = rows.filter((r) => (r.result as Record<string, unknown>)["result"] === "tai").length;
  return (
    <div className="space-y-1.5 rounded-xl border bg-background/60 p-2">
      <p className="flex justify-between text-xs font-bold"><span>📜 Kết quả {rows.length} ván gần nhất</span>{game === "taixiu" && <span className="font-normal text-muted-foreground">Tài {tai} · Xỉu {rows.length - tai}</span>}</p>
      {rows.length === 0 && <p className="text-xs text-muted-foreground">Chưa có ván nào.</p>}
      {game === "taixiu" ? (
        <div className="flex flex-wrap gap-1">{rows.slice().reverse().map((r) => { const res = r.result as { result: string; sum: number }; return (
          <span key={r.round} title={`Ván #${r.round % 10000}`} className={`flex size-7 items-center justify-center rounded-full text-[11px] font-bold ${res.result === "tai" ? "bg-primary text-primary-foreground" : res.result === "xiu" ? "bg-destructive text-destructive-foreground" : "bg-muted-foreground text-background"}`}>{res.sum}</span>); })}</div>
      ) : (
        <div className="space-y-0.5 text-xs">{rows.map((r) => { const f = ((r.result as { faces?: string[] }).faces ?? []); return (
          <p key={r.round} className="flex justify-between gap-2"><span className="text-muted-foreground">#{r.round % 10000}</span><span className="text-base">{f.map((k) => BAUCUA.find((x) => x.key === k)?.icon).join(" ")}</span></p>); })}</div>
      )}
    </div>
  );
}

function BauCua({ profiles, allIn, pending, onBet }: BetProps) {
  const s = roundState("baucua");
  const { bets, result,driver } = useRound("baucua", s.round);
  useSettle("baucua", s.round, s.betting,driver);
  const [openedRound,setOpenedRound]=useState(-1);
  const ready = !s.betting && s.phaseT>=RESULT_SECONDS && !!result;
  const opened=openedRound===s.round;
  const reveal = ready&&opened;
  const status = s.betting ? `Đặt cửa · ${s.left}s` : ready ? `${reveal ? "Kết quả" : "Mở bát"} · ${s.left}s` : `Đang lắc · ${Math.max(0,Math.ceil(DICE_SECONDS-s.phaseT))}s`;
  const dice = (result?.["dice"] as number[] | undefined) ?? [];
  const faces = (result?.["faces"] as string[] | undefined) ?? [];
  const sum = (k: string) => bets.filter((b) => b.pick === k).reduce((a, b) => a + Number(b.amount), 0);
  const label = (k: string) => BAUCUA.find((f) => f.key === k)?.name ?? k;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><b>Ván #{s.round % 10000}</b><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${s.betting ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>{status}</span></div>
      <DiceBowl phase={s.betting ? "bet" : ready ? "show" : "roll"} dice={dice} face={(n) => BAUCUA[n - 1]?.icon} covered={!reveal} onOpen={()=>setOpenedRound(s.round)} />
      {ready&&!opened && <Button variant="outline" className="w-full" onClick={()=>setOpenedRound(s.round)}>Mở bát của tôi</Button>}
      {reveal && <p className="text-center font-bold">Ra: {faces.map(label).join(" · ")}</p>}
      <div className="grid grid-cols-3 gap-2">
        {BAUCUA.map((f) => {
          const hits = reveal ? faces.filter((x) => x === f.key).length : 0;
          return <button type="button" key={f.key} disabled={!s.betting || pending} onClick={() => onBet(f.key, s.round)}
            className={`rounded-xl border-2 bg-background p-2 text-center transition active:scale-95 disabled:opacity-60 ${hits ? "border-primary bg-secondary animate-[coin-pop_0.6s_ease-in-out_2]" : ""}`}>
            <span className="block text-3xl">{f.icon}</span><b className="text-sm">{allIn ? "ALL-IN " : ""}{f.name}{hits ? ` x${hits}` : ""}</b>
            <span className="block text-[10px] text-muted-foreground">{vnd(sum(f.key))}</span></button>;
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">Lắc 3 xúc xắc. Con bạn chọn ra 1 viên: nhận x2, 2 viên: x3, 3 viên: x4 (tính cả vốn). Không ra: mất cược. Tiền lãi chịu thuế lũy tiến 0–9%, không tính vốn; dưới 10 triệu lãi/ngày được miễn. Được đặt nhiều con trong một ván.</p>
      <BetList bets={bets} profiles={profiles} showMoney={!s.betting&&payoutVisible(s.phaseT,opened)} label={label} />
      <History game="baucua" round={s.round} showCurrent={reveal} />
    </div>
  );
}

const HORSE_COLORS = ["var(--piece-red)", "var(--piece-blue)", "var(--piece-gold)", "var(--piece-green)", "var(--chart-2)"];
function Horses({ profiles, amount, allIn, pending, onBet }: BetProps) {
  const economy = useEconomySummary();
  const tax = incrementalTax(economy.data?.income ?? 0, amount * 3.5, economy.data?.newcomer ?? false, economy.data?.policy.relief_multiplier ?? 0.8);
  const s = roundState("horse");
  const { bets, result,driver } = useRound("horse", s.round);
  useSettle("horse", s.round, s.betting,driver);
  const order = (result?.["order"] as number[] | undefined) ?? [];
  const t = s.betting || !order.length ? 0 : Math.min(1, s.phaseT / 25);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between"><b>Ván #{s.round % 10000}</b><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${s.betting ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>{s.betting ? `Đặt cửa · ${s.left}s` : `Đang đua · ${s.left}s`}</span></div>
      <div className="space-y-1 rounded-lg bg-piece-green/20 p-2">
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
        {[1, 2, 3, 4, 5].map((h) => <Button type="button" key={h} disabled={!s.betting || pending} onClick={() => onBet(String(h), s.round)} className="rounded-lg border-2 py-1.5 text-sm font-bold disabled:opacity-40" style={{ borderColor: HORSE_COLORS[h - 1] }}>{allIn ? "ALL-IN " : "🐎"}{h}</Button>)}
      </div>
      <p className="text-[11px] text-muted-foreground">{allIn ? "Bạn đang chọn All-in: toàn bộ tiền mặt sẽ được đặt vào ngựa đã chọn." : <>Ngựa về nhất x4,5, dự kiến nhận {vnd(Math.round(amount * 4.5) - tax)} · thuế lãi {vnd(tax)}.</>}</p>
      <BetList bets={bets} profiles={profiles} showMoney={t>=1} label={(p) => `Ngựa ${p}`} />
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
  const trade = (ticker: string, q: number) => { if(q<0 && !window.confirm("Bán cổ phiếu: thuế chỉ tính trên lãi sau khi trừ giá vốn, lũy tiến 0–9% theo thu nhập ngày Việt Nam. Xác nhận?"))return; return supabase.rpc("trade_stock", { _ticker: ticker, _qty: q }).then(({ error }) => {
    if (error) toast.error(error.message); else { toast.success(q > 0 ? "Đã khớp lệnh mua" : "Đã khớp lệnh bán"); qc.invalidateQueries(); }
  }); };
  const now = Date.now();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm"><b>Sàn VDX · khớp lệnh mỗi 10s</b><span className="text-xs">Phiên mới sau {10 - (Math.floor(now / 1000) % 10)}s</span></div>
      <p className="text-xs text-muted-foreground">Cổ tức 0,1% vốn/ngày thật (tối đa 1 triệu), sau khi giữ đủ 24 giờ. Bán chỉ thuế trên phần lãi.</p><Button variant="secondary" onClick={async () => { const {data,error}=await supabase.rpc("economy_dividend"); if(error)toast.error(error.message);else {toast.success(Number(data)>0?`Đã nhận ${vnd(Number(data))} cổ tức`:"Chưa có cổ tức đến hạn");void qc.invalidateQueries();} }}>Nhận cổ tức đến hạn</Button>
      <input inputMode="numeric" className="w-full rounded-lg border-2 bg-card px-3 py-1.5" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="Số cổ phiếu" />
      {STOCKS.map((s) => {
        const hist = Array.from({ length: 24 }, (_, i) => stockPrice(s.ticker, now - (23 - i) * 10_000));
        const min = Math.min(...hist), max = Math.max(...hist), cur = hist[23] ?? 0, prev = hist[22] ?? cur;
        const pts = hist.map((v, i) => `${(i / 23) * 100},${30 - ((v - min) / Math.max(1, max - min)) * 28}`).join(" ");
        const have = holdings.data?.find((h) => h.ticker === s.ticker)?.shares ?? 0;
        return (
          <div key={s.ticker} className="rounded-lg border-2 bg-card p-2">
            <div className="flex items-center justify-between"><b>{s.ticker}</b><svg viewBox="0 0 100 32" className="h-8 w-24"><polyline points={pts} fill="none" stroke={cur >= prev ? "var(--primary)" : "var(--destructive)"} strokeWidth="2" /></svg><b className={cur >= prev ? "text-primary" : "text-destructive"}>{vnd(cur)}</b></div>
            <p className="text-[11px] text-muted-foreground">{s.name} · giữ {have} cp</p>
            <div className="mt-1 grid grid-cols-2 gap-1">
              <Button type="button" className="rounded-lg bg-primary py-1 text-xs font-bold text-primary-foreground" onClick={() => trade(s.ticker, Number(qty))}>Mua</Button>
              <Button type="button" className="rounded-lg bg-muted py-1 text-xs font-bold" onClick={() => trade(s.ticker, -Number(qty))}>Bán (thuế trên lãi)</Button>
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

// Pays any earlier round left unsettled after every viewer left; round_settle is idempotent.
function useSweepUnpaid(game: Game | "stock") {
  const qc = useQueryClient();
  useEffect(() => {
    if (game === "stock") return;
    let alive = true;
    const sweep = async () => {
      const { data, error } = await supabase.rpc("round_settle_pending", { _game: game });
      if (alive && !error && Number(data) > 0) { void qc.invalidateQueries({ queryKey: ["profiles"] }); void qc.invalidateQueries({ queryKey: ["bets", game] }); }
    };
    void sweep();
    const t = setInterval(() => void sweep(), 30000);
    return () => { alive = false; clearInterval(t); };
  }, [game, qc]);
}

export function MiniGames({ profiles, game }: { profiles: Profile[]; game: "taixiu" | "horse" | "stock" | "baucua" }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("1000000");
  const [allIn, setAllIn] = useState(false);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { setAllIn(false); }, [game]);
  useSweepUnpaid(game);

  const placeBet = async (pick: string, round: number) => {
    if (pendingRef.current || game === "stock") return;
    pendingRef.current = true;
    setPending(true);
    try {
      const { data, error } = await supabase.rpc("place_round_bet", {
        _game: game,
        _pick: pick,
        _amount: allIn ? 0 : Number(amount),
        _all_in: allIn,
        _expected_round: round,
        _request: crypto.randomUUID(),
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      const receipt = data as { amount?: number } | null;
      toast.success(allIn ? `Đã All-in ${vnd(Number(receipt?.amount ?? 0))}` : "Đã đặt cửa");
      if (allIn) setAllIn(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profiles"] }),
        qc.invalidateQueries({ queryKey: ["bets", game, round] }),
      ]);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  const betProps: BetProps = {
    profiles,
    amount: Number(amount),
    allIn,
    pending,
    onBet: (pick, round) => { void placeBet(pick, round); },
  };

  return <section className="min-w-0 space-y-3">
    <h2 className="text-base font-bold">{game === "taixiu" ? "🎲 Tài xỉu" : game === "baucua" ? "🦀 Bầu cua tôm cá" : game === "horse" ? "🐎 Đua ngựa" : "📈 Chứng khoán"}</h2>
    {game !== "stock" && <>
      <label className="block space-y-1 text-xs text-muted-foreground"><span>{allIn ? "All-in dùng toàn bộ tiền mặt" : "Tiền cược mỗi cửa (VNĐ ảo)"}</span><input aria-label="Tiền cược" inputMode="numeric" disabled={allIn || pending} className="h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground disabled:opacity-50" value={allIn ? "TOÀN BỘ TIỀN MẶT" : amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /></label>
      <div className="flex flex-wrap gap-1">{BET_CHIPS.map(chip=><Button key={chip} variant={Number(amount)===chip?"default":"outline"} size="sm" disabled={allIn||pending} className="px-2 text-xs" onClick={()=>setAmount(String(chip))}>{vnd(chip)}</Button>)}</div>
      <div className="rounded-xl border bg-card p-2">
        <Button type="button" aria-pressed={allIn} variant={allIn ? "default" : "outline"} disabled={pending} className="w-full touch-manipulation" onClick={() => setAllIn((value) => !value)}>{allIn ? "Hủy All-in" : "All-in"}</Button>
      </div>
    </>}
    {game === "taixiu" && <TaiXiu {...betProps} />}
    {game === "baucua" && <BauCua {...betProps} />}
    {game === "horse" && <Horses {...betProps} />}
    {game === "stock" && <Stocks profiles={profiles} />}
  </section>;
}
