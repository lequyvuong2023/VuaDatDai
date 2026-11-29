import { useEffect, useRef } from "react";
import { artColors, drawFish, fishName } from "@/lib/fishing/art";
export function FishArt({ id, hidden = false }: { id: string; hidden?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current,
      g = el?.getContext("2d");
    if (!el || !g) return;
    el.width = 360;
    el.height = 220;
    g.clearRect(0, 0, 360, 220);
    g.translate(180, 105);
    g.scale(2, 2);
    drawFish(g, id, artColors(), 0, hidden);
  }, [id, hidden]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={hidden ? "Cá chưa khám phá" : fishName(id)}
      className={`h-full w-full object-contain ${hidden ? "opacity-30" : ""}`}
    />
  );
}
