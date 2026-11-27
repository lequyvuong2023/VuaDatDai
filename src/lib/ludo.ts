// Cờ cá ngựa: 4 seats, 4 horses each. pos -1 = in the stable, 0..50 = main track relative to own start,
// 51..55 = home column, 56 = finished. Main-track cell = (seat * 13 + pos) % 52.
export const FINISH = 56;
export const HOME_START = 51;
export interface LudoState { horses: number[][]; dice: number | null }

export const initialLudo = (): LudoState => ({ horses: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), dice: null });
export const cellOf = (seat: number, pos: number) => (pos >= 0 && pos < HOME_START ? (seat * 13 + pos) % 52 : null);
const SAFE = new Set([0, 13, 26, 39]);

export function canMove(st: LudoState, seat: number, h: number, dice: number) {
  const p = st.horses[seat]![h]!;
  if (p === FINISH) return false;
  if (p === -1) return dice === 6;
  return p + dice <= FINISH;
}
export const movable = (st: LudoState, seat: number, dice: number) => [0, 1, 2, 3].filter((h) => canMove(st, seat, h, dice));

// Returns the new state and whether a horse was captured.
export function moveHorse(st: LudoState, seat: number, h: number, dice: number): { state: LudoState; captured: boolean } {
  const horses = st.horses.map((x) => [...x]);
  const p = horses[seat]![h]!;
  const np = p === -1 ? 0 : p + dice;
  horses[seat]![h] = np;
  let captured = false;
  const cell = cellOf(seat, np);
  if (cell !== null && !SAFE.has(cell)) {
    horses.forEach((hs, s) => { if (s === seat) return; hs.forEach((q, i) => { if (cellOf(s, q) === cell) { hs[i] = -1; captured = true; } }); });
  }
  return { state: { horses, dice: null }, captured };
}
export const hasWon = (st: LudoState, seat: number) => st.horses[seat]!.every((p) => p === FINISH);

// NPC: capture > finish > leave stable > advance the furthest horse.
export function npcPick(st: LudoState, seat: number, dice: number): number | null {
  const opts = movable(st, seat, dice);
  if (!opts.length) return null;
  const rank = (h: number) => {
    const r = moveHorse(st, seat, h, dice);
    const np = r.state.horses[seat]![h]!;
    return (r.captured ? 1000 : 0) + (np === FINISH ? 500 : 0) + (st.horses[seat]![h] === -1 ? 300 : 0) + np;
  };
  return opts.sort((a, b) => rank(b) - rank(a))[0]!;
}
