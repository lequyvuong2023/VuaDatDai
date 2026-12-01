import { nextSeat } from "./cards";

export const TURN_MS = { tienlen: 45_000, sam: 45_000, xiangqi: 60_000, ludo: 60_000, pool: 15_000 } as const;
export type TimedGame = keyof typeof TURN_MS;
export function turnStart(updatedAt: string, state?: unknown): number {
  if (state && typeof state === "object" && "turnStartedAt" in state && typeof state.turnStartedAt === "number") return state.turnStartedAt;
  return Date.parse(updatedAt);
}
export const turnLeft = (game: TimedGame, start: number, now = Date.now()) => Math.max(0, Math.ceil((start + TURN_MS[game] - now) / 1000));
export const turnExpired = (game: TimedGame, start: number, now = Date.now()) => now >= start + TURN_MS[game];
export function followingSeat(from: number, seats: (string | null)[]): number {
  for (let k = 1; k < seats.length; k++) { const s = (from + k) % seats.length; if (seats[s]) return s; }
  return from;
}
export function skipCardTurn(turn: number, seats: (string | null)[], passed: number[], last: { seat: number; cards: number[] } | null) {
  if (!last) return { turn: followingSeat(turn, seats), passed: [], last_play: null };
  const np = [...new Set([...passed, turn])];
  const next = nextSeat(turn, seats, np);
  return next === null || next === last.seat
    ? { turn: last.seat, passed: [], last_play: null }
    : { turn: next, passed: np, last_play: last };
}