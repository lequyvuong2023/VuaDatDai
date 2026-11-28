import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cardAction } from "@/lib/cards.functions";
import { GAME_NAME, isRed, label, type CardGame } from "@/lib/cards";
import { vnd } from "@/lib/game";
import { npcName } from "@/lib/npc";
import { Btn, Card, MoneyInput } from "./ui";
import { TurnClock } from "./turn-clock";
import { turnStart, turnExpired, type TimedGame } from "@/lib/turns";
import { Button } from "@/components/ui/button";

type Profile = { id: string; username: string; coins: number; outfit: string | null };
type Table = { id: string; game: string; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; last_play: { seat: number; cards: number[] } | null; passed: number[]; counts: number[]; pot: number; winner: string | null; log: string | null; updated_at: string };

const OUTFIT_ICON: Record<string, string> = { ao_thun: "👕", ao_ba_ba: "👚", hoodie: "🧥", dong_phuc: "🦺", ao_dai: "👘", vest: "🤵" };

function CardFace({ c, on, onClick }: { c: number; on?: boolean; onClick?: () => void }) {
  return (
    <Button type="button" variant="ghost" aria-label={label(c)} onClick={onClick} className={`relative h-16 w-11 shrink-0 rounded-md border bg-linear-to-br from-playing-card to-playing-card-shade font-bold shadow-md transition ${isRed(c) ? "text-piece-red" : "text-piece-black"} ${on ? "-translate-y-3 ring-2 ring-primary" : ""}`}>
      <span className="absolute left-1 top-0.5 text-[11px] leading-none">{label(c)}</span>
      <span className="text-xl">{label(c).slice(-1)}</span>
    </Button>
  );
}

export function CardsPanel({ me, profiles }: { me: string; profiles: Profile[] }) {
  const qc = useQueryClient();
  const act = useServerFn(cardAction);
  const [openId, setOpenId] = useState<string | null>(null);
  const [game, setGame] = useState<CardGame>("tienlen");
  const [stake, setStake] = useState("1000000");
  const [pick, setPick] = useState<number[]>([]);

  const tables = useQuery({ queryKey: ["cardTables"], queryFn: async () => (await supabase.from("card_tables").select("*").order("created_at", { ascending: false }).limit(30)).data as Table[] ?? [] });
  const table = tables.data?.find((t) => t.id === openId) ?? tables.data?.find((t) => t.seats.includes(me) && t.status === "playing");
  const hand = useQuery({ queryKey: ["hand", table?.id, table?.updated_at], enabled: !!table, queryFn: async () => { if (!table) return []; return (await supabase.from("card_hands").select("cards").eq("table_id", table.id).eq("user_id", me).maybeSingle()).data?.cards ?? []; } });
  async function go(data: { action: "create" | "join" | "leave" | "start" | "play" | "pass" | "timeout" | "npc_tick"; tableId?: string; game?: CardGame; stake?: number; name?: string; cards?: number[] }, ok?: string) {
    try {
      const r = await act({ data });
      if (!r.ok) { toast.error(r.message); return null; }
      if (ok) toast.success(ok);
      qc.invalidateQueries({ queryKey: ["cardTables"] }); qc.invalidateQueries({ queryKey: ["profiles"] });
      return r;
    } catch { toast.error("Có lỗi, thử lại"); return null; }
  }
  const person = (id: string | null): Profile | undefined => {
    const n = id ? npcName(id) : undefined;
    if (n) return { id: n.id, username: `${n.name} (NPC)`, coins: -1, outfit: null };
    return profiles.find((p) => p.id === id);
  };
  useEffect(() => { setPick([]); }, [table?.id, table?.turn, table?.updated_at]);

  useEffect(() => {
    if (!table) return;
    const iv = setInterval(() => { act({ data: { action: "npc_tick", tableId: table.id } }).catch(() => null); }, 2000);
    return () => clearInterval(iv);
  }, [table?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!table) return (
    <>
      <Card title="🃏 Tạo bàn bài">
        <div className="grid grid-cols-2 gap-2">
          {(["tienlen", "sam"] as const).map((g) => <Button variant="outline" key={g} onClick={() => setGame(g)} className={`rounded-lg border-2 p-2 text-sm font-bold ${game === g ? "border-primary bg-secondary" : "bg-card"}`}>{GAME_NAME[g]}</Button>)}
        </div>
        <MoneyInput value={stake} onChange={setStake} placeholder="Tiền cược mỗi người" />
        <Btn onClick={async () => { const r = await go({ action: "create", game, stake: Number(stake), name: `Bàn của ${person(me)?.username ?? ""}` }, "Đã tạo bàn"); if (r && "tableId" in r) setOpenId(r.tableId as string); }}>Tạo bàn</Btn>
        <p className="text-xs text-muted-foreground">2–4 người. Người về nhất ăn cả tiền cược, nộp 10% thuế phần thắng cho kho bạc.</p>
      </Card>
      <Card title="Bàn đang mở">
        {(tables.data ?? []).length === 0 && <p className="text-muted-foreground">Chưa có bàn nào.</p>}
        {(tables.data ?? []).map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border-2 bg-card p-2">
            <div className="min-w-0"><b className="truncate">{GAME_NAME[t.game as CardGame]}</b><p className="text-xs text-muted-foreground">{t.name} · {vnd(t.stake)} · {t.seats.filter(Boolean).length}/4 · {t.status === "playing" ? "đang chơi" : "chờ"}</p></div>
            <Button className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground" onClick={async () => { setOpenId(t.id); if (t.status === "waiting") await go({ action: "join", tableId: t.id }); }}>{t.status === "waiting" ? "Vào" : "Xem"}</Button>
          </div>
        ))}
      </Card>
    </>
  );

  const mySeat = table.seats.indexOf(me);
  const myTurn = table.status === "playing" && table.turn === mySeat;
  const expired = () => turnExpired(table.game as TimedGame, turnStart(table.updated_at));
  const cards = (hand.data ?? []) as number[];
  return (
    <Card title={`🃏 ${GAME_NAME[table.game as CardGame]} · cược ${vnd(table.stake)}`}>
      {table.status === "playing" && <TurnClock game={table.game as TimedGame} start={turnStart(table.updated_at)} name={person(table.seats[table.turn] ?? null)?.username ?? "Đang chơi"} mine={myTurn} />}
      <div className="grid grid-cols-2 gap-2">
        {table.seats.map((s, i) => {
          const p = person(s);
          return (
            <div key={i} className={`rounded-lg border-2 p-2 text-xs ${table.status === "playing" && table.turn === i ? "border-primary bg-secondary" : "bg-card"}`}>
              {p ? <>
                <p className="truncate text-sm font-bold">{p.coins < 0 ? "🤖" : OUTFIT_ICON[p.outfit ?? ""] ?? "🧑"} {p.username}{s === me ? " (bạn)" : ""}</p>
                {p.coins >= 0 ? <p>💰 {vnd(Number(p.coins))}</p> : <p>🤖 Người chơi máy</p>}
                <p>{table.status === "playing" ? `🂠 ${table.counts[i]} lá${table.passed.includes(i) ? " · bỏ lượt" : ""}` : table.winner === s ? "🏆 Về nhất ván trước" : "Sẵn sàng"}</p>
              </> : <p className="text-muted-foreground">Ghế trống · NPC vào sau 5s</p>}
            </div>
          );
        })}
      </div>
      {table.status === "playing" && <p className="text-center">Tiền bàn: <b>{vnd(table.pot)}</b></p>}
      <div className="flex min-h-16 flex-wrap items-center justify-center gap-1 rounded-lg bg-game-felt p-2">
        {table.last_play ? <>{table.last_play.cards.map((c) => <CardFace key={c} c={c} />)}<span className="w-full text-center text-xs text-game-felt-foreground">{person(table.seats[table.last_play.seat] ?? null)?.username} vừa đánh</span></> : <span className="text-xs text-game-felt-foreground">{table.status === "playing" ? "Vòng mới — người đi đầu đánh bất kỳ" : table.log ?? "Chờ bắt đầu"}</span>}
      </div>
      {mySeat >= 0 && cards.length > 0 && (
        <div className="flex gap-1 overflow-x-auto pb-1 pt-3">
          {cards.map((c) => <CardFace key={c} c={c} on={pick.includes(c)} onClick={() => setPick((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c])} />)}
        </div>
      )}
      {table.status === "playing" && mySeat >= 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={!myTurn || !pick.length} onClick={async () => { if (expired()) return; if (await go({ action: "play", tableId: table.id, cards: pick })) setPick([]); }}>{myTurn ? "Đánh" : "Chờ lượt"}</Btn>
          <Btn variant="soft" disabled={!myTurn || !table.last_play} onClick={() => go({ action: "pass", tableId: table.id })}>Bỏ lượt</Btn>
        </div>
      )}
      {table.status === "waiting" && mySeat >= 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={table.seats.filter(Boolean).length < 2} onClick={() => go({ action: "start", tableId: table.id }, "Chia bài!")}>Bắt đầu ván</Btn>
        </div>
      )}
      <Btn variant="soft" onClick={async () => {
        if (mySeat >= 0) {
          if (table.status === "playing" && !window.confirm("Thoát khi đang chơi sẽ mất tiền cược, NPC sẽ chơi thay bạn. Thoát?")) return;
          if (!(await go({ action: "leave", tableId: table.id }))) return;
        }
        setOpenId(null); setPick([]); qc.invalidateQueries({ queryKey: ["cardTables"] });
      }}>🚪 Thoát phòng về sảnh</Btn>
      <p className="text-xs text-muted-foreground">{table.game === "tienlen" ? "Miền Bắc: chặn lá đơn phải cùng chất, đôi cùng màu, sảnh cùng chất. Tứ quý / 3 đôi thông chặt heo." : "Sâm lốc: 10 lá, so theo số, không xét chất. Tứ quý chặt heo."}</p>
    </Card>
  );
}
