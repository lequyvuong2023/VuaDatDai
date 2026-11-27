// Cờ tướng rules. Board: 90 cells, index = row * 9 + col, row 0 = black side (top), row 9 = red side (bottom).
// Piece = side ("r" | "b") + kind: K tướng, A sĩ, E tượng, H mã, R xe, C pháo, P tốt.
export type Side = "r" | "b";
export type Board = (string | null)[];
export interface Move { from: number; to: number }

export const PIECE_CHAR: Record<string, string> = {
  rK: "帥", rA: "仕", rE: "相", rH: "傌", rR: "俥", rC: "炮", rP: "兵",
  bK: "將", bA: "士", bE: "象", bH: "馬", bR: "車", bC: "砲", bP: "卒",
};
export const VALUE: Record<string, number> = { K: 1000, R: 9, C: 4.5, H: 4, E: 2, A: 2, P: 1 };

export function initialBoard(): Board {
  const b: Board = Array(90).fill(null);
  const back = ["R", "H", "E", "A", "K", "A", "E", "H", "R"];
  back.forEach((k, c) => { b[c] = "b" + k; b[81 + c] = "r" + k; });
  b[19] = b[25] = "bC"; b[64] = b[70] = "rC";
  for (const c of [0, 2, 4, 6, 8]) { b[27 + c] = "bP"; b[54 + c] = "rP"; }
  return b;
}

const rc = (i: number) => [Math.floor(i / 9), i % 9] as const;
const at = (r: number, c: number) => r * 9 + c;
const inside = (r: number, c: number) => r >= 0 && r < 10 && c >= 0 && c < 9;
const inPalace = (s: Side, r: number, c: number) => c >= 3 && c <= 5 && (s === "r" ? r >= 7 : r <= 2);

function pseudo(b: Board, i: number): number[] {
  const p = b[i]; if (!p) return [];
  const s = p[0] as Side, k = p[1]!; const [r, c] = rc(i); const out: number[] = [];
  const add = (rr: number, cc: number) => { if (!inside(rr, cc)) return; const t = b[at(rr, cc)]; if (!t || t[0] !== s) out.push(at(rr, cc)); };
  const ortho = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  if (k === "K") { for (const [dr, dc] of ortho) if (inPalace(s, r + dr, c + dc)) add(r + dr, c + dc); }
  if (k === "A") { for (const dr of [1, -1]) for (const dc of [1, -1]) if (inPalace(s, r + dr, c + dc)) add(r + dr, c + dc); }
  if (k === "E") {
    for (const dr of [2, -2]) for (const dc of [2, -2]) {
      const rr = r + dr, cc = c + dc;
      if (!inside(rr, cc) || (s === "r" ? rr < 5 : rr > 4) || b[at(r + dr / 2, c + dc / 2)]) continue;
      add(rr, cc);
    }
  }
  if (k === "H") {
    for (const [dr, dc, lr, lc] of [[2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0], [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1]] as const) {
      if (inside(r + lr, c + lc) && !b[at(r + lr, c + lc)]) add(r + dr, c + dc);
    }
  }
  if (k === "R" || k === "C") {
    for (const [dr, dc] of ortho) {
      let rr = r + dr, cc = c + dc, jumped = false;
      while (inside(rr, cc)) {
        const t = b[at(rr, cc)];
        if (k === "R") { if (!t) out.push(at(rr, cc)); else { if (t[0] !== s) out.push(at(rr, cc)); break; } }
        else if (!jumped) { if (!t) out.push(at(rr, cc)); else jumped = true; }
        else if (t) { if (t[0] !== s) out.push(at(rr, cc)); break; }
        rr += dr; cc += dc;
      }
    }
  }
  if (k === "P") {
    const f = s === "r" ? -1 : 1; add(r + f, c);
    if (s === "r" ? r <= 4 : r >= 5) { add(r, c + 1); add(r, c - 1); }
  }
  return out;
}

export function inCheck(b: Board, s: Side) {
  const g = b.indexOf(s + "K"); if (g < 0) return true;
  const og = b.indexOf((s === "r" ? "b" : "r") + "K");
  if (og >= 0 && og % 9 === g % 9) { // flying generals
    let blocked = false;
    for (let i = Math.min(g, og) + 9; i < Math.max(g, og); i += 9) if (b[i]) { blocked = true; break; }
    if (!blocked) return true;
  }
  for (let i = 0; i < 90; i++) if (b[i] && b[i]![0] !== s && pseudo(b, i).includes(g)) return true;
  return false;
}

export const apply = (b: Board, m: Move): Board => { const n = [...b]; n[m.to] = n[m.from] ?? null; n[m.from] = null; return n; };

export function legalMoves(b: Board, s: Side): Move[] {
  const out: Move[] = [];
  for (let i = 0; i < 90; i++) if (b[i]?.[0] === s) for (const to of pseudo(b, i)) { const m = { from: i, to }; if (!inCheck(apply(b, m), s)) out.push(m); }
  return out;
}
export const isLegal = (b: Board, s: Side, m: Move) => legalMoves(b, s).some((x) => x.from === m.from && x.to === m.to);

// NPC: 2-ply greedy (material after the opponent's best reply).
export function npcMove(b: Board, s: Side): Move | null {
  const opp: Side = s === "r" ? "b" : "r";
  const score = (bd: Board) => bd.reduce((a, p) => a + (p ? (p[0] === s ? 1 : -1) * VALUE[p[1]!]! : 0), 0);
  let best: Move | null = null, bestV = -Infinity;
  for (const m of legalMoves(b, s)) {
    const n = apply(b, m);
    const replies = legalMoves(n, opp);
    let v = replies.length === 0 ? 5000 : Infinity;
    for (const r of replies) v = Math.min(v, score(apply(n, r)));
    v += Math.random() * 0.3;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}
