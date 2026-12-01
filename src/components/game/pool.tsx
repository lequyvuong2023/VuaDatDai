import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RotateCw, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { boardAction } from "@/lib/board.functions";
import { initialPool, judge, simulate, timeoutFoul, POOL_TURN_MS, type Group, type PoolState, type Shot } from "@/lib/pool";
import { botShot } from "@/lib/pool-bot";
import { PoolAudio } from "@/lib/pool-audio";
import { vnd } from "@/lib/game";
import { useFeatureClose } from "@/hooks/use-feature-close";
import { PoolRotated, PoolTable, type Aim } from "./pool-table";
import { seatName } from "./boards-panel";

type Profile = { id: string; username: string; coins: number };
type Table = { id: string; game: string; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; state: unknown; pot: number; winner: string | null; log: string | null; updated_at: string; created_at: string };
type Act = { action: "create" | "join" | "leave" | "start" | "shot"; tableId?: string; game?: "pool"; stake?: number; name?: string; shot?: Shot & { id: string } };
const STAKES = [100_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000];
const BALL_COLORS = ["", "#f6c21a", "#1d4fd6", "#d8262d", "#6b2fa0", "#f27a12", "#16914a", "#8c1f1c", "#141414"];

function MiniBall({ n, gone }: { n: number; gone: boolean }) {
  const c = BALL_COLORS[n > 8 ? n - 8 : n];
  return <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full text-[8px] font-black shadow-inner size-3.5 sm:size-6 ${gone ? "bg-[#1a2140] opacity-40" : ""}`}
    style={gone ? undefined : { background: n > 8 ? `linear-gradient(#f8f4ea 22%, ${c} 22% 78%, #f8f4ea 78%)` : c }}>
    {!gone && <span className="hidden size-3.5 items-center justify-center rounded-full bg-white text-[#111] sm:flex">{n}</span>}
  </span>;
}

function TurnRing({ start, on, children }: { start: number; on: boolean; children: React.ReactNode }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now()), 150); return () => clearInterval(t); }, [on]);
  const left = on ? Math.max(0, Math.min(POOL_TURN_MS, start + POOL_TURN_MS - now)) : 0;
  const frac = left / POOL_TURN_MS, warn = on && left <= 5000;
  return <div className={`relative size-12 shrink-0 rounded-full p-[3px] sm:size-14 ${warn ? "animate-pulse" : ""}`}
    style={{ background: on ? `conic-gradient(${warn ? "#ff3b30" : "#3ddc84"} ${frac * 360}deg, #22305c 0)` : "#22305c" }}>
    <div className="flex size-full items-center justify-center rounded-full bg-[#0f1a3d] text-2xl">{children}</div>
    {on && <span role="timer" aria-label="Thời gian lượt" className={`absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[10px] font-black tabular-nums ${warn ? "bg-[#ff3b30] text-white" : "bg-[#3ddc84] text-[#06250f]"}`}>{Math.ceil(left / 1000)}s</span>}
  </div>;
}

function PlayerPlate({ name, icon, group, balls, on, start, right }: { name: string; icon: string; group: Group | null; balls: PoolState["balls"]; on: boolean; start: number; right?: boolean }) {
  const nums = group === "solid" ? [1, 2, 3, 4, 5, 6, 7] : group === "stripe" ? [9, 10, 11, 12, 13, 14, 15] : [];
  return <div className={`flex min-w-0 flex-1 items-center gap-2 ${right ? "flex-row-reverse text-right" : ""}`}>
    <TurnRing start={start} on={on}>{icon}</TurnRing>
    <div className="min-w-0 flex-1">
      <p className={`truncate text-xs font-extrabold sm:text-sm ${on ? "text-[#ffe08a]" : "text-white/85"}`}>{name}</p>
      <div className={`mt-1 flex gap-0.5 overflow-hidden ${right ? "flex-row-reverse" : ""}`}>
        {nums.length ? nums.map((n) => <MiniBall key={n} n={n} gone={!!balls.find((b) => b.n === n)?.p} />) : Array.from({ length: 7 }, (_, i) => <span key={i} className="size-3.5 shrink-0 rounded-full bg-[#1a2140] sm:size-6" />)}
      </div>
    </div>
  </div>;
}

function Hud({ names, state, turn, active, pot }: { names: { label: string; icon: string }[]; state: PoolState; turn: number; active: boolean; pot: number }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-1">
    <PlayerPlate name={names[0]!.label} icon={names[0]!.icon} group={state.groups[0]} balls={state.balls} on={active && turn === 0} start={state.turnStartedAt} />
    <div className="rounded-xl border-2 border-[#f0c060] bg-linear-to-b from-[#2a1f05] to-[#120c02] px-2 py-1 text-center shadow-lg">
      <p className="text-[9px] font-bold text-[#f0c060]">TIỀN BÀN</p><p className="text-xs font-black text-[#ffe08a] sm:text-sm">{pot ? vnd(pot) : "Tập"}</p>
    </div>
    <PlayerPlate name={names[1]!.label} icon={names[1]!.icon} group={state.groups[1]} balls={state.balls} on={active && turn === 1} start={state.turnStartedAt} right />
  </div>;
}

function splitName(id: string | null, profiles: Profile[], me: string) {
  const s = seatName(id, profiles);
  if (!s) return { label: "Đang chờ…", icon: "⏳" };
  const m = s.label.match(/^(\S+)\s(.*)$/);
  return { label: `${m?.[2] ?? s.label}${id === me ? " (bạn)" : ""}`, icon: m?.[1] ?? "🧑" };
}

function Practice({ me, profiles, audio, onExit }: { me: string; profiles: Profile[]; audio: PoolAudio; onExit: () => void }) {
  const [st, setSt] = useState<PoolState>(() => initialPool());
  const [turn, setTurn] = useState(0);
  const [winner, setWinner] = useState<number | null>(null);
  const apply = useCallback((seat: number, shot: Shot, id: string) => {
    setSt((cur) => {
      const j = judge(cur, seat, shot, simulate(cur.balls, shot), id);
      setTurn(j.nextTurn);
      if (j.winner !== null) setWinner(j.winner);
      return j.state;
    });
  }, []);
  useEffect(() => {
    if (winner !== null) return;
    const wait = Math.max(0, st.turnStartedAt - Date.now());
    if (turn === 1) {
      let cancelled = false;
      let worker: Worker | null = null;
      const t = setTimeout(() => {
        const finish = (shot: Shot) => { if (!cancelled) apply(1, shot, crypto.randomUUID()); };
        if (typeof Worker === "undefined") { finish(botShot(st, 1)); return; }
        worker = new Worker(new URL("../../lib/pool-bot.worker.ts", import.meta.url), { type: "module" });
        worker.onmessage = (event: MessageEvent<Shot>) => { finish(event.data); worker?.terminate(); };
        worker.onerror = () => { worker?.terminate(); finish(botShot(st, 1)); };
        worker.postMessage({ state: st, seat: 1 });
      }, wait + 900);
      return () => { cancelled = true; clearTimeout(t); worker?.terminate(); };
    }
    const t = setTimeout(() => { setSt((c) => timeoutFoul(c)); setTurn(1); }, wait + POOL_TURN_MS);
    return () => clearTimeout(t);
  }, [st, turn, winner, apply]);
  const names = [splitName(me, profiles, me), { label: "Bác Ba Phi (Cao thủ)", icon: "👴" }];
  return <div className="flex h-full min-h-0 flex-col gap-2">
    <Hud names={names} state={st} turn={turn} active={winner === null} pot={0} />
    <div className="relative min-h-0 flex-1">
      <PoolTable state={st} mySeat={0} turn={turn} active={winner === null} myGroup={st.groups[0]} audio={audio} onShoot={({ id, ...s }) => apply(0, s, id)} />
      {winner !== null && <ResultCard win={winner === 0} prize={0} onAgain={() => { setSt(initialPool()); setTurn(0); setWinner(null); }} onLobby={onExit} />}
    </div>
    <Msg text={st.msg} />
  </div>;
}

function Msg({ text }: { text: string | null }) {
  return <p aria-live="polite" data-testid="pool-msg" className="mx-auto min-h-7 max-w-full truncate rounded-full bg-black/55 px-4 py-1 text-center text-xs font-bold text-white sm:text-sm">{text ?? ""}</p>;
}

function ResultCard({ win, prize, onAgain, onLobby, againLabel = "Ván mới" }: { win: boolean; prize: number; onAgain?: () => void; onLobby: () => void; againLabel?: string }) {
  return <div className="absolute inset-0 z-10 grid place-items-center bg-black/45">
    <div className="w-[min(90%,320px)] rounded-2xl border-2 border-[#f0c060] bg-linear-to-b from-[#1b2a5c] to-[#0b1430] p-5 text-center text-white shadow-2xl">
      <p className="text-4xl">{win ? "🏆" : "🎱"}</p>
      <p className="mt-1 text-xl font-black">{win ? "Bạn thắng!" : "Bạn thua"}</p>
      {win && prize > 0 && <p className="text-sm font-bold text-[#ffe08a]">Tiền thưởng về ví (đã trừ thuế)</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {onAgain && <button type="button" onClick={onAgain} className="rounded-xl bg-[#3ddc84] py-2 text-sm font-black text-[#06250f]">{againLabel}</button>}
        <button type="button" onClick={onLobby} className={`rounded-xl bg-white/15 py-2 text-sm font-black ${onAgain ? "" : "col-span-2"}`}>Về sảnh</button>
      </div>
    </div>
  </div>;
}

export function Pool({ me, profiles, onClose }: { me: string; profiles: Profile[]; onClose: () => void }) {
  // Portrait phones play in a CSS-rotated landscape window by default, like the original game.
  const [portrait, setPortrait] = useState(false);
  const [landscape, setLandscape] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait) and (max-width: 900px)");
    const on = () => setPortrait(mq.matches); on();
    mq.addEventListener("change", on); return () => mq.removeEventListener("change", on);
  }, []);
  const rotated = portrait && landscape;
  const qc = useQueryClient();
  const act = useServerFn(boardAction);
  const audio = useMemo(() => new PoolAudio(), []);
  const [openId, setOpenId] = useState<string | null>(null);
  const [practice, setPractice] = useState(false);
  const [remoteAim, setRemoteAim] = useState<Aim | null>(null);
  const lock = useRef(false);
  const tables = useQuery({ queryKey: ["boardTables"], queryFn: async () => ((await supabase.from("board_tables").select("*").order("created_at", { ascending: false }).limit(30)).data ?? []) as Table[] });
  const pools = (tables.data ?? []).filter((t) => t.game === "pool");
  const selected = useQuery({ queryKey: ["selectedBoardTable", openId], enabled: !!openId, queryFn: async () => openId ? ((await supabase.from("board_tables").select("*").eq("id", openId).maybeSingle()).data as Table | null) : null });
  const table = (openId ? (pools.find((t) => t.id === openId) ?? selected.data) : pools.find((t) => t.seats.includes(me) && t.status === "playing")) ?? null;
  const mySeat = table ? table.seats.indexOf(me) : -1;

  async function go(data: Act, ok?: string) {
    if (lock.current) return null;
    lock.current = true;
    try {
      const r = await act({ data });
      if (!r.ok) { toast.error(r.message); void qc.invalidateQueries({ queryKey: ["boardTables"] }); return null; }
      if (ok) toast.success(ok);
      void qc.invalidateQueries({ queryKey: ["boardTables"] });
      if (data.action === "start" || data.action === "leave") void qc.invalidateQueries({ queryKey: ["profiles"] });
      return r;
    } catch { toast.error("Có lỗi, thử lại"); return null; }
    finally { lock.current = false; }
  }

  async function leave() {
    if (practice) { setPractice(false); return true; }
    if (table && mySeat >= 0) {
      if (table.status === "playing" && !window.confirm("Thoát khi đang chơi sẽ mất tiền cược, NPC sẽ đánh thay bạn. Thoát?")) return false;
      if (!(await go({ action: "leave", tableId: table.id }))) return false;
      qc.removeQueries({ queryKey: ["selectedBoardTable", table.id], exact: true });
    }
    setOpenId(null);
    return true;
  }
  useFeatureClose(async () => leave());
  const backToLobby = async () => { await leave(); };

  // Opponent cue direction is broadcast only; shots go through the server.
  const aimChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  useEffect(() => {
    if (!table?.id || table.status !== "playing") return;
    const ch = supabase.channel(`pool-aim-${table.id}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "aim" }, ({ payload }) => setRemoteAim(payload as Aim)).subscribe();
    aimChannel.current = ch;
    return () => { aimChannel.current = null; void supabase.removeChannel(ch); };
  }, [table?.id, table?.status]);
  useEffect(() => { setRemoteAim(null); }, [table?.turn]);

  const frame = (body: React.ReactNode, title: string) => (
    <PoolRotated.Provider value={rotated}>
    <div className={`pool-screen fixed z-50 ${rotated ? "left-[100vw] top-0 h-[100vw] w-dvh origin-top-left rotate-90" : "inset-0"}`}><div className="flex size-full flex-col gap-2 bg-[radial-gradient(ellipse_at_top,#1d3a7a,#0a1430_70%)] p-2 text-white sm:p-3" role="dialog" aria-label="Phòng Bida 8 Pool">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 className="truncate text-base font-black tracking-wide sm:text-lg">🎱 {title}</h2>
        <div className="flex shrink-0 items-center gap-2">
        {portrait && <button type="button" onClick={() => setLandscape((v) => !v)} aria-label={rotated ? "Xoay dọc" : "Xoay ngang"} className="flex h-9 items-center gap-1 rounded-full bg-white/15 px-3 text-xs font-bold"><RotateCw className="size-4" />{rotated ? "Dọc" : "Ngang"}</button>}
        <button type="button" onClick={onClose} aria-label="Đóng cửa sổ" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal text-teal-foreground shadow-lg"><X className="size-5" /></button>
        </div>
      </div>
      {body}
    </div></div>
    </PoolRotated.Provider>
  );

  if (practice) return frame(<Practice me={me} profiles={profiles} audio={audio} onExit={() => setPractice(false)} />, "Tập với Bot");

  if (!table) return frame(
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid max-w-3xl gap-3 pb-4">
        <button type="button" onClick={() => { audio.unlock(); setPractice(true); }} className="rounded-2xl border-2 border-[#3ddc84] bg-linear-to-r from-[#0f5132] to-[#14804a] p-4 text-left shadow-lg">
          <p className="text-lg font-black">🤖 Tập với Bot cao thủ</p><p className="text-xs text-white/80">Khó nhất: tính đường bi, kiểm soát bi cái và phòng thủ. Miễn phí.</p>
        </button>
        <section className="rounded-2xl border border-white/15 bg-white/5 p-3">
          <p className="mb-2 text-sm font-black">💰 Tạo phòng cược (2 người)</p>
          <div className="grid grid-cols-3 gap-2">
            {STAKES.map((s) => <button type="button" key={s} onClick={async () => { audio.unlock(); const r = await go({ action: "create", game: "pool", stake: s, name: "Bàn bida" }); if (r && "tableId" in r) setOpenId(r.tableId as string); }}
              className="rounded-xl border-2 border-[#f0c060] bg-linear-to-b from-[#3a2a08] to-[#1a1203] py-2 text-sm font-black text-[#ffe08a]">{vnd(s)}</button>)}
          </div>
          <p className="mt-2 text-[11px] text-white/70">Sau 5 giây chưa có ai vào, NPC sẽ ngồi vào bàn. Người thắng nhận tiền bàn, thuế vào kho bạc. Mỗi lượt 15 giây.</p>
        </section>
        <section className="rounded-2xl border border-white/15 bg-white/5 p-3">
          <p className="mb-2 text-sm font-black">🎱 Phòng đang mở</p>
          {pools.length === 0 && <p className="text-xs text-white/70">Chưa có phòng nào.</p>}
          <div className="grid gap-2">
            {pools.map((t) => <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-black/25 p-2">
              <div className="min-w-0"><p className="truncate text-sm font-bold">{t.seats.map((s) => splitName(s, profiles, me).label).join(" vs ")}</p><p className="text-[11px] text-white/70">{vnd(t.stake)} · {t.status === "playing" ? "đang đánh" : "đang chờ"}</p></div>
              <button type="button" onClick={async () => { audio.unlock(); setOpenId(t.id); if (t.status === "waiting" && !t.seats.includes(me)) await go({ action: "join", tableId: t.id }); }}
                className="rounded-lg bg-[#3ddc84] px-3 py-1.5 text-xs font-black text-[#06250f]">{t.status === "waiting" ? "Vào" : "Xem"}</button>
            </div>)}
          </div>
        </section>
      </div>
    </div>, "Bida 8 Pool");

  const st = (table.state as PoolState | null) ?? initialPool(Date.parse(table.updated_at));
  const playing = table.status === "playing";
  const ended = !playing && !!table.winner && !!(table.state as PoolState | null)?.last;
  const names = [splitName(table.seats[0] ?? null, profiles, me), splitName(table.seats[1] ?? null, profiles, me)];
  return frame(<div className="flex min-h-0 flex-1 flex-col gap-2">
    <Hud names={names} state={st} turn={table.turn} active={playing} pot={playing ? table.pot : table.stake * 2} />
    <div className="relative min-h-0 flex-1">
      <PoolTable state={st} mySeat={mySeat} turn={table.turn} active={playing} myGroup={mySeat >= 0 ? st.groups[mySeat] ?? null : null} audio={audio} remoteAim={remoteAim}
        onAim={(a) => { void aimChannel.current?.send({ type: "broadcast", event: "aim", payload: a }); }}
        onShoot={(shot) => { void go({ action: "shot", tableId: table.id, shot }); }} />
      {!playing && !ended && <div className="absolute inset-0 z-10 grid place-items-center bg-black/40">
        <div className="w-[min(90%,340px)] rounded-2xl border-2 border-[#f0c060] bg-[#0f1a3d] p-4 text-center">
          <p className="font-black">Phòng cược {vnd(table.stake)}</p>
          <p className="mt-1 text-xs text-white/75">{table.seats.filter(Boolean).length < 2 ? "Đang chờ đối thủ · NPC vào sau 5 giây" : "Đủ 2 người, sẵn sàng!"}</p>
          {mySeat >= 0 ? <button type="button" disabled={table.seats.filter(Boolean).length < 2} onClick={() => { audio.unlock(); void go({ action: "start", tableId: table.id }); }}
            className="mt-3 w-full rounded-xl bg-[#3ddc84] py-2 font-black text-[#06250f] disabled:opacity-40">Bắt đầu ván</button>
            : <button type="button" onClick={() => void go({ action: "join", tableId: table.id })} className="mt-3 w-full rounded-xl bg-[#3ddc84] py-2 font-black text-[#06250f]">Vào bàn</button>}
          <button type="button" onClick={() => void backToLobby()} className="mt-2 w-full rounded-xl bg-white/15 py-2 text-sm font-bold">Về sảnh</button>
        </div>
      </div>}
      {ended && mySeat >= 0 && <EndedCard table={table} me={me} onAgain={() => void go({ action: "start", tableId: table.id })} onLobby={() => void backToLobby()} />}
    </div>
    <Msg text={table.log ?? st.msg} />
  </div>, `Bida · ${vnd(table.stake)}`);
}

// Delay the result card until the final shot has finished rolling on screen.
function EndedCard({ table, me, onAgain, onLobby }: { table: Table; me: string; onAgain: () => void; onLobby: () => void }) {
  const st = table.state as PoolState;
  const showAt = (st.last?.at ?? 0) + (st.last?.dur ?? 0) * 1000 + 600;
  const [show, setShow] = useState(Date.now() >= showAt);
  useEffect(() => { if (show) return; const t = setTimeout(() => setShow(true), showAt - Date.now()); return () => clearTimeout(t); }, [show, showAt]);
  if (!show) return null;
  return <ResultCard win={table.winner === me} prize={table.winner === me ? table.stake * 2 : 0} onAgain={onAgain} onLobby={onLobby} againLabel="Đánh lại" />;
}
