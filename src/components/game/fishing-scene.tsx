import { useEffect, useRef } from "react";
import {
  artColors,
  drawCharacter,
  drawFish,
  drawRod,
  fishName as fishNameForLabel,
} from "@/lib/fishing/art";
import { nibbleTimes } from "@/lib/fishing/catalog";
import {
  fishSize,
  targetZone,
  type FishCatch,
  type FishingSession,
  type FishingStage,
} from "@/lib/fishing";
import type { Look } from "@/lib/fashion";
import { Nameplate } from "./nameplate";
export function FishingScene({
  stage,
  aim,
  session,
  username,
  title = null,
  look,
  held,
  rod,
  clockOffset = 0,
  anglers = [],
  onAim,
}: {
  stage: FishingStage;
  aim: number;
  session: FishingSession | null;
  username: string;
  title?: string | null;
  look: Look;
  held: FishCatch | null;
  rod: string;
  clockOffset?: number;
  anglers?: { id: string; name: string; title: string | null; stage: string; look: Look }[];
  onAim: (aim: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    current = useRef({ stage, aim, session, look, held, rod, anglers, clockOffset }),
    castAt = useRef(0);
  current.current = { stage, aim, session, look, held, rod, anglers, clockOffset };
  useEffect(() => {
    if (stage === "casting") castAt.current = performance.now();
  }, [stage]);
  useEffect(() => {
    const el = canvas.current,
      g = el?.getContext("2d");
    if (!el || !g) return;
    const c = artColors(),
      white = c["playing-card"] ?? "",
      ink = c["piece-black"] ?? "",
      gold = c["gold"] ?? "";
    let frame = 0;
    const ellipse = (x: number, y: number, rx: number, ry: number) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.fill();
    };
    const draw = (ms: number) => {
      const rect = el.getBoundingClientRect(),
        dpr = Math.min(window.devicePixelRatio, 1.5),
        w = rect.width,
        h = rect.height,
        t = ms / 1000;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const s = current.current,
        st = s.stage,
        tx = w * (0.48 + s.aim * 0.17),
        ty = h * (0.52 + s.aim * 0.08);
      const sky = g.createLinearGradient(0, 0, 0, h * 0.35);
      sky.addColorStop(0, c["sky"] ?? "");
      sky.addColorStop(1, white);
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = gold;
      ellipse(w * 0.8, h * 0.13, 22, 22);
      g.fillStyle = white;
      for (let i = 0; i < 4; i++) {
        const x = ((w * (i * 0.3) + t * 2) % (w + 150)) - 50,
          y = h * (0.1 + (i % 2) * 0.07);
        ellipse(x, y, 33, 12);
        ellipse(x + 21, y + 3, 25, 10);
      }
      // Layered distant islands and lush tree crowns, with no image fetches.
      for (let layer = 0; layer < 2; layer++) {
        g.fillStyle = c[layer ? "terrain-forest" : "terrain-plain"] ?? "";
        g.beginPath();
        g.moveTo(0, h * 0.37);
        for (let x = 0; x <= w + 20; x += 20)
          g.lineTo(x, h * (0.29 + layer * 0.03) - Math.sin((x / w) * 8 + layer) * h * 0.025);
        g.lineTo(w, h * 0.43);
        g.lineTo(0, h * 0.43);
        g.fill();
      }
      for (let i = 0; i < 9; i++) {
        const x = w * (i / 8),
          y = h * 0.31;
        g.fillStyle = c["table-wood"] ?? "";
        g.fillRect(x - 3, y - 20, 6, 33);
        g.fillStyle = c[i % 2 ? "terrain-plain" : "terrain-forest"] ?? "";
        ellipse(x, y - 25, 18, 23);
        g.fillStyle = white;
        g.globalAlpha = 0.2;
        ellipse(x - 5, y - 33, 9, 12);
        g.globalAlpha = 1;
      }
      const water = g.createLinearGradient(0, h * 0.35, 0, h);
      water.addColorStop(0, c["fish-aqua"] ?? "");
      water.addColorStop(1, c["fishing-deep"] ?? "");
      g.fillStyle = water;
      g.fillRect(0, h * 0.36, w, h);
      // Moving reflected wave lines at several depths.
      g.lineWidth = 1.4;
      for (let i = 0; i < 26; i++) {
        g.globalAlpha = 0.08 + (i % 3) * 0.035;
        g.strokeStyle = white;
        g.beginPath();
        const y = h * (0.4 + i * 0.023);
        for (let x = -10; x <= w + 10; x += 10) {
          const yy = y + Math.sin(x * 0.025 + t * 0.8 + i) * 3;
          x === -10 ? g.moveTo(x, yy) : g.lineTo(x, yy);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 24; i++) {
        g.fillStyle = white;
        g.globalAlpha = 0.15 + Math.abs(Math.sin(t + i)) * 0.25;
        ellipse(
          ((i * 0.231) % 1) * w,
          h * (0.41 + ((i * 0.173) % 1) * 0.53),
          2 + Math.sin(t + i),
          1,
        );
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const size = 8 + (i === 0 ? (s.session?.size_tier ?? 2) : i + 1) * 7;
        let x = w * (0.57 + Math.sin(t * 0.25 + i * 2) * 0.24),
          y = h * (0.59 + Math.cos(t * 0.3 + i) * 0.13);
        if (i === 0 && ["waiting", "bite", "reeling"].includes(st)) {
          // The shadow circles in from open water and closes on the bobber as the bite nears.
          const biteAt = Date.parse(s.session?.bite_at ?? ""), left = (biteAt - (Date.now() + s.clockOffset)) / 1000;
          const near = st === "waiting" && Number.isFinite(left) ? Math.min(1, Math.max(0, left / 6)) : 0;
          const ang = t * 1.6;
          x = tx + Math.cos(ang) * (12 + near * w * 0.14);
          y = ty + 12 + Math.sin(ang) * (4 + near * h * 0.06);
        }
        g.save();
        g.translate(x, y);
        g.rotate(Math.sin(t * 0.4 + i) * 0.3);
        g.fillStyle = ink;
        g.globalAlpha = 0.22;
        ellipse(0, 0, size, size * 0.32);
        g.beginPath();
        g.moveTo(size - 2, 0);
        g.lineTo(size + 11, -8);
        g.lineTo(size + 11, 8);
        g.fill();
        g.restore();
      }
      // Back pier with angled planks and players.
      g.fillStyle = c["table-wood-dark"] ?? "";
      g.fillRect(w * 0.43, h * 0.37, w * 0.57, h * 0.08);
      g.fillStyle = c["table-wood"] ?? "";
      g.fillRect(w * 0.43, h * 0.365, w * 0.57, h * 0.052);
      g.strokeStyle = gold;
      g.globalAlpha = 0.35;
      for (let x = w * 0.43; x < w; x += 24) {
        g.beginPath();
        g.moveTo(x, h * 0.365);
        g.lineTo(x + 6, h * 0.417);
        g.stroke();
      }
      g.globalAlpha = 1;
      s.anglers.slice(0, 4).forEach((a, i) => {
        g.save();
        g.translate(w * (0.5 + i * 0.14), h * 0.41);
        g.scale(0.43, 0.43);
        drawCharacter(g, a.look, c, t);
        g.translate(32, -37);
        drawRod(g, "bamboo", c);
        g.restore();
      });
      // Main dock has a shaded side, board seams, nails and sunlit edges.
      g.save();
      if (st === "caught" && w < 600) g.translate(0, -h * 0.28);
      g.fillStyle = c["table-wood-dark"] ?? "";
      g.beginPath();
      g.moveTo(0, h * 0.68);
      g.lineTo(w * 0.42, h * 0.82);
      g.lineTo(w * 0.43, h);
      g.lineTo(0, h);
      g.fill();
      const wood = g.createLinearGradient(0, h * 0.66, 0, h);
      wood.addColorStop(0, c["gold"] ?? "");
      wood.addColorStop(1, c["table-wood"] ?? "");
      g.fillStyle = wood;
      g.beginPath();
      g.moveTo(0, h * 0.65);
      g.lineTo(w * 0.4, h * 0.79);
      g.lineTo(w * 0.39, h * 0.95);
      g.lineTo(0, h * 0.8);
      g.fill();
      for (let i = 0; i < 10; i++) {
        const y = h * (0.654 + i * 0.015);
        g.strokeStyle = c["table-wood-dark"] ?? "";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w * 0.4, y + h * 0.14);
        g.stroke();
        g.strokeStyle = white;
        g.globalAlpha = 0.18;
        g.lineWidth = 1;
        g.stroke();
        g.globalAlpha = 1;
      }
      for (const [x, y] of [
        [w * 0.08, h * 0.7],
        [w * 0.36, h * 0.81],
      ]) {
        g.fillStyle = c["table-wood-dark"] ?? "";
        g.beginPath();
        g.roundRect(x ?? 0, y ?? 0, 13, 48, 3);
        g.fill();
        g.fillStyle = c["gold"] ?? "";
        ellipse((x ?? 0) + 6, (y ?? 0) + 1, 8, 4);
      }
      g.restore();
      const result = st === "caught";
      const ax = w * (result ? (w < 600 ? 0.45 : 0.28) : 0.22),
        ay = h * (result && w < 600 ? 0.52 : 0.8),
        scale = Math.min(result ? 2.1 : 1.7, h / (result && w < 600 ? 350 : 300), w / 245);
      g.save();
      g.translate(ax, ay);
      g.scale(scale, scale);
      drawCharacter(g, s.look, c, t, s.held ? "hold" : st === "reeling" ? "pull" : "rod");
      if (s.held) {
        g.save();
        g.translate(result ? 15 : 0, result ? -65 : -139);
        g.scale(result ? 1.2 : 0.7, result ? 1.2 : 0.7);
        drawFish(g, s.held.fish_id, c, t);
        g.restore();
      } else {
        g.translate(33, -40);
        g.rotate(
          st === "casting"
            ? Math.sin(((ms - castAt.current) / 750) * Math.PI) * -0.65
            : st === "reeling"
              ? -0.25
              : 0,
        );
        drawRod(g, s.rod, c, st === "reeling" ? 20 : 0);
      }
      g.restore();
      if (!s.held && !["idle", "missed", "caught"].includes(st)) {
        const flight = st === "casting" ? Math.min(1, (ms - castAt.current) / 750) : 1;
        const now = Date.now() + s.clockOffset,
          bite = Date.parse(s.session?.bite_at ?? ""),
          nibbles = nibbleTimes(bite, s.session?.nibble_count ?? 1);
        const nibble =
          st === "waiting" && nibbles.some((at) => now >= at && now < at + 300)
            ? Math.sin(now * 0.04) * 5
            : 0;
        const bx = ax + (tx - ax) * flight,
          by =
            ay +
            (ty - ay) * flight -
            Math.sin(flight * Math.PI) * h * 0.25 +
            Math.sin(t * 4) * 2 +
            nibble;
        g.strokeStyle = white;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(ax + 92 * scale, ay - 152 * scale);
        g.quadraticCurveTo((ax + bx) / 2, ay - 100 * scale, bx, by);
        g.stroke();
        for (let i = 0; i < 3; i++) {
          const p = (t * (st === "bite" ? 2 : 1) + i / 3) % 1;
          g.strokeStyle = white;
          g.globalAlpha = (1 - p) * 0.55;
          g.beginPath();
          g.ellipse(bx, by + 4, 8 + p * 28, 3 + p * 10, 0, 0, 7);
          g.stroke();
        }
        g.globalAlpha = 1;
        if (st === "bite") {
          for (let i = 0; i < 8; i++) {
            g.fillStyle = white;
            ellipse(bx + Math.sin(i) * 18, by - 12 - Math.abs(Math.sin(t * 8 + i)) * 17, 2, 3);
          }
          g.strokeStyle = c["fish-orange"] ?? "";
          g.lineWidth = 6;
          g.font = "900 56px sans-serif";
          g.textAlign = "center";
          g.strokeText("!", ax, ay - 180 * scale);
          g.fillStyle = gold;
          g.fillText("!", ax, ay - 180 * scale);
        } else {
          g.fillStyle = white;
          ellipse(bx, by, 6, 9);
          g.fillStyle = s.rod === "yellow-duck" ? gold : (c["fish-orange"] ?? "");
          ellipse(bx, by - 4, 6, 5);
        }
        if (st === "reeling" && s.session?.catch) {
          g.save();
          g.translate(bx, by - 55 - Math.abs(Math.sin(t * 6)) * 45);
          g.scale(0.65, 0.65);
          drawFish(g, s.session.catch.fish_id, c, t);
          g.restore();
        }
      }
      if (st === "caught" && s.session?.catch && s.session.rarity > 1) {
        for (let i = 0; i < 22; i++) {
          g.fillStyle = c[["gold", "fish-pink", "fish-aqua"][i % 3] ?? "gold"] ?? "";
          g.fillRect(w * ((i * 0.173) % 1), h * (0.24 + ((t * 0.13 + i * 0.071) % 0.5)), 4, 7);
        }
      }
      el.dataset["sceneReady"] = "1";
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div data-nameplate-viewport className="absolute inset-0 overflow-hidden">
      <canvas
        ref={canvas}
        aria-label="Hồ câu stylized"
        className="absolute inset-0 h-full w-full"
        onClick={(e) => {
          if (!["idle", "missed"].includes(stage)) return;
          const r = e.currentTarget.getBoundingClientRect();
          onAim(
            Math.max(0, Math.min(2, Math.round(((e.clientX - r.left) / r.width - 0.48) / 0.17))),
          );
        }}
      />
      <div
        className={`fishing-player-label pointer-events-none absolute -translate-x-1/2 ${stage === "caught" ? "fishing-player-result" : ""}`}
      >
        <Nameplate name={username} title={title} mine icon="🎣" />
      </div>
      {held && stage !== "caught" && (
        <div className="pointer-events-none absolute inset-x-4 top-[34%] text-center">
          <strong className="font-display text-lg text-playing-card [text-shadow:var(--nameplate-shadow)]">
            {fishNameForLabel(held.fish_id)} · {fishSize(held).toFixed(1)} cm
          </strong>
          {held.new_record && (
            <p className="font-bold text-gold [text-shadow:var(--nameplate-shadow)]">KỶ LỤC</p>
          )}
        </div>
      )}
      {anglers.slice(0, 4).map((a, i) => (
        <div
          key={a.id}
          className="pointer-events-none absolute -translate-x-1/2"
          style={{ left: `${50 + i * 14}%`, top: "28%" }}
        >
          <Nameplate name={a.name} title={a.title} icon="🎣" />
        </div>
      ))}
    </div>
  );
}
// Compatibility for old saved sessions.
export function ReelGauge({
  session,
  clockOffset,
}: {
  session: FishingSession;
  clockOffset: number;
}) {
  const elapsed = session.hook_at
    ? (Date.now() + clockOffset - Date.parse(session.hook_at)) / 1000
    : 0;
  const z = targetZone(elapsed, session.rarity, session.rod_level, session.seed);
  return (
    <div>
      <progress
        aria-label="Tiến độ kéo cá"
        max={1}
        value={session.progress}
        className="turn-progress w-full"
      />
      <p className="text-xs">
        Lực dây {Math.round(session.tension * 100)}% · Vùng kéo {Math.round(z.width * 100)}%
      </p>
    </div>
  );
}
