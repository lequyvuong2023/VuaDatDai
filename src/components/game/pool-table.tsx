import { createContext, useContext, useEffect, useRef, useState } from "react";
import { L, W, R, POCKETS, HEAD_X, groupOf, simulate, validPlacement, type Ball, type Group, type PoolState, type Shot } from "@/lib/pool";
import type { PoolAudio } from "@/lib/pool-audio";

const RAIL = 46;
const TW = L + RAIL * 2, TH = W + RAIL * 2;
const COLORS = ["#f8f4ea", "#f6c21a", "#1d4fd6", "#d8262d", "#6b2fa0", "#f27a12", "#16914a", "#8c1f1c", "#141414"];
const colorOf = (n: number) => COLORS[n === 0 ? 0 : n === 8 ? 8 : ((n - 1) % 8) + 1]!;

/** True when the pool window is CSS-rotated 90° clockwise to force landscape on a portrait phone. */
export const PoolRotated = createContext(false);
/** Maps a pointer to the element's own (unrotated) axes. */
function localPoint(e: { clientX: number; clientY: number }, r: DOMRect, rotated: boolean) {
  return rotated ? { x: e.clientY - r.top, y: r.right - e.clientX, w: r.height, h: r.width } : { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}
const MINI = ["#f8f4ea", "#f6c21a", "#1d4fd6", "#d8262d", "#6b2fa0", "#f27a12", "#16914a", "#8c1f1c", "#141414"];
function ChuteBall({ n }: { n: number }) {
  const c = MINI[n > 8 ? n - 8 : n]!;
  return <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full text-[7px] font-black text-[#111] shadow-[inset_-2px_-2px_3px_rgba(0,0,0,.45)]"
    style={{ background: n > 8 ? `linear-gradient(#f8f4ea 24%, ${c} 24% 76%, #f8f4ea 76%)` : c }}><span className="flex size-2.5 items-center justify-center rounded-full bg-white">{n}</span></span>;
}

export type Aim = { dx: number; dy: number; power: number };
type Playback = { id: string; frames: number[][]; events: { f: number; k: string; v: number }[]; start: number; final: Ball[]; fired: number; held: number };
type Props = {
  state: PoolState; mySeat: number; turn: number; active: boolean; myGroup: Group | null;
  audio: PoolAudio; remoteAim?: Aim | null; onAim?: (a: Aim) => void; onShoot: (shot: Shot & { id: string }) => void;
};

function seeded(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

function drawStatic(ctx: CanvasRenderingContext2D) {
  // Glossy mahogany frame
  const wood = ctx.createLinearGradient(0, -RAIL, 0, W + RAIL);
  wood.addColorStop(0, "#4a0a0a"); wood.addColorStop(0.07, "#a3241c"); wood.addColorStop(0.18, "#7c1612"); wood.addColorStop(0.82, "#7c1612"); wood.addColorStop(0.93, "#a3241c"); wood.addColorStop(1, "#3d0808");
  ctx.fillStyle = "#9aa3b5"; ctx.beginPath(); ctx.roundRect(-RAIL - 3, -RAIL - 3, TW + 6, TH + 6, 26); ctx.fill();
  ctx.fillStyle = wood; ctx.beginPath(); ctx.roundRect(-RAIL, -RAIL, TW, TH, 24); ctx.fill();
  const rnd = seeded(7);
  ctx.save(); ctx.beginPath(); ctx.roundRect(-RAIL, -RAIL, TW, TH, 24); ctx.rect(-14, -14, L + 28, W + 28); ctx.clip("evenodd");
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(${rnd() > 0.5 ? "255,170,150" : "30,0,0"},${0.05 + rnd() * 0.08})`; ctx.lineWidth = 0.6 + rnd() * 1.4;
    const y = -RAIL + rnd() * TH, x = -RAIL + rnd() * TW;
    ctx.beginPath(); ctx.moveTo(x - 140, y); ctx.bezierCurveTo(x - 50, y + (rnd() - 0.5) * 20, x + 50, y + (rnd() - 0.5) * 20, x + 140, y + (rnd() - 0.5) * 8); ctx.stroke();
  }
  const gloss = ctx.createLinearGradient(0, -RAIL, 0, -RAIL + 18); gloss.addColorStop(0, "rgba(255,255,255,.22)"); gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss; ctx.fillRect(-RAIL, -RAIL, TW, 18);
  ctx.restore();
  // White sight dots
  ctx.fillStyle = "#f4f6fb";
  for (let i = 1; i < 8; i++) { if (i === 4) continue; for (const y of [-RAIL / 2 - 6, W + RAIL / 2 + 6]) { ctx.beginPath(); ctx.arc((L / 8) * i, y, 2.6, 0, Math.PI * 2); ctx.fill(); } }
  for (let i = 1; i < 4; i++) for (const x of [-RAIL / 2 - 6, L + RAIL / 2 + 6]) { ctx.beginPath(); ctx.arc(x, (W / 4) * i, 2.6, 0, Math.PI * 2); ctx.fill(); }
  // Felt with a pool of light (also fills the pocket mouths)
  const felt = ctx.createRadialGradient(L / 2, W / 2, 30, L / 2, W / 2, L * 0.6);
  felt.addColorStop(0, "#5cc0ec"); felt.addColorStop(0.5, "#2f95d2"); felt.addColorStop(1, "#16609e");
  ctx.fillStyle = felt; ctx.fillRect(-14, -14, L + 28, W + 28);
  const grain = seeded(3);
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = `rgba(255,255,255,${grain() * 0.035})`; ctx.fillRect(grain() * L, grain() * W, 1.2, 1.2); }
  // Six separate cushions with angled pocket jaws
  const C = 14, cj = 30, sj = 25;
  const cushions: [number, number][][] = [
    [[cj, -C], [500 - sj, -C], [500 - sj + 6, 0], [cj + C, 0]],
    [[500 + sj, -C], [L - cj, -C], [L - cj - C, 0], [500 + sj - 6, 0]],
    [[cj, W + C], [500 - sj, W + C], [500 - sj + 6, W], [cj + C, W]],
    [[500 + sj, W + C], [L - cj, W + C], [L - cj - C, W], [500 + sj - 6, W]],
    [[-C, cj], [-C, W - cj], [0, W - cj - C], [0, cj + C]],
    [[L + C, cj], [L + C, W - cj], [L, W - cj - C], [L, cj + C]],
  ];
  cushions.forEach((pts, i) => {
    const horiz = i < 4, top = i === 0 || i === 1;
    const g = horiz ? ctx.createLinearGradient(0, top ? -C : W + C, 0, top ? 0 : W) : ctx.createLinearGradient(i === 4 ? -C : L + C, 0, i === 4 ? 0 : L, 0);
    g.addColorStop(0, "#1b5f9e"); g.addColorStop(0.7, "#2d86c9"); g.addColorStop(1, "#7cc8f0");
    ctx.fillStyle = g; ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pts[2]![0], pts[2]![1]); ctx.lineTo(pts[3]![0], pts[3]![1]); ctx.stroke();
  });
  const inner = ctx.createLinearGradient(0, 0, 0, 16); inner.addColorStop(0, "rgba(0,0,0,.28)"); inner.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = inner; ctx.fillRect(0, 0, L, 16);
  ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(HEAD_X, 0); ctx.lineTo(HEAD_X, W); ctx.stroke();
  // Pockets: corner holes with metal caps, middle pockets as U notches cut into the rail
  for (const k of POCKETS) {
    const side = k.x === 500, r = k.r + 2;
    if (!side) {
      const cap = ctx.createRadialGradient(k.x - 6, k.y - 6, 2, k.x, k.y, r + 12);
      cap.addColorStop(0, "#e6ebf3"); cap.addColorStop(0.55, "#8d96a8"); cap.addColorStop(1, "#3b4252");
      ctx.fillStyle = cap; ctx.beginPath(); ctx.arc(k.x, k.y, r + 10, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#2a0606"; ctx.beginPath(); ctx.arc(k.x, k.y, r + 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(k.x, k.y, r + 2, 0, Math.PI * 2); ctx.fill();
    const hole = ctx.createRadialGradient(k.x, k.y, 1, k.x, k.y, r);
    hole.addColorStop(0, "#000"); hole.addColorStop(0.75, "#050505"); hole.addColorStop(1, "#262626");
    ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(k.x, k.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx: CanvasRenderingContext2D, b: Ball, roll: { a: number; ux: number; uy: number }, ghost = false) {
  const { x, y, n } = b;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;
  ctx.fillStyle = "rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(x + 3.5, y + 4.5, R * 1.02, R * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
  const col = colorOf(n), stripe = n >= 9;
  ctx.fillStyle = stripe ? "#f8f4ea" : col; ctx.fillRect(x - R, y - R, R * 2, R * 2);
  const s = Math.sin(roll.a), c = Math.cos(roll.a);
  if (stripe) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(roll.uy, roll.ux) + Math.PI / 2);
    ctx.fillStyle = col; ctx.fillRect(-R, -R * 0.52 + s * R * 0.25, R * 2, R * 1.04); ctx.restore();
  }
  if (n !== 0 && c > -0.2) {
    const ox = x + roll.ux * s * R * 0.62, oy = y + roll.uy * s * R * 0.62;
    const sc = 0.55 + 0.45 * Math.max(0, c);
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(Math.atan2(roll.uy, roll.ux)); ctx.scale(sc, 1); ctx.rotate(-Math.atan2(roll.uy, roll.ux));
    ctx.fillStyle = "#fbf8ef"; ctx.beginPath(); ctx.arc(0, 0, R * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111"; ctx.font = `bold ${n > 9 ? 8.5 : 10}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(n), 0, 0.6);
    ctx.restore();
  }
  if (n === 0) { ctx.fillStyle = "rgba(220,40,40,.8)"; ctx.beginPath(); ctx.arc(x + roll.ux * s * R * 0.6, y + roll.uy * s * R * 0.6, 1.8 * (0.5 + 0.5 * Math.max(0, c)), 0, Math.PI * 2); ctx.fill(); }
  const shade = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R * 1.05);
  shade.addColorStop(0, "rgba(255,255,255,.55)"); shade.addColorStop(0.25, "rgba(255,255,255,.08)"); shade.addColorStop(0.75, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,.45)");
  ctx.fillStyle = shade; ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.ellipse(x - R * 0.38, y - R * 0.45, R * 0.22, R * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCue(ctx: CanvasRenderingContext2D, cx: number, cy: number, ux: number, uy: number, pull: number) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(uy, ux) + Math.PI);
  const g0 = R + 4 + pull, len = 600;
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 6;
  const grad = ctx.createLinearGradient(g0, 0, g0 + len, 0);
  grad.addColorStop(0, "#5fc4ff"); grad.addColorStop(0.008, "#5fc4ff"); grad.addColorStop(0.01, "#fffaf0"); grad.addColorStop(0.025, "#fffaf0");
  grad.addColorStop(0.027, "#f3dfb1"); grad.addColorStop(0.5, "#d9ad6e"); grad.addColorStop(0.55, "#f2c75b"); grad.addColorStop(0.56, "#6a2f12");
  grad.addColorStop(0.7, "#40190a"); grad.addColorStop(0.72, "#151515"); grad.addColorStop(0.9, "#222"); grad.addColorStop(0.92, "#f2c75b"); grad.addColorStop(0.93, "#3a1608"); grad.addColorStop(1, "#1d0b04");
  ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(g0, -3); ctx.lineTo(g0 + len, -7.5); ctx.quadraticCurveTo(g0 + len + 4, 0, g0 + len, 7.5); ctx.lineTo(g0, 3); ctx.closePath(); ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g0 + 10, -2); ctx.lineTo(g0 + len - 10, -5.5); ctx.stroke();
  ctx.restore();
}

function castAim(balls: Ball[], cx: number, cy: number, ux: number, uy: number) {
  let best = Infinity, hit: Ball | null = null;
  for (const b of balls) {
    if (b.p || b.n === 0) continue;
    const fx = cx - b.x, fy = cy - b.y;
    const bb = fx * ux + fy * uy, cc = fx * fx + fy * fy - 4 * R * R, disc = bb * bb - cc;
    if (disc < 0) continue;
    const t = -bb - Math.sqrt(disc);
    if (t > 0 && t < best) { best = t; hit = b; }
  }
  const tx = ux > 0 ? (L - R - cx) / ux : ux < 0 ? (R - cx) / ux : Infinity;
  const ty = uy > 0 ? (W - R - cy) / uy : uy < 0 ? (R - cy) / uy : Infinity;
  const wall = Math.min(tx, ty);
  if (wall < best) return { t: wall, hit: null as Ball | null, vertical: tx < ty };
  return { t: best, hit, vertical: false };
}

export function PoolTable({ state, mySeat, turn, active, myGroup, audio, remoteAim, onAim, onShoot }: Props) {
  const wrap = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef({ dx: 1, dy: 0 }), spinRef = useRef({ x: 0, y: 0 }), powerRef = useRef(0);
  const place = useRef<{ x: number; y: number } | null>(null);
  const pb = useRef<Playback | null>(null), played = useRef(new Set<string>(state.last ? [state.last.id] : []));
  const rolls = useRef(new Map<number, { a: number; ux: number; uy: number; x: number; y: number }>());
  const latest = useRef({ state, mySeat, turn, active, myGroup, remoteAim });
  latest.current = { state, mySeat, turn, active, myGroup, remoteAim };
  const [power, setPower] = useState(0), [spin, setSpin] = useState({ x: 0, y: 0 });
  const [, force] = useState(0);
  const rotated = useContext(PoolRotated);
  const [vertical, setVertical] = useState(false);
  const [wheel, setWheel] = useState(0);
  const order = useRef<number[]>([]);
  {
    const gone = new Set(state.balls.filter((b) => b.p && b.n !== 0).map((b) => b.n));
    order.current = order.current.filter((n) => gone.has(n));
    for (const b of state.balls) if (b.p && b.n !== 0 && !order.current.includes(b.n)) order.current.push(b.n);
  }
  const lastAimSent = useRef(0);

  const playing = () => !!pb.current && performance.now() - pb.current.start < pb.current.frames.length * (1000 / 60) + 50;
  const canShoot = () => { const s = latest.current; return s.active && s.turn === s.mySeat && !playing() && Date.now() >= s.state.turnStartedAt - 300; };
  const currentBalls = (): Ball[] => {
    const p = pb.current, s = latest.current.state;
    if (p && (playing() || (s.last?.id !== p.id && performance.now() - p.start < p.held))) return p.final;
    return s.balls;
  };

  function startPlayback(id: string, before: Ball[], shot: Shot, final?: Ball[]) {
    const sim = simulate(before, shot, true);
    pb.current = { id, frames: sim.frames, events: sim.events, start: performance.now(), final: final ?? sim.balls, fired: 0, held: sim.frames.length * (1000 / 60) + 5000 };
    played.current.add(id);
    force((n) => n + 1);
    window.setTimeout(() => force((n) => n + 1), sim.frames.length * (1000 / 60) + 80);
  }

  useEffect(() => {
    const last = state.last;
    if (!last || played.current.has(last.id)) return;
    if (Date.now() - last.at > last.dur * 1000 + 1500) { played.current.add(last.id); return; }
    startPlayback(last.id, last.before, last.shot, state.balls);
  }, [state.last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { place.current = null; }, [state.ballInHand, turn]);

  // One render loop: static table bitmap, then balls, cue and guide.
  useEffect(() => {
    const cv = canvas.current!, box = wrap.current!;
    const ctx = cv.getContext("2d")!;
    const stat = document.createElement("canvas");
    let view = { s: 1, ox: 0, oy: 0, portrait: false, dpr: 1 };
    const layout = () => {
      const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const portrait = h > w * 1.15;
      const s = portrait ? Math.min(w / TH, h / TW) : Math.min(w / TW, h / TH);
      const vw = (portrait ? TH : TW) * s, vh = (portrait ? TW : TH) * s;
      view = { s, ox: (w - vw) / 2, oy: (h - vh) / 2, portrait, dpr };
      setVertical(portrait);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`;
      stat.width = cv.width; stat.height = cv.height;
      const sc = stat.getContext("2d")!; sc.clearRect(0, 0, stat.width, stat.height); apply(sc); drawStatic(sc);
      (cv as unknown as { __view: typeof view }).__view = view;
    };
    const apply = (c: CanvasRenderingContext2D) => {
      const { s, ox, oy, portrait, dpr } = view;
      if (portrait) c.setTransform(0, s * dpr, -s * dpr, 0, (ox + TH * s) * dpr, oy * dpr);
      else c.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
      c.translate(RAIL, RAIL);
    };
    layout();
    const ro = new ResizeObserver(layout); ro.observe(box);
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(stat, 0, 0);
      apply(ctx);
      const s = latest.current;
      let balls = currentBalls();
      const p = pb.current;
      if (p && playing()) {
        const t = (performance.now() - p.start) / (1000 / 60);
        const i = Math.min(p.frames.length - 1, Math.floor(t)), j = Math.min(p.frames.length - 1, i + 1), k = t - Math.floor(t);
        const fa = p.frames[i]!, fb = p.frames[j]!;
        balls = p.final.map((b, idx) => {
          const ax = fa[idx * 2]!, ay = fa[idx * 2 + 1]!, bx = fb[idx * 2]!, by = fb[idx * 2 + 1]!;
          if (ax < -500) return { ...b, p: true };
          return bx < -500 ? { n: b.n, x: ax, y: ay } : { n: b.n, x: ax + (bx - ax) * k, y: ay + (by - ay) * k };
        });
        while (p.fired < p.events.length && p.events[p.fired]!.f <= i) {
          const e = p.events[p.fired++]!;
          if (e.k === "ball") audio.ball(e.v); else if (e.k === "rail") audio.rail(e.v); else if (e.k === "pocket") audio.pocket(e.v); else audio.cue(e.v);
        }
      }
      const mine = canShoot();
      if (mine && s.state.ballInHand && place.current) balls = balls.map((b) => (b.n === 0 ? { n: 0, x: place.current!.x, y: place.current!.y } : b));
      for (const b of balls) {
        if (b.p) continue;
        const r = rolls.current.get(b.n) ?? { a: b.n * 0.7, ux: 1, uy: 0, x: b.x, y: b.y };
        const dx = b.x - r.x, dy = b.y - r.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0.05 && d < 60) { r.a += d / R; r.ux = dx / d; r.uy = dy / d; }
        r.x = b.x; r.y = b.y; rolls.current.set(b.n, r);
      }
      const cue = balls.find((b) => b.n === 0 && !b.p);
      if (cue && mine) {
        const { dx: ux, dy: uy } = aim.current;
        const hit = castAim(balls, cue.x, cue.y, ux, uy);
        const gx = cue.x + ux * hit.t, gy = cue.y + uy * hit.t;
        ctx.strokeStyle = "rgba(255,255,255,.92)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cue.x, cue.y); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.beginPath(); ctx.arc(gx, gy, R, 0, Math.PI * 2); ctx.stroke();
        if (hit.hit) {
          const nx = (hit.hit.x - gx) / (2 * R), ny = (hit.hit.y - gy) / (2 * R), cos = ux * nx + uy * ny;
          const g = s.myGroup, bad = (g && groupOf(hit.hit.n) !== g && !(hit.hit.n === 8 && balls.every((b) => b.p || groupOf(b.n) !== g))) || (!g && hit.hit.n === 8 && s.state.broken);
          if (bad) { ctx.strokeStyle = "#ff4d4d"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(gx - 6, gy - 6); ctx.lineTo(gx + 6, gy + 6); ctx.moveTo(gx + 6, gy - 6); ctx.lineTo(gx - 6, gy + 6); ctx.stroke(); }
          ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(hit.hit.x, hit.hit.y); ctx.lineTo(hit.hit.x + nx * 110 * cos, hit.hit.y + ny * 110 * cos); ctx.stroke();
          const tx = ux - cos * nx, ty = uy - cos * ny, tl = Math.sqrt(tx * tx + ty * ty);
          if (tl > 0.02) { ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + (tx / tl) * 70 * (1 - cos), gy + (ty / tl) * 70 * (1 - cos)); ctx.stroke(); }
        } else {
          const rx = hit.vertical ? -ux : ux, ry = hit.vertical ? uy : -uy;
          ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + rx * 60, gy + ry * 60); ctx.stroke();
        }
        if (s.state.ballInHand) { ctx.setLineDash([4, 4]); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cue.x, cue.y, R + 7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
      }
      for (const b of balls) if (!b.p) drawBall(ctx, b, rolls.current.get(b.n)!);
      if (cue && mine) drawCue(ctx, cue.x, cue.y, aim.current.dx, aim.current.dy, powerRef.current * 110);
      else if (cue && s.active && !playing() && s.remoteAim && s.turn !== s.mySeat) drawCue(ctx, cue.x, cue.y, s.remoteAim.dx, s.remoteAim.dy, s.remoteAim.power * 110);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [audio]); // eslint-disable-line react-hooks/exhaustive-deps

  const toTable = (e: React.PointerEvent) => {
    const cv = canvas.current!; const v = (cv as unknown as { __view: { s: number; ox: number; oy: number; portrait: boolean } }).__view;
    const q = localPoint(e, cv.getBoundingClientRect(), rotated); const px = q.x, py = q.y;
    return v.portrait ? { x: (py - v.oy) / v.s - RAIL, y: TH - (px - v.ox) / v.s - RAIL } : { x: (px - v.ox) / v.s - RAIL, y: (py - v.oy) / v.s - RAIL };
  };
  const dragging = useRef<"aim" | "cue" | null>(null);
  const sendAim = () => { const now = performance.now(); if (onAim && now - lastAimSent.current > 120) { lastAimSent.current = now; onAim({ ...aim.current, power: powerRef.current }); } };
  const onDown = (e: React.PointerEvent) => {
    audio.unlock();
    if (!canShoot()) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toTable(e), cue = currentBalls().find((b) => b.n === 0)!;
    const cpos = place.current ?? cue;
    if (state.ballInHand && (p.x - cpos.x) ** 2 + (p.y - cpos.y) ** 2 < (R * 3.2) ** 2) dragging.current = "cue";
    else { dragging.current = "aim"; onMove(e); }
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current || !canShoot()) return;
    const p = toTable(e), balls = currentBalls();
    if (dragging.current === "cue") {
      const x = Math.max(R, Math.min((state.kitchen ? HEAD_X : L - R), p.x)), y = Math.max(R, Math.min(W - R, p.y));
      if (validPlacement(balls, x, y, state.kitchen)) place.current = { x, y };
      return;
    }
    const cue = place.current ?? balls.find((b) => b.n === 0)!;
    const dx = p.x - cue.x, dy = p.y - cue.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 4) { aim.current = { dx: dx / d, dy: dy / d }; sendAim(); }
  };
  const onUp = () => { dragging.current = null; };

  const powerStart = useRef<number | null>(null), barRef = useRef<HTMLDivElement>(null);
  const powerDown = (e: React.PointerEvent) => { audio.unlock(); if (!canShoot()) return; (e.target as Element).setPointerCapture(e.pointerId); powerStart.current = rotated ? -e.clientX : e.clientY; };
  const powerMove = (e: React.PointerEvent) => {
    if (powerStart.current === null) return;
    const h = barRef.current?.clientHeight ?? 200;
    const v = Math.max(0, Math.min(1, ((rotated ? -e.clientX : e.clientY) - powerStart.current) / (h * 0.85)));
    powerRef.current = v; setPower(v); sendAim();
  };
  const powerUp = () => {
    if (powerStart.current === null) return;
    powerStart.current = null;
    const v = powerRef.current; powerRef.current = 0; setPower(0);
    if (v < 0.03 || !canShoot()) return;
    const id = crypto.randomUUID();
    const shot: Shot = { dx: aim.current.dx, dy: aim.current.dy, power: v, sx: spinRef.current.x, sy: spinRef.current.y };
    if (state.ballInHand) { const c = place.current ?? state.balls.find((b) => b.n === 0)!; shot.cx = c.x; shot.cy = c.y; }
    startPlayback(id, state.balls, shot);
    onShoot({ ...shot, id });
    spinRef.current = { x: 0, y: 0 }; setSpin({ x: 0, y: 0 });
  };
  const setSpinAt = (e: React.PointerEvent<HTMLButtonElement>) => {
    const q = localPoint(e, e.currentTarget.getBoundingClientRect(), rotated);
    let x = (q.x / q.w) * 2 - 1, y = (q.y / q.h) * 2 - 1;
    const d = Math.sqrt(x * x + y * y); if (d > 0.8) { x *= 0.8 / d; y *= 0.8 / d; }
    spinRef.current = { x, y: -y }; setSpin({ x, y: -y });
  };
  const myTurnNow = active && turn === mySeat;
  // Fine-tune wheel: each pixel turns the aim by a tiny angle for pocket-precise lines.
  const wheelStart = useRef<number | null>(null);
  const wheelDown = (e: React.PointerEvent) => { audio.unlock(); if (!canShoot()) return; (e.target as Element).setPointerCapture(e.pointerId); wheelStart.current = rotated ? -e.clientX : e.clientY; };
  const wheelMove = (e: React.PointerEvent) => {
    if (wheelStart.current === null) return;
    const y = rotated ? -e.clientX : e.clientY, d = y - wheelStart.current; wheelStart.current = y;
    if (!d) return;
    const a = d * 0.0012, c = Math.cos(a), sn = Math.sin(a), { dx, dy } = aim.current;
    const nx = dx * c - dy * sn, ny = dx * sn + dy * c, len = Math.sqrt(nx * nx + ny * ny);
    aim.current = { dx: nx / len, dy: ny / len }; setWheel((w) => w + d); sendAim();
  };
  const wheelUp = () => { wheelStart.current = null; };
  const showChute = !vertical;

  return (
    <div className={`grid h-full min-h-0 w-full gap-2 ${showChute ? "grid-cols-[46px_minmax(0,1fr)_22px_46px] sm:grid-cols-[60px_minmax(0,1fr)_26px_60px]" : "grid-cols-[46px_minmax(0,1fr)_46px]"}`}>
      <div ref={barRef} role="slider" aria-label="Kéo xuống để lấy lực, thả để đánh" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(power * 100)}
        onPointerDown={powerDown} onPointerMove={powerMove} onPointerUp={powerUp} onPointerCancel={powerUp}
        className={`pool-power relative my-auto h-full max-h-[380px] min-h-24 w-full touch-none select-none overflow-hidden rounded-xl border-2 border-[#59637d] bg-linear-to-r from-[#141b2e] via-[#232d47] to-[#141b2e] shadow-inner ${myTurnNow ? "" : "opacity-50"}`}>
        <div className="absolute inset-y-2 left-1 w-2 overflow-hidden rounded-full bg-[#0b0f1c]">
          <div className="absolute inset-0 bg-linear-to-b from-[#ffe14a] via-[#ff8a1e] to-[#e2161b]" style={{ clipPath: `inset(0 0 ${100 - power * 100}% 0)` }} />
          {Array.from({ length: 9 }, (_, i) => <span key={i} className="absolute inset-x-0 h-px bg-black/60" style={{ top: `${(i + 1) * 10}%` }} />)}
        </div>
        <div className="absolute left-[55%] w-2.5 -translate-x-1/2 rounded-full bg-linear-to-b from-[#f7f2e4] via-[#d29b52] to-[#3a1a0a] shadow-[0_2px_6px_rgba(0,0,0,.6)] transition-[top] duration-75" style={{ top: `${4 + power * 62}%`, height: "88%" }}>
          <span className="absolute inset-x-0 top-0 h-2 rounded-t-full bg-[#5fc4ff]" />
        </div>
        <span className="absolute inset-x-0 bottom-1 text-center text-[9px] font-black text-white/70">LỰC</span>
      </div>
      <div ref={wrap} className="relative min-h-0 min-w-0">
        <canvas ref={canvas} data-scene-ready="true" aria-label="Bàn bida" className="absolute inset-0 touch-none"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
      </div>
      {showChute && <div data-testid="pool-chute" aria-label="Máng bi đã vào lỗ" className="relative my-auto flex h-[78%] flex-col-reverse items-center gap-px rounded-full border-2 border-[#aeb7c8] bg-linear-to-r from-[#0d1220] via-[#1c2438] to-[#0d1220] px-px py-1 shadow-[inset_0_0_6px_rgba(0,0,0,.8)]">
        {order.current.map((n) => <ChuteBall key={n} n={n} />)}
      </div>}
      <div className="flex min-h-0 flex-col items-center gap-3 py-1">
        <button type="button" aria-label="Chỉnh điểm xoáy bi cái" onPointerDown={setSpinAt}
          className="relative size-11 shrink-0 rounded-full border-4 border-[#c9d4f2] bg-radial from-white to-[#d6dae6] shadow-lg sm:size-14">
          <span className="pointer-events-none absolute size-3 rounded-full bg-[#e03a3a] ring-2 ring-white" style={{ left: `calc(${50 + spin.x * 50}% - 6px)`, top: `calc(${50 - spin.y * 50}% - 6px)` }} />
        </button>
        <div role="slider" aria-label="Bánh xe tinh chỉnh góc ngắm" aria-valuenow={Math.round(wheel)} aria-valuemin={-100000} aria-valuemax={100000}
          onPointerDown={wheelDown} onPointerMove={wheelMove} onPointerUp={wheelUp} onPointerCancel={wheelUp}
          className={`relative min-h-24 w-full max-h-[340px] flex-1 touch-none select-none overflow-hidden rounded-xl border-2 border-[#8d96a8] shadow-inner ${myTurnNow ? "" : "opacity-50"}`}
          style={{ background: `linear-gradient(90deg, rgba(0,0,0,.65), rgba(0,0,0,0) 30%, rgba(0,0,0,0) 70%, rgba(0,0,0,.65)), linear-gradient(rgba(0,0,0,.7), rgba(0,0,0,0) 25%, rgba(0,0,0,0) 75%, rgba(0,0,0,.7)), repeating-linear-gradient(180deg, #c7ceda 0 3px, #4b5366 3px 8px)`, backgroundPosition: `0 0, 0 0, 0 ${wheel}px` }} />
      </div>
    </div>
  );
}
