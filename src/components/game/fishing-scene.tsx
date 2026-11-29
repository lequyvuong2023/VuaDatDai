import { useEffect, useRef } from "react";
import lake from "@/assets/fishing-lake.png.asset.json";
import lakeside from "@/assets/avatar/avatar-lakeside-tiles.png.asset.json";
import { OUTFIT_COLOR } from "@/lib/fashion";
import { targetZone, type FishingSession, type FishingStage } from "@/lib/fishing";
import { Nameplate } from "./nameplate";

export function FishingScene({ stage, aim, session, username, title = null, outfit, anglers = [], onAim }: { stage: FishingStage; aim: number; session: FishingSession | null; username: string; title?: string | null; outfit: string | null; anglers?: { id: string; name: string; title: string | null; stage: string }[]; onAim: (aim: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef({ stage, aim, session, anglers });
  const castAt = useRef(0);
  useEffect(() => { if (stage === "casting") castAt.current = performance.now(); }, [stage]);
  current.current = { stage, aim, session, anglers };
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const g = el.getContext("2d"); if (!g) return;
    const css = getComputedStyle(document.documentElement);
    const color = (token: string) => css.getPropertyValue(token).trim();
    const ink = color("--piece-black"), water = color("--teal"), gold = color("--gold"), white = color("--playing-card"), pink = color("--style-cute"), skin = color("--fishing-skin"), hair = color("--fishing-hair");
    const shirt = OUTFIT_COLOR[outfit ?? ""] ?? water;
    let frame = 0, disposed = false;
    const draw = (ms: number) => {
      if (disposed) return;
      const rect = el.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio, 1.5);
      if (el.width !== Math.round(rect.width * dpr) || el.height !== Math.round(rect.height * dpr)) { el.width = Math.round(rect.width * dpr); el.height = Math.round(rect.height * dpr); }
      const w = rect.width, h = rect.height, t = ms / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const st = current.current.stage, targetX = w * (0.48 + current.current.aim * 0.17), targetY = h * (0.51 + current.current.aim * 0.08);
      // Fish shadows follow loops, with the hooked fish turning toward the float.
      for (let i = 0; i < 7; i++) {
        let x = w * (0.48 + Math.sin(t * 0.22 + i * 2.1) * 0.27), y = h * (0.60 + Math.cos(t * 0.34 + i * 1.3) * 0.17);
        if (i === 0 && ["waiting", "bite", "reeling"].includes(st)) { x = targetX + Math.sin(t * 2) * 15; y = targetY + 14; }
        const size = 12 + (i % 3) * 7;
        g.save(); g.translate(x, y); g.rotate(Math.cos(t * 0.22 + i * 2.1) * 0.45); g.globalAlpha = 0.24;
        g.fillStyle = ink; g.beginPath(); g.ellipse(0, 0, size, size * 0.35, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(size - 2, 0); g.lineTo(size + 9, -6); g.lineTo(size + 9, 6); g.closePath(); g.fill();
        if (i === 5) { g.globalAlpha = 0.85; g.fillStyle = gold; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(Math.sin(t + j) * 23, Math.cos(t * 2 + j) * 10, 1.5, 0, 7); g.fill(); } }
        g.restore();
      }
      const ax = w * 0.23, ay = h * 0.79, scale = Math.min(1.3, h / 290);
      g.save(); g.translate(ax, ay + Math.sin(t * 2) * 1.5); g.scale(scale, scale);
      g.fillStyle = ink; g.globalAlpha = 0.18; g.beginPath(); g.ellipse(0, 7, 27, 6, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = hair; g.beginPath(); g.ellipse(0, -64, 26, 29, 0, 0, 7); g.fill();
      g.fillStyle = shirt; g.beginPath(); g.roundRect(-18, -41, 36, 35, 10); g.fill();
      g.fillStyle = ink; g.beginPath(); g.roundRect(-17, -10, 14, 20, 5); g.roundRect(3, -10, 14, 20, 5); g.fill();
      g.fillStyle = white; g.beginPath(); g.roundRect(-20, 4, 19, 8, 4); g.roundRect(2, 4, 19, 8, 4); g.fill();
      g.fillStyle = skin; g.beginPath(); g.ellipse(0, -60, 24, 25, 0, 0, 7); g.fill();
      g.fillStyle = hair; g.beginPath(); g.ellipse(-3, -80, 24, 10, -0.1, 0, Math.PI); g.fill();
      for (const x of [-9, 9]) { g.fillStyle = ink; g.beginPath(); g.ellipse(x, -60, 5, 7, 0, 0, 7); g.fill(); g.fillStyle = white; g.beginPath(); g.arc(x - 1, -63, 2, 0, 7); g.fill(); g.fillStyle = pink; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(x * 1.7, -51, 5, 2.5, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.arc(0, -52, 4, 0.2, Math.PI - 0.2); g.stroke();
      const cast = st === "casting", swing = cast ? Math.sin(t * 8) * 0.45 : Math.sin(t * 2) * 0.02;
      g.strokeStyle = skin; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(15, -33); g.lineTo(31, -39 + swing * 30); g.stroke();
      g.strokeStyle = gold; g.lineWidth = 4; g.beginPath(); g.moveTo(26, -32); g.lineTo(71 + swing * 20, -113 - swing * 40); g.stroke();
      g.restore();
      for (let i = 0; i < current.current.anglers.length; i++) {
        const other = current.current.anglers[i]; if (!other) continue;
        const x = w * (0.5 + (i % 2) * 0.3), y = h * (0.31 + Math.floor(i / 2) * 0.2);
        g.save(); g.translate(x, y); g.fillStyle = water; g.beginPath(); g.roundRect(-9, -1, 18, 17, 5); g.fill();
        g.fillStyle = skin; g.beginPath(); g.arc(0, -11, 12, 0, 7); g.fill();
        g.fillStyle = hair; g.beginPath(); g.ellipse(0, -19, 13, 5, 0, Math.PI, Math.PI*2); g.fill();
        g.fillStyle = ink; g.beginPath(); g.arc(-4,-12,2,0,7);g.arc(4,-12,2,0,7);g.fill();
        g.strokeStyle = gold;g.lineWidth=2;g.beginPath();g.moveTo(8,5);g.lineTo(28,-22);g.stroke();
        g.strokeStyle=white;g.lineWidth=1;g.beginPath();g.moveTo(28,-22);g.quadraticCurveTo(36,-10,42,38+(other.stage==='reeling'?Math.sin(t*6)*5:0));g.stroke();
        g.restore();
      }
      if (!["idle", "missed", "caught"].includes(st)) {
        const flight = st === "casting" ? Math.min(1, Math.max(0, (ms - castAt.current) / 750)) : 1;
        const nibble = st === "waiting" && current.current.session?.bite_at && Date.parse(current.current.session.bite_at) - Date.now() < 2200 ? Math.sin(t * 20) * 4 : 0;
        const bx = ax + (targetX - ax) * flight, by = ay + (targetY - ay) * flight - Math.sin(flight * Math.PI) * h * 0.22 + Math.sin(t * 4) * 3 + nibble + (st === "bite" ? 10 : 0);
        g.strokeStyle = white; g.lineWidth = 1; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(ax + 71 * scale, ay - 113 * scale); g.quadraticCurveTo((ax + bx) / 2, ay - 100 * scale, bx, by); g.stroke(); g.globalAlpha = 1;
        for (let i = 0; i < 3; i++) { const p = ((t * (st === "bite" ? 2 : 0.7) + i / 3) % 1); g.globalAlpha = (1 - p) * 0.55; g.strokeStyle = white; g.lineWidth = 2; g.beginPath(); g.ellipse(bx, by + 4, 8 + p * 35, 3 + p * 12, 0, 0, 7); g.stroke(); }
        g.globalAlpha = 1; g.fillStyle = white; g.beginPath(); g.ellipse(bx, by, 6, 9, 0, 0, 7); g.fill(); g.fillStyle = pink; g.beginPath(); g.ellipse(bx, by - 4, 6, 5, 0, Math.PI, Math.PI * 2); g.fill();
        if (st === "bite") { g.fillStyle = gold; g.font = "bold 46px sans-serif"; g.textAlign = "center"; g.fillText("!", bx, by - 25 - Math.abs(Math.sin(t * 8)) * 8); }
      } else { g.strokeStyle = gold; g.setLineDash([4, 4]); g.beginPath(); g.ellipse(targetX, targetY, 18, 7, 0, 0, 7); g.stroke(); g.setLineDash([]); }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { disposed = true; cancelAnimationFrame(frame); };
  }, [outfit]);
  return <div data-nameplate-viewport className="absolute inset-0 overflow-hidden">
    <img src={lake.url} alt="Hồ câu xanh ngọc với cầu gỗ, hoa sen và đồi núi Việt Nam" className="h-full w-full object-cover" />
    <svg aria-hidden="true" viewBox="0 0 48 96" className="pointer-events-none absolute bottom-[12%] left-0 h-28 w-14 [image-rendering:pixelated]"><image href={lakeside.url} width={144} height={384}/></svg>
    <canvas ref={canvas} aria-label="Điểm thả câu" onClick={(e) => { if (stage !== "idle" && stage !== "missed" && stage !== "caught") return; const r = e.currentTarget.getBoundingClientRect(); onAim(Math.max(0, Math.min(2, Math.round(((e.clientX - r.left) / r.width - 0.48) / 0.17)))); }} className="absolute inset-0 h-full w-full" />
    <div className="fishing-local-name pointer-events-none absolute -translate-x-1/2"><Nameplate name={username} title={title} mine icon="🎣" /></div>
    {anglers.map((angler, i) => <div key={angler.id} className="fishing-remote-name pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: `${(0.5 + (i % 2) * 0.3) * 100}%`, top: `calc(${(0.31 + Math.floor(i / 2) * 0.2) * 100}% - 27px)` }}><Nameplate name={angler.name} title={angler.title} icon="🎣" /></div>)}
  </div>;
}

export function ReelGauge({ session, clockOffset }: { session: FishingSession; clockOffset: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const box = el.current; if (!box) return;
      const t = session.hook_at ? (Date.now() + clockOffset - Date.parse(session.hook_at)) / 1000 : 0;
      const zone = targetZone(t, session.rarity, session.rod_level, session.seed);
      box.style.setProperty("--target-left", `${(zone.center - zone.width / 2) * 100}%`);
      box.style.setProperty("--target-width", `${zone.width * 100}%`);
      box.style.setProperty("--cursor-left", `${session.cursor * 100}%`);
      box.dataset['center'] = String(zone.center); box.dataset['cursor'] = String(session.cursor);
      frame = requestAnimationFrame(draw);
    }; frame = requestAnimationFrame(draw); return () => cancelAnimationFrame(frame);
  }, [session, clockOffset]);
  return <div className="space-y-2">
    <div ref={el} data-testid="reel-gauge" className="fishing-gauge relative h-9 overflow-hidden rounded-full border-2 border-card bg-fishing-deep">
      <div className="fishing-target absolute inset-y-0 rounded-full bg-style-royal" /><div className="fishing-cursor absolute inset-y-0 w-1.5 rounded-full bg-playing-card shadow-sm" />
    </div>
    <div className="flex items-center gap-2 text-xs font-bold"><span>🐟 {Math.min(100, Math.round(session.progress * 100))}%</span><progress aria-label="Tiến độ kéo cá" max="1" value={session.progress} className="turn-progress h-2 min-w-0 flex-1" /><span className={session.tension > 0.65 ? "text-destructive" : "text-muted-foreground"}>Dây {Math.round(session.tension * 100)}%</span></div>
  </div>;
}