import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { boardAction } from "@/lib/board.functions";
import { PIECE_CHAR, legalMoves, type Board } from "@/lib/xiangqi";
import { FINISH, HOME_START, cellOf, movable, type LudoState } from "@/lib/ludo";
import { isNpc, npcName } from "@/lib/npc";
import { vnd } from "@/lib/game";
import { Btn, Card, MoneyInput } from "./ui";

type Profile = { id: string; username: string; coins: number };
type Table = { id: string; game: "xiangqi" | "ludo"; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; state: unknown; pot: number; winner: string | null; log: string | null; updated_at: string };
type Act = { action: "create" | "join" | "leave" | "start" | "move" | "roll" | "npc_tick" | "timeout"; tableId?: string; game?: "xiangqi" | "ludo"; stake?: number; name?: string; from?: number; to?: number; horse?: number };
const GAME = { xiangqi: "♟️ Cờ tướng", ludo: "🐴 Cờ cá ngựa" };
const LUDO_COLORS = ["#d62828", "#2f6fb0", "#2f9e44", "#e0a800"];

export function seatName(id: string | null, profiles: Profile[]) {
  if (!id) return null;
  const n = npcName(id); if (n) return { label: `${n.icon} ${n.name} (NPC)`, coins: null };
  const p = profiles.find((x) => x.id === id); return { label: `🧑 ${p?.username ?? "?"}`, coins: Number(p?.coins ?? 0) };
}

function Xiangqi({ t, mySeat, go }: { t: Table; mySeat: number; go: (a: Act) => void }) {
  const st = t.state as { board: Board; last: { from: number; to: number } | null } | null;
  const [sel, setSel] = useState<number | null>(null);
  if (!st) return null;
  const side = mySeat === 0 ? "r" : "b";
  const myTurn = t.status === "playing" && t.turn === mySeat;
  const targets = sel !== null && myTurn ? legalMoves(st.board, side).filter((m) => m.from === sel).map((m) => m.to) : [];
  const flip = mySeat === 1;
  const cells = Array.from({ length: 90 }, (_, i) => (flip ? 89 - i : i));
  return (
    <div className="relative mx-auto grid aspect-[9/10] w-full max-w-[340px] grid-cols-9 rounded-xl bg-linear-to-br from-[#f3d9a4] to-[#e2bb73] p-1 shadow-inner">
      {cells.map((i) => {
        const p = st.board[i];
        const isT = targets.includes(i), isLast = st.last && (st.last.from === i || st.last.to === i);
        return (
          <button key={i} onClick={() => { if (isT && sel !== null) { go({ action: "move", tableId: t.id, from: sel, to: i }); setSel(null); } else if (p?.[0] === side) setSel(i); else setSel(null); }}
            className={`relative flex items-center justify-center border-[0.5px] border-[#8a5a2b]/40 ${Math.floor(i / 9) === 4 ? "border-b-[#8a5a2b]" : ""} ${isLast ? "bg-[#fff3]" : ""}`}>
            {p && <span className={`flex h-[86%] w-[86%] items-center justify-center rounded-full border-2 bg-linear-to-br from-[#fffaf0] to-[#efdcb5] text-base font-bold shadow-md ${p[0] === "r" ? "border-[#c8102e] text-[#c8102e]" : "border-[#222] text-[#222]"} ${sel === i ? "ring-2 ring-primary" : ""}`}>{PIECE_CHAR[p]}</span>}
            {isT && <span className={`absolute rounded-full bg-primary/70 ${p ? "inset-0.5 bg-transparent ring-2 ring-destructive" : "h-2 w-2"}`} />}
          </button>
        );
      })}
    </div>
  );
}

// Square ring of 52 cells on a 14x14 grid; each seat's home column runs diagonally to the centre.
const ringXY = (c: number): [number, number] => c < 13 ? [c, 0] : c < 26 ? [13, c - 13] : c < 39 ? [13 - (c - 26), 13] : [0, 13 - (c - 39)];
const homeXY = (seat: number, k: number): [number, number] => { const d = k + 1; return [[d, d], [13 - d, d], [13 - d, 13 - d], [d, 13 - d]][seat] as [number, number]; };
function Ludo({ t, mySeat, go }: { t: Table; mySeat: number; go: (a: Act) => void }) {
  const st = t.state as (LudoState & { lastRoll?: number }) | null;
  if (!st) return null;
  const myTurn = t.status === "playing" && t.turn === mySeat;
  const can = myTurn && st.dice !== null ? movable(st, mySeat, st.dice) : [];
  const pieces: { seat: number; h: number; x: number; y: number }[] = [];
  st.horses.forEach((hs, s) => hs.forEach((p, h) => {
    let xy: [number, number];
    if (p === -1) xy = [[2, 2], [11, 2], [11, 11], [2, 11]][s]!.map((v, i) => v + (i === 0 ? (h % 2) : Math.floor(h / 2))) as [number, number];
    else if (p >= HOME_START) xy = homeXY(s, Math.min(5, p - HOME_START + (p === FINISH ? 0 : 0)));
    else xy = ringXY(cellOf(s, p)!);
    pieces.push({ seat: s, h, x: xy[0], y: xy[1] });
  }));
  return (
    <div className="space-y-2">
      <div className="relative mx-auto aspect-square w-full max-w-[340px] rounded-xl bg-[#f7f1e3] shadow-inner">
        {Array.from({ length: 52 }, (_, c) => { const [x, y] = ringXY(c); const start = c % 13 === 0; return <div key={c} className="absolute rounded-sm border border-[#0002]" style={{ left: `${x / 14 * 100}%`, top: `${y / 14 * 100}%`, width: "7.14%", height: "7.14%", background: start ? LUDO_COLORS[c / 13] : "#fff" }} />; })}
        {[0, 1, 2, 3].flatMap((s) => Array.from({ length: 6 }, (_, k) => { const [x, y] = homeXY(s, k); return <div key={`${s}${k}`} className="absolute rounded-sm opacity-40" style={{ left: `${x / 14 * 100}%`, top: `${y / 14 * 100}%`, width: "7.14%", height: "7.14%", background: LUDO_COLORS[s] }} />; }))}
        {pieces.map((p) => {
          const mine = p.seat === mySeat && can.includes(p.h);
          return <button key={`${p.seat}-${p.h}`} disabled={!mine} onClick={() => go({ action: "move", tableId: t.id, horse: p.h })}
            className={`absolute flex items-center justify-center rounded-full border-2 border-white text-[10px] shadow-md transition-all duration-500 ${mine ? "animate-pulse ring-2 ring-foreground" : ""}`}
            style={{ left: `${p.x / 14 * 100 + 0.6}%`, top: `${p.y / 14 * 100 + 0.6}%`, width: "6%", height: "6%", background: LUDO_COLORS[p.seat] }}>🐴</button>;
        })}
      </div>
      <div className="flex items-center justify-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-linear-to-br from-white to-[#e9e2d3] text-2xl font-extrabold shadow-md">{st.dice ?? st.lastRoll ?? "🎲"}</span>
        {myTurn && st.dice === null && <Btn onClick={() => go({ action: "roll", tableId: t.id })}>Gieo xúc xắc</Btn>}
        {myTurn && st.dice !== null && <p className="text-sm font-bold">Chọn ngựa đang nhấp nháy để đi</p>}
      </div>
    </div>
  );
}

export function BoardsPanel({ me, profiles }: { me: string; profiles: Profile[] }) {
  const qc = useQueryClient();
  const act = useServerFn(boardAction);
  const [openId, setOpenId] = useState<string | null>(null);
  const [game, setGame] = useState<"xiangqi" | "ludo">("xiangqi");
  const [stake, setStake] = useState("1000000");
  const [, tick] = useState(0);
  const tables = useQuery({ queryKey: ["boardTables"], queryFn: async () => (await supabase.from("board_tables").select("*").order("created_at", { ascending: false }).limit(30)).data as Table[] ?? [] });
  const table = tables.data?.find((t) => t.id === openId) ?? tables.data?.find((t) => t.seats.includes(me));
  useEffect(() => {
    const ch = supabase.channel(`boards-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "board_tables" }, () => qc.invalidateQueries({ queryKey: ["boardTables"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);
  // drive NPCs: they join after 5s and play their turns
  useEffect(() => {
    if (!table) return;
    const iv = setInterval(() => { tick((n) => n + 1); act({ data: { action: "npc_tick", tableId: table.id } }).catch(() => null); }, 2000);
    return () => clearInterval(iv);
  }, [table?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function go(data: Act, ok?: string) {
    try {
      const r = await act({ data });
      if (!r.ok) { toast.error(r.message); return null; }
      if (ok) toast.success(ok);
      qc.invalidateQueries({ queryKey: ["boardTables"] }); qc.invalidateQueries({ queryKey: ["profiles"] });
      return r;
    } catch { toast.error("Có lỗi, thử lại"); return null; }
  }

  if (!table) return (
    <>
      <Card title="🎮 Tạo bàn cờ">
        <div className="grid grid-cols-2 gap-2">
          {(["xiangqi", "ludo"] as const).map((g) => <button key={g} onClick={() => setGame(g)} className={`rounded-xl border-2 p-2 text-sm font-bold ${game === g ? "border-primary bg-secondary" : "bg-card"}`}>{GAME[g]}</button>)}
        </div>
        <MoneyInput value={stake} onChange={setStake} placeholder="Tiền cược mỗi người" />
        <Btn onClick={async () => { const r = await go({ action: "create", game, stake: Number(stake) }, "Đã tạo bàn"); if (r && "tableId" in r) setOpenId(r.tableId as string); }}>Tạo bàn</Btn>
        <p className="text-xs text-muted-foreground">Không có ai vào sau 5 giây, NPC sẽ tự ngồi vào. NPC cược bằng tiền kho bạc.</p>
      </Card>
      <Card title="Bàn cờ đang mở">
        {(tables.data ?? []).length === 0 && <p className="text-muted-foreground">Chưa có bàn nào.</p>}
        {(tables.data ?? []).map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border-2 bg-card p-2">
            <div className="min-w-0"><b>{GAME[t.game]}</b><p className="text-xs text-muted-foreground">{vnd(t.stake)} · {t.seats.filter(Boolean).length}/{t.seats.length} · {t.status === "playing" ? "đang chơi" : "chờ"}</p></div>
            <button className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground" onClick={async () => { setOpenId(t.id); if (t.status === "waiting") await go({ action: "join", tableId: t.id }); }}>{t.status === "waiting" ? "Vào" : "Xem"}</button>
          </div>
        ))}
      </Card>
    </>
  );

  const mySeat = table.seats.indexOf(me);
  const stale = table.status === "playing" && !isNpc(table.seats[table.turn]) && Date.now() - new Date(table.updated_at).getTime() > 60_000;
  return (
    <Card title={`${GAME[table.game]} · cược ${vnd(table.stake)}`}>
      <div className="grid grid-cols-2 gap-1">
        {table.seats.map((s, i) => {
          const n = seatName(s, profiles);
          return (
            <div key={i} className={`rounded-lg border-2 px-2 py-1 text-xs ${table.status === "playing" && table.turn === i ? "border-primary bg-secondary" : "bg-card"}`}
              style={table.game === "ludo" ? { borderLeft: `6px solid ${LUDO_COLORS[i]}` } : undefined}>
              {n ? <><p className="truncate font-bold">{table.game === "xiangqi" ? (i === 0 ? "🔴 " : "⚫ ") : ""}{n.label}{s === me ? " (bạn)" : ""}</p>{n.coins !== null && <p>💰 {vnd(n.coins)}</p>}{table.winner === s && table.status === "waiting" && <p>🏆 Thắng ván trước</p>}</> : <p className="text-muted-foreground">Ghế trống · NPC vào sau 5s</p>}
            </div>
          );
        })}
      </div>
      {table.log && <p className="text-center text-sm font-bold">{table.log}</p>}
      {table.status === "playing" && <p className="text-center text-xs">Tiền bàn {vnd(table.pot)}</p>}
      {table.game === "xiangqi" ? <Xiangqi t={table} mySeat={mySeat} go={go} /> : <Ludo t={table} mySeat={mySeat} go={go} />}
      {stale && <Btn variant="danger" onClick={() => go({ action: "timeout", tableId: table.id })}>Quá 60 giây — máy đi thay</Btn>}
      {table.status === "waiting" && mySeat >= 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={table.seats.filter(Boolean).length < 2} onClick={() => go({ action: "start", tableId: table.id }, "Bắt đầu!")}>Bắt đầu ván</Btn>
          <Btn variant="soft" onClick={async () => { await go({ action: "leave", tableId: table.id }); setOpenId(null); }}>Rời bàn</Btn>
        </div>
      )}
      {mySeat < 0 && <Btn variant="soft" onClick={() => setOpenId(null)}>← Danh sách bàn</Btn>}
      <p className="text-xs text-muted-foreground">{table.game === "xiangqi" ? "Đỏ đi trước. Chạm quân rồi chạm ô sáng để đi. Chiếu bí hoặc đối phương hết nước là thắng." : "Gieo 6 mới ra quân, được 6 hoặc đá ngựa thì đi tiếp. Đưa đủ 4 ngựa về chuồng là thắng."}</p>
    </Card>
  );
}
