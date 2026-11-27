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

type Profile = { id: string; username: string; coins: number; outfit: string | null };
type Table = { id: string; game: string; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; last_play: { seat: number; cards: number[] } | null; passed: number[]; counts: number[]; pot: number; winner: string | null; log: string | null; updated_at: string };

const OUTFIT_ICON: Record<string, string> = { ao_thun: "👕", ao_ba_ba: "👚", hoodie: "🧥", dong_phuc: "🦺", ao_dai: "👘", vest: "🤵" };

function CardFace({ c, on, onClick }: { c: number; on?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={`relative h-16 w-11 shrink-0 rounded-md border bg-linear-to-br from-white to-[#f1ede4] font-bold shadow-md transition ${isRed(c) ? "text-[#c8102e]" : "text-[#111]"} ${on ? "-translate-y-3 ring-2 ring-primary" : ""}`}>
      <span className="absolute left-1 top-0.5 text-[11px] leading-none">{label(c)}</span>
      <span className="text-xl">{label(c).slice(-1)}</span>
    </button>
  );
}

export function CardsPanel({ me, profiles }: { me: string; profiles: Profile[] }) {
  const qc = useQueryClient();
  const act = useServerFn(cardAction);
  const [openId, setOpenId] = useState<string | null>(null);
  const [game, setGame] = useState<CardGame>("tienlen");
  const [stake, setStake] = useState("1000000");
  const [pick, setPick] = useState<number[]>([]);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);

  const tables = useQuery({ queryKey: ["cardTables"], queryFn: async () => (await supabase.from("card_tables").select("*").order("created_at", { ascending: false }).limit(30)).data as Table[] ?? [] });
  const table = tables.data?.find((t) => t.id === openId) ?? tables.data?.find((t) => t.seats.includes(me));
  const hand = useQuery({ queryKey: ["hand", table?.id, table?.updated_at], enabled: !!table, queryFn: async () => (await supabase.from("card_hands").select("cards").eq("table_id", table!.id).eq("user_id", me).maybeSingle()).data?.cards ?? [] });
  useEffect(() => {
    const ch = supabase.channel(`cards-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "card_tables" }, () => qc.invalidateQueries({ queryKey: ["cardTables"] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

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
  useEffect(() => {
    if (!table) return;
    const iv = setInterval(() => { act({ data: { action: "npc_tick", tableId: table.id } }).catch(() => null); }, 2000);
    return () => clearInterval(iv);
  }, [table?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!table) return (
    <>
      <Card title="🃏 Tạo bàn bài">
        <div className="grid grid-cols-2 gap-2">
          {(["tienlen", "sam"] as const).map((g) => <button key={g} onClick={() => setGame(g)} className={`rounded-xl border-2 p-2 text-sm font-bold ${game === g ? "border-primary bg-secondary" : "bg-card"}`}>{GAME_NAME[g]}</button>)}
        </div>
        <MoneyInput value={stake} onChange={setStake} placeholder="Tiền cược mỗi người" />
        <Btn onClick={async () => { const r = await go({ action: "create", game, stake: Number(stake), name: `Bàn của ${person(me)?.username ?? ""}` }, "Đã tạo bàn"); if (r && "tableId" in r) setOpenId(r.tableId as string); }}>Tạo bàn</Btn>
        <p className="text-xs text-muted-foreground">2–4 người. Người về nhất ăn cả tiền cược, nộp 10% thuế phần thắng cho kho bạc.</p>
      </Card>
      <Card title="Bàn đang mở">
        {(tables.data ?? []).length === 0 && <p className="text-muted-foreground">Chưa có bàn nào.</p>}
        {(tables.data ?? []).map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border-2 bg-card p-2">
            <div className="min-w-0"><b className="truncate">{GAME_NAME[t.game as CardGame]}</b><p className="text-xs text-muted-foreground">{t.name} · {vnd(t.stake)} · {t.seats.filter(Boolean).length}/4 · {t.status === "playing" ? "đang chơi" : "chờ"}</p></div>
            <button className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground" onClick={async () => { setOpenId(t.id); if (t.status === "waiting") await go({ action: "join", tableId: t.id }); }}>{t.status === "waiting" ? "Vào" : "Xem"}</button>
          </div>
        ))}
      </Card>
    </>
  );

  const mySeat = table.seats.indexOf(me);
  const myTurn = table.status === "playing" && table.turn === mySeat;
  const stale = table.status === "playing" && Date.now() - new Date(table.updated_at).getTime() > 45_000;
  const cards = (hand.data ?? []) as number[];
  return (
    <Card title={`🃏 ${GAME_NAME[table.game as CardGame]} · cược ${vnd(table.stake)}`}>
      <div className="grid grid-cols-2 gap-2">
        {table.seats.map((s, i) => {
          const p = person(s);
          return (
            <div key={i} className={`rounded-xl border-2 p-2 text-xs ${table.status === "playing" && table.turn === i ? "border-primary bg-secondary" : "bg-card"}`}>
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
      <div className="flex min-h-16 flex-wrap items-center justify-center gap-1 rounded-xl bg-[#2f6b4f] p-2">
        {table.last_play ? <>{table.last_play.cards.map((c) => <CardFace key={c} c={c} />)}<span className="w-full text-center text-xs text-background">{person(table.seats[table.last_play.seat] ?? null)?.username} vừa đánh</span></> : <span className="text-xs text-background">{table.status === "playing" ? "Vòng mới — người đi đầu đánh bất kỳ" : table.log ?? "Chờ bắt đầu"}</span>}
      </div>
      {mySeat >= 0 && cards.length > 0 && (
        <div className="flex gap-1 overflow-x-auto pb-1 pt-3">
          {cards.map((c) => <CardFace key={c} c={c} on={pick.includes(c)} onClick={() => setPick((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c])} />)}
        </div>
      )}
      {table.status === "playing" && mySeat >= 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={!myTurn || !pick.length} onClick={async () => { if (await go({ action: "play", tableId: table.id, cards: pick })) setPick([]); }}>{myTurn ? "Đánh" : "Chờ lượt"}</Btn>
          <Btn variant="soft" disabled={!myTurn || !table.last_play} onClick={() => go({ action: "pass", tableId: table.id })}>Bỏ lượt</Btn>
        </div>
      )}
      {stale && <Btn variant="danger" onClick={() => go({ action: "timeout", tableId: table.id })}>Người chơi quá 45 giây — tự động đi thay</Btn>}
      {table.status === "waiting" && mySeat >= 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={table.seats.filter(Boolean).length < 2} onClick={() => go({ action: "start", tableId: table.id }, "Chia bài!")}>Bắt đầu ván</Btn>
          <Btn variant="soft" onClick={async () => { await go({ action: "leave", tableId: table.id }); setOpenId(null); }}>Rời bàn</Btn>
        </div>
      )}
      {mySeat < 0 && <Btn variant="soft" onClick={() => setOpenId(null)}>← Danh sách bàn</Btn>}
      <p className="text-xs text-muted-foreground">{table.game === "tienlen" ? "Miền Bắc: chặn lá đơn phải cùng chất, đôi cùng màu, sảnh cùng chất. Tứ quý / 3 đôi thông chặt heo." : "Sâm lốc: 10 lá, so theo số, không xét chất. Tứ quý chặt heo."}</p>
    </Card>
  );
}
