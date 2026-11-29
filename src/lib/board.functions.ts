import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { NPCS, NPC_JOIN_MS, NPC_THINK_MS, isNpc } from "./npc";
import { initialBoard, isLegal, legalMoves, apply, inCheck, npcMove, type Board, type Side } from "./xiangqi";
import { hasWon, initialLudo, moveHorse, movable, npcPick, type LudoState } from "./ludo";
import { followingSeat, turnExpired, turnStart } from "./turns";
import { validStake } from "./betting";

const Input = z.object({
  action: z.enum(["create", "join", "leave", "start", "move", "roll", "npc_tick", "timeout"]),
  tableId: z.string().uuid().optional(),
  game: z.enum(["xiangqi", "ludo"]).optional(),
  stake: z.number().int().optional(),
  name: z.string().max(40).optional(),
  from: z.number().int().min(0).max(89).optional(),
  to: z.number().int().min(0).max(89).optional(),
  horse: z.number().int().min(0).max(3).optional(),
});
const SEATS = { xiangqi: 2, ludo: 4 } as const;

// Server-authoritative cờ tướng / cờ cá ngựa tables, with NPCs that join after 5s and play their own turns.
export const boardAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const fail = (message: string) => ({ ok: false as const, message });
    const { data: me } = await db.from("profiles").select("approved,banned").eq("id", uid).single();
    if (!me || me.banned || !me.approved) return fail("Tài khoản chưa được vào game");

    if (data.action === "create") {
      const game = data.game ?? "xiangqi";
      const stake = data.stake ?? 0;
      if (!validStake(stake)) return fail("Tiền cược từ 100 nghìn đến 50 tỷ");
      const seats = Array(SEATS[game]).fill(null); seats[0] = uid;
      const { data: t, error } = await db.from("board_tables").insert({ game, stake, seats, name: (data.name ?? "").trim() || "Bàn cờ", created_by: uid }).select("id").single();
      return error ? fail("Không tạo được bàn") : { ok: true as const, tableId: t.id };
    }
    if (!data.tableId) return fail("Thiếu bàn");
    const { data: t } = await db.from("board_tables").select("*").eq("id", data.tableId).single();
    if (!t) return fail("Bàn không tồn tại");
    const seats = t.seats as (string | null)[];
    const mySeat = seats.indexOf(uid);
    const age = Date.now() - new Date(t.updated_at).getTime();
    const save = async (patch: Record<string, unknown>) => {
      const { data: rows } = await db.from("board_tables").update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", t.id).eq("updated_at", t.updated_at).select("id");
      return rows?.length ? { ok: true as const } : fail("Bàn vừa thay đổi, thử lại");
    };
    const finish = async (winnerSeat: number, state: unknown, log: string) => {
      const winner = seats[winnerSeat];
      if (!winner) return fail("Ghế không có người chơi");
      const r = await save({ status: "waiting", state, winner, pot: 0, log });
      if (r.ok) {
        if (isNpc(winner)) await db.rpc("npc_win", { _pot: t.pot });
        else await db.rpc("card_payout", { _user: winner, _pot: t.pot, _stake: t.stake });
      }
      return r;
    };
    const nextLudoSeat = (from: number) => followingSeat(from, seats);

    let action = data.action;
    if (action === "npc_tick") {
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

    if (action === "join") {
      if (t.status !== "waiting") return fail("Ván đang chơi");
      if (mySeat >= 0) return { ok: true as const };
      let free = seats.indexOf(null);
      if (free < 0) free = seats.findIndex((s) => isNpc(s)); // a real player replaces an NPC
      if (free < 0) return fail("Bàn đã đủ người");
      seats[free] = uid; return save({ seats });
    }
    if (action === "leave") {
      if (mySeat < 0) return { ok: true as const };
      if (t.status === "playing") {
        // Leaving mid-game forfeits the stake; an NPC takes over the seat so the others are not stuck.
        const others = seats.filter((s, i) => i !== mySeat && s && !isNpc(s));
        if (!others.length) { await db.from("board_tables").delete().eq("id", t.id); if (t.pot) await db.rpc("npc_win", { _pot: t.pot }); return { ok: true as const }; }
        const npc = NPCS.find((n) => !seats.includes(n.id));
        if (!npc) return fail("Chưa rời được, thử lại");
        seats[mySeat] = npc.id;
        return save({ seats, log: `Một người rời bàn, ${npc.name} chơi thay` });
      }
      seats[mySeat] = null;
      if (seats.every((s) => !s || isNpc(s))) { await db.from("board_tables").delete().eq("id", t.id); return { ok: true as const }; }
      return save({ seats });
    }
    if (action === "start") {
      if (mySeat < 0) return fail("Bạn chưa ngồi vào bàn");
      if (t.status === "playing") return fail("Ván đang chơi");
      const players = seats.filter((s): s is string => !!s);
      if (t.game === "xiangqi" ? players.length < 2 : players.length < 2) return fail("Cần đủ người (hoặc chờ NPC vào)");
      const humans = players.filter((p) => !isNpc(p));
      const npcCount = players.length - humans.length;
      let npcPaid = 0;
      if (npcCount) { const { data: okStake } = await db.rpc("npc_stake", { _amount: t.stake * npcCount }); if (okStake) npcPaid = t.stake * npcCount; }
      const { error } = await db.rpc("card_charge", { _users: humans, _stake: t.stake });
      if (error) { if (npcPaid) await db.rpc("npc_win", { _pot: npcPaid }); return fail(error.message); }
      const state = t.game === "xiangqi" ? { board: initialBoard(), last: null } : { ...initialLudo(), turnStartedAt: Date.now() };
      const first = t.game === "xiangqi" ? 0 : seats.findIndex((s) => !!s);
      return save({ status: "playing", state, turn: first, pot: t.stake * humans.length + npcPaid, winner: null, log: "Ván mới bắt đầu" });
    }

    if (t.status !== "playing") return fail("Ván chưa bắt đầu");
    const startedAt = turnStart(t.updated_at, t.state);
    if (turnExpired(t.game as "xiangqi" | "ludo", startedAt)) {
      const state = t.game === "ludo" ? { ...(t.state as unknown as LudoState), dice: null, turnStartedAt: Date.now() } : t.state;
      return save({ state, turn: followingSeat(t.turn, seats), log: "Hết giờ — bỏ lượt" });
    }
    if (action === "timeout") return fail("Chưa hết giờ");
    const seat = action === "npc_tick" ? t.turn : mySeat;
    if (action !== "npc_tick" && seat !== t.turn) return fail("Chưa tới lượt bạn");

    if (t.game === "xiangqi") {
      const st = t.state as unknown as { board: Board; last: { from: number; to: number } | null };
      const side: Side = seat === 0 ? "r" : "b";
      let m = action === "move" && data.from !== undefined && data.to !== undefined ? { from: data.from, to: data.to } : null;
      if (action === "npc_tick") m = npcMove(st.board, side);
      if (!m || !isLegal(st.board, side, m)) return fail("Nước đi không hợp lệ");
      const board = apply(st.board, m);
      const opp: Side = side === "r" ? "b" : "r";
      if (legalMoves(board, opp).length === 0) return finish(seat, { board, last: m }, inCheck(board, opp) ? "Chiếu bí!" : "Hết nước đi!");
      return save({ state: { board, last: m }, turn: 1 - seat, log: inCheck(board, opp) ? "Chiếu tướng!" : null });
    }

    // ludo
    const st = t.state as unknown as LudoState;
    if (action === "npc_tick") action = st.dice === null ? "roll" : "move";
    if (action === "roll") {
      if (st.dice !== null) return fail("Đã gieo, hãy đi quân");
      const dice = 1 + Math.floor(Math.random() * 6);
      if (!movable(st, seat, dice).length) return save({ state: { ...st, dice: null, lastRoll: dice, turnStartedAt: Date.now() }, turn: dice === 6 ? seat : nextLudoSeat(seat), log: `Gieo ${dice}, không đi được` });
      return save({ state: { ...st, dice, lastRoll: dice, turnStartedAt: startedAt }, log: `Gieo được ${dice}` });
    }
    if (st.dice === null) return fail("Hãy gieo xúc xắc trước");
    const h = isNpc(seats[seat]) ? npcPick(st, seat, st.dice) : data.horse;
    if (h === null || h === undefined || !movable(st, seat, st.dice).includes(h)) return fail("Quân này không đi được");
    const r = moveHorse(st, seat, h, st.dice);
    if (hasWon(r.state, seat)) return finish(seat, r.state, "Về đích đủ 4 ngựa!");
    const again = st.dice === 6 || r.captured;
    return save({ state: { ...r.state, lastRoll: st.dice, turnStartedAt: Date.now() }, turn: again ? seat : nextLudoSeat(seat), log: r.captured ? "Đá ngựa! Được đi tiếp" : null });
  });
