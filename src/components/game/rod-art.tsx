import { useEffect, useRef } from "react";
import { artColors, drawRod } from "@/lib/fishing/art";
import { FISHING_RODS } from "@/lib/fishing/catalog";
export function RodArt({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current,
      g = el?.getContext("2d");
    if (!el || !g) return;
    el.width = 200;
    el.height = 200;
    g.translate(50, 172);
    g.scale(1.3, 1.3);
    drawRod(g, id, artColors());
  }, [id]);
  return (
    <canvas
      role="img"
      aria-label={FISHING_RODS.find((r) => r.id === id)?.name ?? "Cần câu"}
      ref={ref}
      className="h-full w-full object-contain"
    />
  );
}
