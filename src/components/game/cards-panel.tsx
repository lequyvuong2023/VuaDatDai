import { useEffect, useRef, useState } from "react";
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
import { CardTable } from "./card-table";
import { useFeatureClose } from "@/hooks/use-feature-close";

type Profile = { id: string; username: string; coins: number; outfit: string | null };
type Table = { id: string; game: string; name: string; stake: number; seats: (string | null)[]; status: string; turn: number; last_play: { seat: number; cards: number[] } | null; passed: number[]; counts: number[]; pot: number; winner: string | null; log: string | null; updated_at: string; sam_caller?: number | null };

const OUTFIT_ICON: Record<string, string> = { ao_thun: "👕", ao_ba_ba: "👚", hoodie: "🧥", dong_phuc: "🦺", ao_dai: "👘", vest: "🤵" };

function CardFace({ c, on, onClick }: { c: number; on?: boolean; onClick?: () => void }) {
  return (
    <Button type="button" variant="ghost" aria-label={label(c)} onClick={onClick} className={`relative h-16 w-11 shrink-0 rounded-md border bg-linear-to-br from-playing-card to-playing-card-shade font-bold shadow-md transition ${isRed(c) ? "text-piece-red" : "text-piece-black"} ${on ? "-translate-y-3 ring-2 ring-primary" : ""}`}>
      <span className="absolute left-1 top-0.5 text-[11px] leading-none">{label(c)}</span>
      <span className="text-xl">{label(c).slice(-1)}</span>
    </Button>
  );
}

export function CardsPanel({ me, profiles, initialTableId=null }: { me: string; profiles: Profile[]; initialTableId?:string|null }) {
  const qc = useQueryClient();
  const act = useServerFn(cardAction);
  const [openId, setOpenId] = useState<string | null>(initialTableId);
  const [game, setGame] = useState<CardGame>("tienlen");
  const [stake, setStake] = useState("1000000");
  const [pick, setPick] = useState<number[]>([]);
  const actionLock = useRef(false);
  useEffect(() => { setOpenId(initialTableId); }, [initialTableId]);

  const tables = useQuery({ queryKey: ["cardTables"], queryFn: async () => (await supabase.from("card_tables").select("*").order("created_at", { ascending: false }).limit(30)).data as Table[] ?? [] });
  const selected = useQuery({ queryKey: ["selectedCardTable", openId], enabled: !!openId, queryFn: async () => {
    if (!openId) return null;
    const r = await supabase.from("card_tables").select("*").eq("id", openId).maybeSingle();
    if (r.error) throw r.error;
    return r.data as Table | null;
  } });
  const table = tables.data?.find((t) => t.id === openId) ?? selected.data ?? tables.data?.find((t) => t.seats.includes(me) && t.status === "playing");
  const ownCount = table?.counts[table.seats.indexOf(me)] ?? 0;
  const hand = useQuery({ queryKey: ["hand", table?.id, me, table?.status, ownCount], enabled: table?.status === "playing" && table.seats.includes(me), queryFn: async () => {
    if (!table) return [];
    const r = await supabase.from("card_hands").select("cards").eq("table_id", table.id).eq("user_id", me).maybeSingle();
    if (r.error) throw r.error;
    return r.data?.cards ?? [];
  } });
  async function go(data: { action: "create" | "join" | "leave" | "start" | "play" | "pass" | "timeout" | "npc_tick" | "bao_sam"; tableId?: string; game?: CardGame; stake?: number; name?: string; cards?: number[] }, ok?: string) {
    if (actionLock.current) return null;
    actionLock.current = true;
    try {
      const r = await act({ data });
      if (!r.ok) { toast.error(r.message); return null; }
      if (ok) toast.success(ok);
      void qc.invalidateQueries({ queryKey: ["cardTables"] });
      if (data.action === "start" || data.action === "leave") void qc.invalidateQueries({ queryKey: ["profiles"] });
      return r;
    } catch { toast.error("Có lỗi, thử lại"); return null; }
    finally { actionLock.current = false; }
  }
  const person = (id: string | null): Profile | undefined => {
    const n = id ? npcName(id) : undefined;
    if (n) return { id: n.id, username: `${n.name} (NPC)`, coins: -1, outfit: null };
    return profiles.find((p) => p.id === id);
  };
  useEffect(() => { setPick([]); }, [table?.id, table?.turn, table?.updated_at]);
  async function leaveTable() {
    if (actionLock.current) return false;
    if (table?.seats.includes(me)) {
      if (table.status === "playing" && !window.confirm("Thoát khi đang chơi sẽ mất tiền cược, NPC sẽ chơi thay bạn. Thoát?")) return false;
      if (!(await go({ action: "leave", tableId: table.id }))) return false;
      // Refresh before clearing selection; stale playing rows must not reopen us.
      await qc.invalidateQueries({ queryKey: ["cardTables"] });
    }
    if (table) qc.removeQueries({ queryKey: ["selectedCardTable", table.id], exact: true });
    setOpenId(null); setPick([]);
    return true;
  }
  useFeatureClose(leaveTable);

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

  const cards = (table.status === "playing" ? hand.data ?? [] : []) as number[];
  return <CardTable table={table} me={me} cards={cards} person={person} go={go} onExit={() => { void leaveTable(); }} />;
}
