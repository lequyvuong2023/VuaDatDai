// Card rules for Tiến lên miền Bắc and Sâm lốc. Pure functions shared by the UI and the server.
// A card is rank * 4 + suit; rank 0 = "3" … 11 = "A", 12 = "2"; suit 0 ♠, 1 ♣, 2 ♦, 3 ♥.
export type CardGame = "tienlen" | "sam";
export type ComboType = "single" | "pair" | "triple" | "quad" | "straight" | "pairs3";
export interface Combo { type: ComboType; len: number; top: number; cards: number[] }

export const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
export const SUITS = ["♠", "♣", "♦", "♥"];
export const HAND_SIZE: Record<CardGame, number> = { tienlen: 13, sam: 10 };
export const GAME_NAME: Record<CardGame, string> = { tienlen: "Tiến lên miền Bắc", sam: "Sâm lốc" };
export const rank = (c: number) => Math.floor(c / 4);
export const suit = (c: number) => c % 4;
export const isRed = (c: number) => suit(c) >= 2;
export const label = (c: number) => `${RANKS[rank(c)]}${SUITS[suit(c)]}`;

export function classify(input: number[]): Combo | null {
  const cards = [...input].sort((a, b) => a - b);
  const n = cards.length;
  if (n === 0 || new Set(cards).size !== n) return null;
  const rs = cards.map(rank);
  const top = cards[n - 1]!;
  const same = rs.every((r) => r === rs[0]);
  if (n === 1) return { type: "single", len: 1, top, cards };
  if (same && n === 2) return { type: "pair", len: 2, top, cards };
  if (same && n === 3) return { type: "triple", len: 3, top, cards };
  if (same && n === 4) return { type: "quad", len: 4, top, cards };
  const consecutive = (arr: number[]) => arr.every((r, i) => i === 0 || r === arr[i - 1]! + 1);
  if (n >= 3 && !rs.includes(12) && consecutive(rs)) return { type: "straight", len: n, top, cards };
  if (n === 6) {
    const pr = [rs[0]!, rs[2]!, rs[4]!];
    if (rs[0] === rs[1] && rs[2] === rs[3] && rs[4] === rs[5] && !pr.includes(12) && consecutive(pr)) return { type: "pairs3", len: 6, top, cards };
  }
  return null;
}

const colorKey = (c: Combo) => c.cards.map((x) => (isRed(x) ? "r" : "b")).sort().join("");
const suitKey = (c: Combo) => c.cards.map(suit).join(",");

// Can `next` be played on top of `prev` (null = leading a fresh round)?
export function beats(prev: Combo | null, next: Combo, game: CardGame): boolean {
  if (game === "sam" && next.type === "pairs3") return false;
  if (!prev) return true;
  const twoSingle = prev.type === "single" && rank(prev.top) === 12;
  const twoPair = prev.type === "pair" && rank(prev.top) === 12;
  if (next.type === "quad" && (twoSingle || (twoPair && game === "tienlen"))) return true;
  if (next.type === "pairs3" && twoSingle) return true;
  if (next.type !== prev.type || next.len !== prev.len) return false;
  if (game === "sam") return rank(next.top) > rank(prev.top);
  switch (next.type) {
    case "single": return suit(next.top) === suit(prev.top) && next.top > prev.top;
    case "pair": return colorKey(next) === colorKey(prev) && rank(next.top) > rank(prev.top);
    case "straight": return suitKey(next) === suitKey(prev) && rank(next.top) > rank(prev.top);
    default: return rank(next.top) > rank(prev.top);
  }
}

export function shuffledDeck(rand = Math.random) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j]!, d[i]!]; }
  return d;
}

// Next seat that still plays this round, or null when everyone else has passed.
export function nextSeat(from: number, seats: (string | null)[], passed: number[]) {
  for (let k = 1; k <= 3; k++) { const s = (from + k) % 4; if (seats[s] && !passed.includes(s)) return s; }
  return null;
}

// NPC move: the cheapest combo that beats the table, or null to pass. Leads with its lowest card(s).
function candidates(hand: number[]): number[][] {
  const h = [...hand].sort((a, b) => a - b);
  const byRank = new Map<number, number[]>();
  for (const c of h) byRank.set(rank(c), [...(byRank.get(rank(c)) ?? []), c]);
  const cands: number[][] = h.map((c) => [c]);
  for (const cs of byRank.values()) {
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) cands.push([cs[i]!, cs[j]!]);
    if (cs.length >= 3) cands.push(cs.slice(0, 3));
    if (cs.length === 4) cands.push(cs);
  }
  const ranks = [...byRank.keys()].filter((r) => r < 12).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    let run = [ranks[i]!];
    for (let j = i + 1; j < ranks.length && ranks[j] === run[run.length - 1]! + 1; j++) {
      run = [...run, ranks[j]!];
      if (run.length >= 3) {
        cands.push(run.map((r) => byRank.get(r)![0]!));
        for (let s = 0; s < 4; s++) { const same = run.map((r) => byRank.get(r)!.find((c) => suit(c) === s)); if (same.every((x) => x !== undefined)) cands.push(same as number[]); }
      }
    }
  }
  return cands;
}

export function findMove(hand: number[], prev: Combo | null, game: CardGame): number[] | null {
  const h = [...hand].sort((a, b) => a - b);
  const ok = candidates(h).map((c) => classify(c)).filter((c): c is Combo => !!c && beats(prev, c, game));
  if (!ok.length) return null;
  if (!prev) { const low = h[0]!; const withLow = ok.filter((c) => c.cards.includes(low)).sort((a, b) => b.len - a.len); return (withLow[0] ?? ok[0]!).cards; }
  ok.sort((a, b) => (a.type === "quad" || a.type === "pairs3" ? 1 : 0) - (b.type === "quad" || b.type === "pairs3" ? 1 : 0) || a.top - b.top);
  return ok[0]!.cards;
}

// Hint: cards that belong to at least one combo that can be played on `prev`.
export function playableCards(hand: number[], prev: Combo | null, game: CardGame): Set<number> {
  const out = new Set<number>();
  for (const c of candidates(hand)) { const k = classify(c); if (k && beats(prev, k, game)) c.forEach((x) => out.add(x)); }
  return out;
}
