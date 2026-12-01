import {
  HEAD_X, L, POCKETS, R, W, groupOf, judge, remaining, simulate, validPlacement,
  type Ball, type Judged, type PoolState, type Shot, type SimResult,
} from "./pool";

// Expert local search: deterministic, bounded and identical in browsers and server functions.
// It deliberately uses no remote AI call, so a bot turn cannot be delayed by a model request.
type Point = { x: number; y: number };
type Placement = { cx: number; cy: number };
type Plan = { shot: Shot; power: number; quality: number; clear: boolean };
type Scored = { plan: Plan; shot: Shot; sim: SimResult; judged: Judged; score: number };

const clamp = (lo: number, hi: number, n: number) => Math.max(lo, Math.min(hi, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const liveBall = (st: PoolState, n: number) => st.balls.find((b) => b.n === n && !b.p);

function legalTargets(st: PoolState, seat: number): number[] {
  const g = st.groups[seat];
  const live = st.balls.filter((b) => !b.p && b.n !== 0);
  if (g && remaining(st.balls, g) > 0) return live.filter((b) => groupOf(b.n) === g).map((b) => b.n);
  if (g) return live.some((b) => b.n === 8) ? [8] : [];
  return live.filter((b) => b.n !== 8).map((b) => b.n);
}

function pathClear(balls: Ball[], from: Point, to: Point, ignored: number[]): boolean {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1) return false;
  for (const b of balls) {
    if (b.p || ignored.includes(b.n)) continue;
    const t = ((b.x - from.x) * dx + (b.y - from.y) * dy) / len2;
    if (t <= 0.025 || t >= 0.985) continue;
    const x = from.x + dx * t, y = from.y + dy * t;
    if ((b.x - x) ** 2 + (b.y - y) ** 2 < (R * 2.04) ** 2) return false;
  }
  return true;
}

function directPlan(
  st: PoolState, cue: Point, target: Ball, pocket: Point, place: Placement | null,
): Plan | null {
  const ox = pocket.x - target.x, oy = pocket.y - target.y;
  const objectDistance = Math.hypot(ox, oy) || 1;
  const ux = ox / objectDistance, uy = oy / objectDistance;
  const ghost = { x: target.x - ux * 2 * R, y: target.y - uy * 2 * R };
  const ax = ghost.x - cue.x, ay = ghost.y - cue.y;
  const aimDistance = Math.hypot(ax, ay);
  if (aimDistance < R || !Number.isFinite(aimDistance)) return null;
  const dx = ax / aimDistance, dy = ay / aimDistance;
  const cut = dx * ux + dy * uy;
  if (cut < 0.08) return null;
  const cueClear = pathClear(st.balls, cue, ghost, [0, target.n]);
  const objectClear = pathClear(st.balls, target, pocket, [target.n]);
  const power = clamp(0.22, 0.96, 0.22 + (aimDistance + objectDistance) / 2500 + (1 - cut) * 0.28);
  const distanceFactor = 1 - Math.min(0.65, (aimDistance + objectDistance) / 2600);
  const quality = Math.pow(cut, 1.35) * distanceFactor * (cueClear ? 1 : 0.2) * (objectClear ? 1 : 0.16);
  return {
    shot: { dx, dy, power, sx: 0, sy: 0, ...(place ?? {}) }, power, quality,
    clear: cueClear && objectClear,
  };
}

function plansFromCue(st: PoolState, seat: number, cue: Point, place: Placement | null = null): Plan[] {
  const plans: Plan[] = [];
  for (const n of legalTargets(st, seat)) {
    const target = liveBall(st, n);
    if (!target) continue;
    for (const pocket of POCKETS) {
      const plan = directPlan(st, cue, target, pocket, place);
      if (plan) plans.push(plan);
    }
  }
  return plans.sort((a, b) => b.quality - a.quality);
}

function ballInHandPlans(st: PoolState, seat: number): Plan[] {
  const plans: Plan[] = [];
  const seen = new Set<string>();
  const add = (plan: Plan | null) => {
    if (!plan) return;
    const key = `${plan.shot.cx?.toFixed(1)}:${plan.shot.cy?.toFixed(1)}:${plan.shot.dx.toFixed(4)}:${plan.shot.dy.toFixed(4)}`;
    if (!seen.has(key)) { seen.add(key); plans.push(plan); }
  };

  // Place the cue on several straight ghost-ball lines instead of taking the first legal spot.
  for (const n of legalTargets(st, seat)) {
    const target = liveBall(st, n);
    if (!target) continue;
    for (const pocket of POCKETS) {
      const vx = pocket.x - target.x, vy = pocket.y - target.y;
      const d = Math.hypot(vx, vy) || 1;
      const ux = vx / d, uy = vy / d;
      for (const back of [55, 115, 190, 280]) {
        const x = target.x - ux * (2 * R + back), y = target.y - uy * (2 * R + back);
        if (!validPlacement(st.balls, x, y, st.kitchen)) continue;
        const place = { cx: x, cy: y };
        add(directPlan(st, { x, y }, target, pocket, place));
      }
    }
  }

  // A crowded table can reject every straight line. Scan a small set of legal fallback spots.
  if (!plans.length) {
    const xs = st.kitchen ? [220, 170, 110, 245] : [180, 320, 500, 680, 820];
    outer: for (const x of xs) {
      for (const y of [90, 170, 250, 330, 410]) {
        if (!validPlacement(st.balls, x, y, st.kitchen)) continue;
        const place = { cx: x, cy: y };
        for (const plan of plansFromCue(st, seat, { x, y }, place).slice(0, 3)) add(plan);
        if (plans.length >= 12) break outer;
      }
    }
  }
  return plans.sort((a, b) => b.quality - a.quality);
}

function tablePosition(st: PoolState, seat: number): number {
  const cue = liveBall(st, 0);
  if (!cue || !legalTargets(st, seat).length) return 0;
  return plansFromCue(st, seat, cue)[0]?.quality ?? 0;
}

function evaluate(st: PoolState, seat: number, plan: Plan): Scored {
  const sim = simulate(st.balls, plan.shot);
  const judged = judge(st, seat, plan.shot, sim, "expert-bot", 0);
  let score = -plan.shot.power * 18;
  if (judged.winner === seat) score = 1_000_000 - plan.shot.power * 100;
  else if (judged.winner !== null) score = -1_000_000;
  else {
    const ownGroup = judged.state.groups[seat];
    const opponentGroup = judged.state.groups[1 - seat];
    const ownPotted = sim.potted.filter((n) => n !== 0 && n !== 8 && (!ownGroup || groupOf(n) === ownGroup)).length;
    const opponentPotted = opponentGroup
      ? sim.potted.filter((n) => groupOf(n) === opponentGroup).length : 0;
    if (judged.foul) score -= 110_000;
    else {
      score += ownPotted * 6_500 - opponentPotted * 1_800;
      if (judged.nextTurn === seat) score += 1_900;
      if (!st.groups[seat] && ownGroup) score += 1_600;
      const outlook = tablePosition(judged.state, judged.nextTurn);
      score += (judged.nextTurn === seat ? 1_150 : -2_100) * outlook;
      const cue = liveBall(judged.state, 0);
      if (cue) {
        const pocketDistance = Math.min(...POCKETS.map((p) => distance(cue, p)));
        if (pocketDistance < 85) score -= (85 - pocketDistance) * 4;
        // Prefer a cue ball with room to manoeuvre over one frozen to a cushion.
        const railDistance = Math.min(cue.x, L - cue.x, cue.y, W - cue.y);
        if (railDistance < 35) score -= (35 - railDistance) * 3;
      }
      if (!st.broken) {
        const spread = judged.state.balls.filter((b) => !b.p && b.n !== 0)
          .reduce((sum, b) => sum + Math.min(350, distance(b, { x: 750, y: W / 2 })), 0) / 15;
        score += spread * 1.5;
      }
    }
  }
  return { plan, shot: plan.shot, sim, judged, score };
}

function contactAndKickPlans(st: PoolState, seat: number, place: Placement | null): Plan[] {
  const cue = liveBall(st, 0) ?? { n: 0 as const, x: place?.cx ?? HEAD_X, y: place?.cy ?? W / 2 };
  const plans: Plan[] = [];
  for (const n of legalTargets(st, seat)) {
    const target = liveBall(st, n);
    if (!target) continue;
    const ax = target.x - cue.x, ay = target.y - cue.y;
    const d = Math.hypot(ax, ay) || 1;
    const dx = ax / d, dy = ay / d;
    for (const offset of [-0.055, 0, 0.055]) {
      for (const power of [0.42, 0.7]) {
        plans.push({
          shot: { dx: dx - dy * offset, dy: dy + dx * offset, power, sx: 0, sy: 0, ...(place ?? {}) },
          power, quality: 0.04, clear: pathClear(st.balls, cue, target, [0, n]),
        });
      }
    }
    // One-rail kicks give the bot a legal escape when every direct line is blocked.
    const mirrors = [
      { x: 2 * R - target.x, y: target.y }, { x: 2 * (L - R) - target.x, y: target.y },
      { x: target.x, y: 2 * R - target.y }, { x: target.x, y: 2 * (W - R) - target.y },
    ];
    for (const mirror of mirrors) {
      const kx = mirror.x - cue.x, ky = mirror.y - cue.y;
      const kd = Math.hypot(kx, ky) || 1;
      plans.push({
        shot: { dx: kx / kd, dy: ky / kd, power: 0.68, sx: 0, sy: 0, ...(place ?? {}) },
        power: 0.68, quality: 0.025, clear: false,
      });
    }
  }
  return plans;
}

function bankPlans(st: PoolState, seat: number, place: Placement | null): Plan[] {
  const cue = liveBall(st, 0) ?? { n: 0 as const, x: place?.cx ?? HEAD_X, y: place?.cy ?? W / 2 };
  const plans: Plan[] = [];
  for (const n of legalTargets(st, seat)) {
    const target = liveBall(st, n);
    if (!target) continue;
    for (const pocket of POCKETS) {
      const mirrors = [
        { x: 2 * R - pocket.x, y: pocket.y }, { x: 2 * (L - R) - pocket.x, y: pocket.y },
        { x: pocket.x, y: 2 * R - pocket.y }, { x: pocket.x, y: 2 * (W - R) - pocket.y },
      ];
      for (const mirror of mirrors) {
        const plan = directPlan(st, cue, target, mirror, place);
        if (plan) plans.push({ ...plan, quality: plan.quality * 0.08, clear: false });
      }
    }
  }
  return plans.sort((a, b) => b.quality - a.quality);
}

function bestBreak(st: PoolState, seat: number): Shot {
  let best: Scored | null = null;
  for (const y of [170, 210, 250, 290, 330]) {
    if (!validPlacement(st.balls, 220, y, true)) continue;
    for (const targetY of [232, 250, 268]) {
      const dx = 750 - 220, dy = targetY - y;
      const d = Math.hypot(dx, dy) || 1;
      const plan: Plan = {
        shot: { dx: dx / d, dy: dy / d, power: 1, sx: 0, sy: 0, cx: 220, cy: y },
        power: 1, quality: 1, clear: true,
      };
      const scored = evaluate(st, seat, plan);
      if (!best || scored.score > best.score) best = scored;
    }
  }
  return best?.shot ?? { dx: 1, dy: 0, power: 1, sx: 0, sy: 0, cx: HEAD_X, cy: W / 2 };
}

// Hardest bot: no injected aiming error. It compares real simulated shots, spin, cue position,
// one-rail escapes, safety play and a short continuation search before committing.
export function botShot(st: PoolState, seat: number, _rand: () => number = Math.random): Shot {
  if (!st.broken) return bestBreak(st, seat);

  const currentCue = liveBall(st, 0);
  const fallbackPlace = st.ballInHand
    ? (() => {
        for (const x of st.kitchen ? [220, 170, 110, 245] : [250, 400, 600, 800]) {
          for (const y of [250, 150, 350, 80, 420]) {
            if (validPlacement(st.balls, x, y, st.kitchen)) return { cx: x, cy: y };
          }
        }
        return null;
      })()
    : null;
  const place = st.ballInHand ? fallbackPlace : null;
  const direct = st.ballInHand
    ? ballInHandPlans(st, seat)
    : currentCue ? plansFromCue(st, seat, currentCue) : [];
  const plans = direct.slice(0, 20);
  if (!plans.length || (plans[0]?.quality ?? 0) < 0.38) {
    plans.push(...contactAndKickPlans(st, seat, place).slice(0, 18));
    plans.push(...bankPlans(st, seat, place).slice(0, 10));
  }
  if (!plans.length) {
    const target = liveBall(st, legalTargets(st, seat)[0] ?? 8) ?? liveBall(st, 8);
    const cue = currentCue ?? { n: 0 as const, x: place?.cx ?? HEAD_X, y: place?.cy ?? W / 2 };
    const dx = (target?.x ?? 750) - cue.x, dy = (target?.y ?? W / 2) - cue.y;
    const d = Math.hypot(dx, dy) || 1;
    return { dx: dx / d, dy: dy / d, power: 0.58, sx: 0, sy: 0, ...(place ?? {}) };
  }

  let ranked = plans.map((plan) => evaluate(st, seat, plan)).sort((a, b) => b.score - a.score);

  // Refine the most promising lines with draw/follow and several cue-ball speeds.
  const refined: Scored[] = [];
  for (const candidate of ranked.slice(0, 6)) {
    for (const factor of [0.78, 1, 1.22]) {
      const power = clamp(0.12, 0.98, candidate.plan.power * factor);
      for (const sy of factor === 1 ? [-0.65, 0, 0.65] : [0]) {
        const plan: Plan = { ...candidate.plan, power, shot: { ...candidate.shot, power, sy } };
        refined.push(evaluate(st, seat, plan));
      }
    }
  }
  for (const candidate of ranked.slice(0, 3)) {
    for (const sx of [-0.45, 0.45]) {
      for (const sy of [-0.45, 0.45]) {
        const plan: Plan = { ...candidate.plan, shot: { ...candidate.shot, sx, sy } };
        refined.push(evaluate(st, seat, plan));
      }
    }
  }
  ranked = [...ranked, ...refined].sort((a, b) => b.score - a.score);

  // Two-ply continuation: prefer a pot that also leaves a makeable next shot; otherwise
  // choose the safety that gives the opponent the weakest genuine scoring chance.
  for (const candidate of ranked.slice(0, 4)) {
    if (candidate.judged.winner !== null) continue;
    const nextState = candidate.judged.state;
    const nextSeat = candidate.judged.nextTurn;
    const cue = liveBall(nextState, 0);
    if (!cue || nextState.ballInHand) continue;
    const nextPlans = plansFromCue(nextState, nextSeat, cue).slice(0, 2);
    if (!nextPlans.length) continue;
    const future = Math.max(...nextPlans.map((plan) => evaluate(nextState, nextSeat, plan).score));
    candidate.score += nextSeat === seat ? future * 0.12 : -future * 0.12;
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked[0]!.shot;
}
