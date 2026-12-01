// 8-ball pool rules and physics. Pure TypeScript: no trig inside the simulation, so the
// server and every browser replay a shot identically from the same start positions.

export const L = 1000, W = 500, R = 12;
export const POCKETS = [
  { x: -6, y: -6, r: 25 }, { x: 500, y: -14, r: 22 }, { x: 1006, y: -6, r: 25 },
  { x: -6, y: 506, r: 25 }, { x: 500, y: 514, r: 22 }, { x: 1006, y: 506, r: 25 },
] as const;
export const HEAD_X = 250;
export const POOL_TURN_MS = 15_000;

const DT = 1 / 480, MAX_SPEED = 2600, DECEL = 210, DRAG = 0.35, STOP = 6, E_BALL = 0.95, E_RAIL = 0.76;
const FRAME_STEPS = 8, MAX_STEPS = 480 * 16;

export type Ball = { n: number; x: number; y: number; p?: boolean };
export type Shot = { dx: number; dy: number; power: number; sx: number; sy: number; cx?: number; cy?: number };
export type Group = "solid" | "stripe";
export type PoolEvent = { f: number; k: "ball" | "rail" | "pocket" | "cue"; v: number };
export type SimResult = {
  balls: Ball[]; frames: number[][]; events: PoolEvent[]; dur: number;
  firstHit: number | null; potted: number[]; cuePotted: boolean; railAfterContact: boolean;
};
export type PoolState = {
  balls: Ball[]; groups: [Group | null, Group | null]; ballInHand: boolean; kitchen: boolean;
  broken: boolean; turnStartedAt: number; msg: string | null;
  last: { id: string; seat: number; before: Ball[]; shot: Shot; at: number; dur: number } | null;
};

export const groupOf = (n: number): Group | null => (n >= 1 && n <= 7 ? "solid" : n >= 9 && n <= 15 ? "stripe" : null);
export const remaining = (balls: Ball[], g: Group) => balls.filter((b) => !b.p && groupOf(b.n) === g).length;
export const isLiveSeat = (s: number) => s === 0 || s === 1;

export function rack(): Ball[] {
  const rows = [[1], [10, 2], [3, 8, 11], [12, 4, 13, 6], [14, 7, 15, 9, 5]];
  const out: Ball[] = [{ n: 0, x: HEAD_X, y: W / 2 }];
  const dx = R * 1.7330, gap = 0.02;
  rows.forEach((row, k) => row.forEach((n, j) => out.push({ n, x: 750 + k * (dx + gap), y: W / 2 + (j - k / 2) * (2 * R + gap) })));
  return out;
}

export function initialPool(now = Date.now()): PoolState {
  return { balls: rack(), groups: [null, null], ballInHand: true, kitchen: true, broken: false, turnStartedAt: now, msg: "Phá bi, chúc may mắn!", last: null };
}

export function validPlacement(balls: Ball[], x: number, y: number, kitchen: boolean): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < R || x > L - R || y < R || y > W - R) return false;
  if (kitchen && x > HEAD_X) return false;
  return balls.every((b) => b.n === 0 || b.p || (b.x - x) ** 2 + (b.y - y) ** 2 >= (2 * R + 0.5) ** 2);
}

type Body = { n: number; x: number; y: number; vx: number; vy: number; p: boolean };

function inMouth(x: number, y: number, horizontalRail: boolean) {
  const corner = 30;
  if (horizontalRail) return x < corner || x > L - corner || Math.abs(x - L / 2) < 24;
  return y < corner || y > W - corner;
}

export function simulate(start: Ball[], shot: Shot, wantFrames = false): SimResult {
  const b: Body[] = start.map((s) => ({ n: s.n, x: s.x, y: s.y, vx: 0, vy: 0, p: !!s.p }));
  const cue = b.find((x) => x.n === 0)!;
  if (shot.cx !== undefined && shot.cy !== undefined) { cue.x = shot.cx; cue.y = shot.cy; cue.p = false; }
  const len = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy) || 1;
  const ux = shot.dx / len, uy = shot.dy / len;
  const power = Math.min(1, Math.max(0.03, shot.power));
  const speed0 = MAX_SPEED * power;
  cue.vx = ux * speed0; cue.vy = uy * speed0;
  let follow = Math.max(-1, Math.min(1, shot.sy)), side = Math.max(-1, Math.min(1, shot.sx));
  const frames: number[][] = [], events: PoolEvent[] = [{ f: 0, k: "cue", v: power }];
  let firstHit: number | null = null, railAfterContact = false;
  const potted: number[] = [];
  let step = 0;
  const snap = () => { const f: number[] = []; for (const x of b) f.push(x.p ? -999 : x.x, x.p ? -999 : x.y); frames.push(f); };
  if (wantFrames) snap();
  for (; step < MAX_STEPS; step++) {
    const fi = Math.floor(step / FRAME_STEPS);
    for (const o of b) if (!o.p) { o.x += o.vx * DT; o.y += o.vy * DT; }
    for (const o of b) {
      if (o.p) continue;
      for (const k of POCKETS) {
        const dx = o.x - k.x, dy = o.y - k.y;
        if (dx * dx + dy * dy < k.r * k.r) {
          events.push({ f: fi, k: "pocket", v: Math.min(1, Math.sqrt(o.vx * o.vx + o.vy * o.vy) / 900) });
          o.p = true; o.vx = 0; o.vy = 0; potted.push(o.n); break;
        }
      }
      if (o.p) continue;
      if (o.x < -40 || o.x > L + 40 || o.y < -40 || o.y > W + 40) { o.p = true; o.vx = 0; o.vy = 0; potted.push(o.n); continue; }
      let hit = false;
      if (o.x < R && o.vx < 0 && !inMouth(o.x, o.y, false)) { o.x = R; o.vx = -o.vx * E_RAIL; o.vy *= 0.97; hit = true; }
      else if (o.x > L - R && o.vx > 0 && !inMouth(o.x, o.y, false)) { o.x = L - R; o.vx = -o.vx * E_RAIL; o.vy *= 0.97; hit = true; }
      if (o.y < R && o.vy < 0 && !inMouth(o.x, o.y, true)) { o.y = R; o.vy = -o.vy * E_RAIL; o.vx *= 0.97; hit = true; }
      else if (o.y > W - R && o.vy > 0 && !inMouth(o.x, o.y, true)) { o.y = W - R; o.vy = -o.vy * E_RAIL; o.vx *= 0.97; hit = true; }
      if (hit) {
        const sp = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
        events.push({ f: fi, k: "rail", v: Math.min(1, sp / 1400) });
        if (firstHit !== null) railAfterContact = true;
        if (o === cue && side !== 0 && sp > 0) {
          // Side spin bends the cue ball along the cushion, then fades.
          const tx = -o.vy / sp, ty = o.vx / sp;
          o.vx += tx * side * sp * 0.22; o.vy += ty * side * sp * 0.22;
          side *= 0.5;
        }
      }
    }
    for (let i = 0; i < b.length; i++) {
      const a = b[i]!; if (a.p) continue;
      for (let j = i + 1; j < b.length; j++) {
        const c = b[j]!; if (c.p) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R) continue;
        const d = Math.sqrt(d2) || 0.0001, nx = dx / d, ny = dy / d;
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
        const rv = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rv <= 0) continue;
        const imp = ((1 + E_BALL) / 2) * rv;
        const cueSpeed = a === cue || c === cue ? Math.sqrt(cue.vx * cue.vx + cue.vy * cue.vy) : 0;
        a.vx -= imp * nx; a.vy -= imp * ny; c.vx += imp * nx; c.vy += imp * ny;
        events.push({ f: fi, k: "ball", v: Math.min(1, rv / 1600) });
        if (a === cue || c === cue) {
          if (firstHit === null) firstHit = a === cue ? c.n : a.n;
          if (follow !== 0) {
            // Top spin rolls on after contact; back spin draws the cue ball back.
            const sp = cueSpeed || 1, mx = (a === cue ? -1 : 1) * nx, my = (a === cue ? -1 : 1) * ny;
            cue.vx -= mx * follow * sp * 0.55; cue.vy -= my * follow * sp * 0.55;
            follow = 0;
          }
        }
      }
    }
    let moving = false;
    for (const o of b) {
      if (o.p) continue;
      const sp = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
      if (sp < STOP) { o.vx = 0; o.vy = 0; continue; }
      moving = true;
      const ns = Math.max(0, sp - DECEL * DT - sp * DRAG * DT);
      o.vx *= ns / sp; o.vy *= ns / sp;
    }
    if (wantFrames && step % FRAME_STEPS === FRAME_STEPS - 1) snap();
    if (!moving) break;
  }
  if (wantFrames) snap();
  return {
    balls: b.map((o) => (o.p ? { n: o.n, x: o.x, y: o.y, p: true } : { n: o.n, x: o.x, y: o.y })),
    frames, events, dur: (step * DT), firstHit, potted, cuePotted: potted.includes(0), railAfterContact,
  };
}

export type Judged = { state: PoolState; nextTurn: number; winner: number | null; foul: boolean; msg: string };

// Applies one shot's outcome to the shared table state, following standard 8-ball rules.
export function judge(st: PoolState, seat: number, shot: Shot, sim: SimResult, id: string, now = Date.now()): Judged {
  const opp = 1 - seat;
  const groups: [Group | null, Group | null] = [...st.groups];
  const mine = groups[seat];
  const objectPotted = sim.potted.filter((n) => n !== 0 && n !== 8);
  const eight = sim.potted.includes(8);
  let foul = false, why = "";
  if (sim.cuePotted) { foul = true; why = "Bi cái rơi lỗ"; }
  else if (sim.firstHit === null) { foul = true; why = "Không chạm bi nào"; }
  else if (mine && remaining(st.balls, mine) > 0 && groupOf(sim.firstHit) !== mine) { foul = true; why = "Chạm sai bi trước"; }
  else if (mine && remaining(st.balls, mine) === 0 && sim.firstHit !== 8) { foul = true; why = "Phải chạm bi 8 trước"; }
  else if (!mine && st.broken && sim.firstHit === 8) { foul = true; why = "Chạm bi 8 trước khi chia nhóm"; }
  else if (sim.potted.length === 0 && !sim.railAfterContact) { foul = true; why = "Không có bi chạm băng"; }

  const balls = sim.balls.map((b) => ({ ...b }));
  const base = { ...st, groups, balls, last: { id, seat, before: st.balls.map((b) => ({ ...b })), shot, at: now, dur: sim.dur } };
  const after = now + Math.ceil(sim.dur * 1000) + 500;

  if (eight) {
    if (!st.broken) {
      const e = balls.find((b) => b.n === 8)!;
      e.p = false; e.x = 750; e.y = W / 2;
      while (!validPlacement(balls.map((b) => (b.n === 8 ? { ...b, p: true } : b)), e.x, e.y, false) && e.x < L - R) e.x += 2 * R + 1;
    } else {
      const cleared = !!mine && remaining(st.balls, mine) === 0;
      const won = cleared && !foul;
      const msg = won ? "Ăn bi 8 — thắng ván!" : "Bi 8 rơi sai luật — thua ván!";
      return { state: { ...base, broken: true, ballInHand: false, kitchen: false, turnStartedAt: after, msg }, nextTurn: seat, winner: won ? seat : opp, foul, msg };
    }
  }

  if (!mine && st.broken && !foul && objectPotted.length) {
    const g = groupOf(objectPotted[0]!)!;
    groups[seat] = g; groups[opp] = g === "solid" ? "stripe" : "solid";
  }
  if (sim.cuePotted) {
    const c = balls.find((b) => b.n === 0)!;
    c.p = false; c.x = HEAD_X; c.y = W / 2;
  }
  const myGroup = groups[seat];
  const scored = myGroup ? objectPotted.some((n) => groupOf(n) === myGroup) : objectPotted.length > 0;
  const keep = !foul && scored;
  const msg = foul ? `Phạm quy: ${why}. Đối thủ được đặt bi cái` : keep ? "Vào bi! Đánh tiếp" : "Mất lượt";
  return {
    state: { ...base, groups, broken: true, ballInHand: foul, kitchen: false, turnStartedAt: after, msg },
    nextTurn: keep ? seat : opp, winner: null, foul, msg,
  };
}

export function timeoutFoul(st: PoolState, now = Date.now()): PoolState {
  return { ...st, ballInHand: true, kitchen: !st.broken, turnStartedAt: now, msg: "Hết 15 giây — phạm quy, đối thủ được đặt bi cái" };
}

function legalTargets(st: PoolState, seat: number): number[] {
  const g = st.groups[seat];
  const live = st.balls.filter((b) => !b.p && b.n !== 0);
  if (g && remaining(st.balls, g) > 0) return live.filter((b) => groupOf(b.n) === g).map((b) => b.n);
  if (g) return [8];
  return live.filter((b) => b.n !== 8).map((b) => b.n);
}

function scoreShot(st: PoolState, seat: number, shot: Shot): number {
  const sim = simulate(st.balls, shot);
  const j = judge(st, seat, shot, sim, "bot", 0);
  if (j.winner === seat) return 1000;
  if (j.winner !== null) return -1000;
  if (j.foul) return -50;
  const g = j.state.groups[seat];
  const own = sim.potted.filter((n) => n !== 0 && (!g || groupOf(n) === g)).length;
  return own * 40 + (j.nextTurn === seat ? 20 : 0) - shot.power * 2;
}

// NPC shot: aims ghost-ball lines into pockets, simulates the best few and keeps a little human error.
export function botShot(st: PoolState, seat: number, rand: () => number = Math.random): Shot {
  const targets = legalTargets(st, seat);
  let cue = st.balls.find((b) => b.n === 0)!;
  let place: { cx: number; cy: number } | null = null;
  if (st.ballInHand) {
    const ballsWithout = st.balls.map((b) => (b.n === 0 ? { ...b, p: true } : b));
    let best: { x: number; y: number } | null = null;
    outer: for (const n of targets) {
      const t = st.balls.find((b) => b.n === n)!;
      for (const k of POCKETS) {
        const px = Math.max(R, Math.min(L - R, k.x)), py = Math.max(R, Math.min(W - R, k.y));
        const vx = t.x - px, vy = t.y - py, d = Math.sqrt(vx * vx + vy * vy) || 1;
        const x = t.x + (vx / d) * 140, y = t.y + (vy / d) * 140;
        if (validPlacement(ballsWithout, x, y, st.kitchen)) { best = { x, y }; break outer; }
      }
    }
    if (!best) {
      for (let x = st.kitchen ? 200 : 300; x > R; x -= 40) if (validPlacement(ballsWithout, x, W / 2, st.kitchen)) { best = { x, y: W / 2 }; break; }
    }
    if (best) { place = { cx: best.x, cy: best.y }; cue = { n: 0, x: best.x, y: best.y }; }
  }
  if (!st.broken) return { dx: 1, dy: (rand() - 0.5) * 0.02, power: 0.95, sx: 0, sy: 0, ...(place ?? {}) };
  const cands: Shot[] = [];
  for (const n of targets) {
    const t = st.balls.find((b) => b.n === n)!;
    for (const k of POCKETS) {
      const px = k.x, py = k.y;
      const vx = px - t.x, vy = py - t.y, d = Math.sqrt(vx * vx + vy * vy) || 1;
      const gx = t.x - (vx / d) * 2 * R, gy = t.y - (vy / d) * 2 * R;
      const ax = gx - cue.x, ay = gy - cue.y, ad = Math.sqrt(ax * ax + ay * ay) || 1;
      const cut = (ax / ad) * (vx / d) + (ay / ad) * (vy / d);
      if (cut < 0.3) continue;
      const power = Math.min(0.95, 0.25 + (ad + d) / 2200 + (1 - cut) * 0.25);
      cands.push({ dx: ax / ad, dy: ay / ad, power, sx: 0, sy: 0, ...(place ?? {}) });
    }
  }
  const ranked = cands.map((s) => ({ s, cut: s.power })).sort((a, b) => a.cut - b.cut).slice(0, 10).map((x) => x.s);
  let best: Shot | null = null, bestScore = -Infinity;
  for (const s of ranked) { const sc = scoreShot(st, seat, s); if (sc > bestScore) { bestScore = sc; best = s; } }
  if (!best) {
    const t = st.balls.find((b) => b.n === targets[0]) ?? st.balls.find((b) => !b.p && b.n !== 0)!;
    const ax = t.x - cue.x, ay = t.y - cue.y, ad = Math.sqrt(ax * ax + ay * ay) || 1;
    best = { dx: ax / ad, dy: ay / ad, power: 0.55, sx: 0, sy: 0, ...(place ?? {}) };
  }
  const err = (rand() - 0.5) * 0.012;
  return { ...best, dx: best.dx - best.dy * err, dy: best.dy + best.dx * err };
}
