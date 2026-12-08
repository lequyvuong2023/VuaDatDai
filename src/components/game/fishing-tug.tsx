import { useEffect, useRef, useState } from "react";
import { tugStart, tugStep, type TugResult } from "@/lib/fishing-tug";

export function FishingTug({ rarity, rod, seed, onDone }: {
  rarity: number; rod: number; seed: number; onDone: (r: Exclude<TugResult, "fighting">) => void;
}) {
  const holding = useRef(false), done = useRef(onDone);
  done.current = onDone;
  const [view, setView] = useState({ ...tugStart(), rage: false });
  useEffect(() => {
    let s = tugStart(), last = performance.now(), raf = 0, over = false;
    const loop = (now: number) => {
      const r = tugStep(s, holding.current, (now - last) / 1000, rarity, rod, seed);
      last = now; s = r.state;
      setView({ ...s, rage: r.rage });
      if (r.rage && holding.current) navigator.vibrate?.(15);
      if (r.result !== "fighting") { over = true; done.current(r.result); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (down: boolean) => (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); holding.current = down; } };
    const kd = key(true), ku = key(false);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { if (!over) cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [rarity, rod, seed]);
  const zone = view.tension > 0.82 ? "bg-destructive" : view.tension < 0.12 ? "bg-amber-400" : "bg-emerald-500";
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-32 z-40 mx-auto flex w-[min(92%,26rem)] flex-col items-center gap-2 rounded-2xl bg-card/90 p-3 shadow-card backdrop-blur-sm" data-testid="fishing-tug">
      <p className={`text-sm font-extrabold ${view.rage ? "animate-pulse text-destructive" : "text-foreground"}`}>
        {view.rage ? "Cá đang vùng vẫy! Nhả bớt!" : view.tension < 0.12 ? "Dây chùng! Kéo lên!" : "Giữ để kéo, nhả khi căng"}
      </p>
      <div className="w-full">
        <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>Độ căng cước</span><span>Vùng đỏ = đứt</span></div>
        <div className="relative h-4 w-full overflow-hidden rounded-full bg-muted">
          <div className="absolute inset-y-0 right-0 w-[18%] bg-destructive/30" />
          <div className={`h-full ${zone} transition-[width] duration-75`} style={{ width: `${view.tension * 100}%` }} />
        </div>
      </div>
      <div className="w-full">
        <div className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Thể lực cá</div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-sky-500 transition-[width] duration-75" style={{ width: `${view.stamina * 100}%` }} />
        </div>
      </div>
      <button
        type="button"
        className="mt-1 size-24 touch-none select-none rounded-full border-4 border-card bg-teal text-lg font-extrabold text-teal-foreground shadow-card active:scale-95"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); holding.current = true; }}
        onPointerUp={() => { holding.current = false; }}
        onPointerCancel={() => { holding.current = false; }}
        onContextMenu={(e) => e.preventDefault()}
      >KÉO</button>
    </div>
  );
}
