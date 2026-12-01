import { describe, expect, it } from "vitest";
import { botShot, initialPool, judge, simulate, timeoutFoul, validPlacement, POOL_TURN_MS, type PoolState, type Ball } from "@/lib/pool";
import { TURN_MS } from "@/lib/turns";

const broken = (balls: Ball[], groups: PoolState["groups"] = [null, null]): PoolState => ({ ...initialPool(0), balls, groups, broken: true, ballInHand: false, kitchen: false });
const shotAt = (from: Ball, to: Ball, power = 0.5) => { const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy); return { dx: dx / d, dy: dy / d, power, sx: 0, sy: 0 }; };

describe("8-ball pool", () => {
  it("gives each turn 15 seconds", () => { expect(POOL_TURN_MS).toBe(15_000); expect(TURN_MS.pool).toBe(15_000); });

  it("replays a shot identically", () => {
    const st = initialPool(0);
    const a = simulate(st.balls, { dx: 1, dy: 0.003, power: 1, sx: 0, sy: 0 });
    const b = simulate(st.balls, { dx: 1, dy: 0.003, power: 1, sx: 0, sy: 0 });
    expect(a.balls).toEqual(b.balls);
    expect(a.firstHit).not.toBeNull();
  });

  it("potting the cue ball is a foul that gives the opponent ball in hand", () => {
    const cue = { n: 0, x: 900, y: 450 }, ob = { n: 3, x: 300, y: 250 }, eight = { n: 8, x: 500, y: 100 };
    const st = broken([cue, ob, eight]);
    const sim = simulate(st.balls, { dx: 1, dy: 0.5, power: 0.8, sx: 0, sy: 0 });
    expect(sim.cuePotted).toBe(true);
    const j = judge(st, 0, { dx: 1, dy: 0.5, power: 0.8, sx: 0, sy: 0 }, sim, "x", 0);
    expect(j.foul).toBe(true); expect(j.nextTurn).toBe(1); expect(j.state.ballInHand).toBe(true);
  });

  it("first legal pot assigns groups and keeps the turn", () => {
    const cue = { n: 0, x: 860, y: 400 }, ob = { n: 3, x: 940.3, y: 458.3 }, eight = { n: 8, x: 300, y: 100 }, st5 = { n: 12, x: 200, y: 300 };
    const st = broken([cue, ob, eight, st5]);
    const s = shotAt(cue, { n: 0, x: 1006, y: 506 }, 0.5);
    const sim = simulate(st.balls, s);
    expect(sim.potted).toContain(3);
    const j = judge(st, 0, s, sim, "x", 0);
    expect(j.state.groups).toEqual(["solid", "stripe"]); expect(j.nextTurn).toBe(0); expect(j.foul).toBe(false);
  });

  it("potting the 8 before clearing your group loses", () => {
    const cue = { n: 0, x: 860, y: 400 }, eight = { n: 8, x: 940.3, y: 458.3 }, mine = { n: 2, x: 200, y: 100 };
    const st = broken([cue, eight, mine, { n: 10, x: 300, y: 300 }], ["solid", "stripe"]);
    const s = shotAt(cue, { n: 0, x: 1006, y: 506 }, 0.5);
    const j = judge(st, 0, s, simulate(st.balls, s), "x", 0);
    expect(j.winner).toBe(1);
  });

  it("potting the 8 after clearing your group wins", () => {
    const cue = { n: 0, x: 860, y: 400 }, eight = { n: 8, x: 940.3, y: 458.3 };
    const st = broken([cue, eight, { n: 2, x: 0, y: 0, p: true }, { n: 10, x: 300, y: 300 }], ["solid", "stripe"]);
    const s = shotAt(cue, { n: 0, x: 1006, y: 506 }, 0.5);
    expect(judge(st, 0, s, simulate(st.balls, s), "x", 0).winner).toBe(0);
  });

  it("hitting the opponent's group first is a foul", () => {
    const cue = { n: 0, x: 500, y: 250 }, theirs = { n: 11, x: 700, y: 250 }, mine = { n: 1, x: 100, y: 100 };
    const st = broken([cue, theirs, mine, { n: 8, x: 300, y: 450 }], ["solid", "stripe"]);
    const s = shotAt(cue, theirs, 0.6);
    const j = judge(st, 0, s, simulate(st.balls, s), "x", 0);
    expect(j.foul).toBe(true); expect(j.nextTurn).toBe(1);
  });

  it("running out of time gives the opponent ball in hand", () => {
    expect(timeoutFoul(broken(initialPool(0).balls), 5).ballInHand).toBe(true);
  });

  it("break placement stays behind the head string", () => {
    const st = initialPool(0);
    expect(validPlacement(st.balls, 200, 250, true)).toBe(true);
    expect(validPlacement(st.balls, 400, 250, true)).toBe(false);
  });

  it("bot produces a playable shot", () => {
    const st = initialPool(0);
    const s = botShot(st, 1, () => 0.5);
    expect(Number.isFinite(s.dx)).toBe(true);
    const after = judge(st, 1, s, simulate(st.balls, s), "b", 0).state;
    const s2 = botShot(after, 0, () => 0.5);
    expect(s2.power).toBeGreaterThan(0);
  });
});
