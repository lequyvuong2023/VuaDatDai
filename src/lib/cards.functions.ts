import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HAND_SIZE, beats, classify, findMove, nextSeat, shuffledDeck, type CardGame, type Combo } from "./cards";
import { NPCS, NPC_JOIN_MS, NPC_THINK_MS, isNpc } from "./npc";
import { skipCardTurn, turnExpired, turnStart } from "./turns";
import { validStake } from "./betting";

const Input = z.object({
  action: z.enum(["create", "join", "leave", "start", "play", "pass", "timeout", "npc_tick", "bao_sam"]),
  tableId: z.string().uuid().optional(),
  game: z.enum(["tienlen", "sam"]).optional(),
  stake: z.number().int().optional(),
  name: z.string().max(40).optional(),
  cards: z.array(z.number().int().min(0).max(51)).max(13).optional(),
});

// Server-authoritative card tables: hands are private rows, every move is validated here.
export const cardAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const fail = (message: string) => ({ ok: false as const, message });

    const { data: me } = await db.from("profiles").select("approved,banned").eq("id", uid).single();
    if (!me || me.banned || !me.approved) return fail("Tài khoản chưa được vào game");

    if (data.action === "create") {
      const stake = data.stake ?? 0;
      if (!validStake(stake)) return fail("Tiền cược từ 100 nghìn đến 50 tỷ");
      const { data: t, error } = await db.from("card_tables").insert({
        game: data.game ?? "tienlen", stake, name: (data.name ?? "").trim() || "Bàn mới", created_by: uid, seats: [uid, null, null, null] as unknown as string[],
      }).select("id").single();
      return error ? fail("Không tạo được bàn") : { ok: true as const, tableId: t.id };
    }

    if (!data.tableId) return fail("Thiếu bàn");
    const { data: t } = await db.from("card_tables").select("*").eq("id", data.tableId).single();
    if (!t) return fail("Bàn không tồn tại");
    const seats = t.seats as (string | null)[];
    const mySeat = seats.indexOf(uid);
    const game = t.game as CardGame;
    const save = async (patch: Record<string, unknown>) => {
      const { data: rows } = await db.from("card_tables").update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", t.id).eq("updated_at", t.updated_at).select("id");
      return rows?.length ? { ok: true as const } : fail("Bàn vừa thay đổi, thử lại");
    };

    const age = Date.now() - new Date(t.updated_at).getTime();
    if (data.action === "npc_tick") {
      if (t.status === "waiting") {
        const free = seats.indexOf(null);
        if (free < 0 || age < NPC_JOIN_MS || !seats.some((x) => x && !isNpc(x))) return { ok: true as const };
        const npc = NPCS.find((n) => !seats.includes(n.id));
        if (!npc) return { ok: true as const };
        seats[free] = npc.id;
        return save({ seats, log: `${npc.name} vào bàn` });
      }
      if (!isNpc(seats[t.turn]) || age < NPC_THINK_MS) return { ok: true as const };
    }
    if (data.action === "join") {
      if (t.status !== "waiting") return fail("Ván đang chơi, chờ ván sau");
      if (mySeat >= 0) return { ok: true as const };
      const free = seats.indexOf(null);
      if (free < 0) return fail("Bàn đã đủ 4 người");
      seats[free] = uid;
      return save({ seats });
    }
    if (data.action === "leave") {
      if (mySeat < 0) return { ok: true as const };
      if (t.status === "playing") {
        // Leaving mid-game forfeits the stake; an NPC takes over the seat so the others are not stuck.
        const others = seats.filter((s, i) => i !== mySeat && s && !isNpc(s));
        if (!others.length) { await db.from("card_hands").delete().eq("table_id", t.id); await db.from("card_tables").delete().eq("id", t.id); if (t.pot) await db.rpc("npc_win", { _pot: t.pot }); return { ok: true as const }; }
        const npc = NPCS.find((n) => !seats.includes(n.id));
        if (!npc) return fail("Chưa rời được, thử lại");
        seats[mySeat] = npc.id;
        await db.from("card_hands").update({ user_id: npc.id }).eq("table_id", t.id).eq("seat", mySeat);
        return save({ seats, log: `Một người rời bàn, ${npc.name} chơi thay` });
      }
      seats[mySeat] = null;
      if (seats.every((s) => !s || isNpc(s))) { await db.from("card_hands").delete().eq("table_id", t.id); await db.from("card_tables").delete().eq("id", t.id); return { ok: true as const }; }
      return save({ seats });
    }
    if (data.action === "start") {
      if (mySeat < 0) return fail("Bạn chưa ngồi vào bàn");
      if (t.status === "playing") return fail("Ván đang chơi");
      const players = seats.filter((s): s is string => !!s);
      if (players.length < 2) return fail("Cần ít nhất 2 người");
      const humans = players.filter((p) => !isNpc(p));
      const npcCount = players.length - humans.length;
      let npcPaid = 0;
      if (npcCount) { const { data: okStake } = await db.rpc("npc_stake", { _amount: t.stake * npcCount }); if (okStake) npcPaid = t.stake * npcCount; }
      const { error } = await db.rpc("card_charge", { _users: humans, _stake: t.stake });
      if (error) { if (npcPaid) await db.rpc("npc_win", { _pot: npcPaid }); return fail(error.message); }
      const deck = shuffledDeck();
      const size = HAND_SIZE[game];
      const counts = [0, 0, 0, 0];
      const hands: { table_id: string; seat: number; user_id: string; cards: number[] }[] = [];
      let k = 0, lowSeat = 0, low = 99;
      seats.forEach((s, i) => {
        if (!s) return;
        const cards = deck.slice(k * size, (k + 1) * size).sort((a, b) => a - b); k++;
        counts[i] = size; hands.push({ table_id: t.id, seat: i, user_id: s, cards });
        const first = cards[0];
        if (first !== undefined && first < low) { low = first; lowSeat = i; }
      });
      await db.from("card_hands").delete().eq("table_id", t.id);
      await db.from("card_hands").insert(hands);
      return save({ status: "playing", counts, turn: lowSeat, last_play: null, passed: [], pot: t.stake * humans.length + npcPaid, winner: null, sam_caller: null, log: "Ván mới bắt đầu" });
    }

    if (t.status !== "playing") return fail("Ván chưa bắt đầu");
    const last = t.last_play as { seat: number; cards: number[] } | null;
    const passed = (t.passed ?? []) as number[];
    if (turnExpired(game, turnStart(t.updated_at))) {
      return save({ ...skipCardTurn(t.turn, seats, passed, last), log: "Hết giờ — bỏ lượt" });
    }
    if (data.action === "timeout") return fail("Chưa hết giờ");
    const samCaller = (t as { sam_caller?: number | null }).sam_caller ?? null;
    if (data.action === "bao_sam") {
      // Báo Sâm: only before anyone plays; caller leads and must go out without being blocked.
      if (game !== "sam") return fail("Chỉ Sâm lốc mới báo sâm");
      if (mySeat < 0) return fail("Bạn chưa ngồi vào bàn");
      if (samCaller !== null) return fail("Đã có người báo sâm");
      if (last || (t.counts as number[]).some((c, i) => seats[i] && c !== HAND_SIZE.sam)) return fail("Đã hết thời gian báo sâm");
      return save({ sam_caller: mySeat, turn: mySeat, passed: [], log: "BÁO SÂM!" });
    }
    let seat = mySeat;
    let action = data.action;
    let cards = data.cards ?? [];

    if (action === "npc_tick") {
      seat = t.turn;
      const { data: h } = await db.from("card_hands").select("cards").eq("table_id", t.id).eq("seat", seat).single();
      const mv = findMove((h?.cards ?? []) as number[], last ? classify(last.cards) : null, game);
      if (mv) { action = "play"; cards = mv; } else action = "pass";
    } else if (seat !== t.turn) return fail("Chưa tới lượt bạn");

    if (action === "pass") {
      if (!last) return fail("Bạn đang đi đầu, phải đánh");
      const np = [...passed, seat];
      const nx = nextSeat(seat, seats, np);
      if (nx === null || nx === last.seat) return save({ passed: [], last_play: null, turn: last.seat, log: "Vòng mới" });
      return save({ passed: np, turn: nx });
    }

    const { data: hand } = await db.from("card_hands").select("cards,user_id").eq("table_id", t.id).eq("seat", seat).single();
    const have = (hand?.cards ?? []) as number[];
    if (!cards.length || !cards.every((c) => have.includes(c))) return fail("Bài không có trên tay");
    const combo = classify(cards);
    const prev: Combo | null = last ? classify(last.cards) : null;
    if (!combo || !beats(prev, combo, game)) return fail(game === "tienlen" ? "Không chặn được (miền Bắc phải cùng chất / cùng màu)" : "Không chặn được");
    if (samCaller !== null && seat !== samCaller && last) {
      // Someone blocked the Sâm call: the blocker takes the whole pot.
      const winner = seats[seat];
      if (!winner) return fail("Ghế không có người chơi");
      const r = await save({ status: "waiting", last_play: { seat, cards }, winner, pot: 0, log: "Chặn được Sâm! Người báo sâm thua" });
      if (r.ok) {
        if (isNpc(winner)) await db.rpc("npc_win", { _pot: t.pot });
        else await db.rpc("card_payout", { _user: winner, _pot: t.pot, _stake: t.stake });
      }
      return r;
    }
    const rest = have.filter((c) => !cards.includes(c));
    await db.from("card_hands").update({ cards: rest }).eq("table_id", t.id).eq("seat", seat);
    const counts = [...(t.counts as number[])]; counts[seat] = rest.length;
    if (rest.length === 0) {
      const winner = seats[seat];
      if (!winner) return fail("Ghế không có người chơi");
      const r = await save({ status: "waiting", counts, last_play: { seat, cards }, winner, pot: 0, log: samCaller === seat ? "Thắng Sâm!" : "Có người về nhất!" });
      if (r.ok) {
        if (isNpc(winner)) await db.rpc("npc_win", { _pot: t.pot });
        else await db.rpc("card_payout", { _user: winner, _pot: t.pot, _stake: t.stake });
      }
      return r;
    }
    const nx = nextSeat(seat, seats, passed);
    return save({ counts, last_play: { seat, cards }, turn: nx ?? seat, passed: nx === null ? [] : passed });
  });
