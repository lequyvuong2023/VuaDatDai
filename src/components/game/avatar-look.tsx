import { useEffect, useRef } from "react";
import type { AvatarItem } from "@/lib/avatar/catalog";
import type { Look, WearKind } from "@/lib/fashion";
import { artColors, drawCharacter, drawGarment } from "@/lib/fishing/art";
export function ClothingSprite({
  item,
  className = "size-16",
}: {
  item: Pick<AvatarItem, "id" | "kind">;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current,
      g = el?.getContext("2d");
    if (!el || !g) return;
    el.width = 180;
    el.height = 180;
    g.translate(90, 90);
    g.scale(1.8, 1.8);
    drawGarment(g, item.id, item.kind as WearKind, artColors());
  }, [item.id, item.kind]);
  return <canvas ref={ref} aria-hidden className={`${className} object-contain`} />;
}
export function AvatarLook({ look }: { look: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current,
      g = el?.getContext("2d");
    if (!el || !g) return;
    el.width = 240;
    el.height = 280;
    g.translate(120, 252);
    g.scale(2, 2);
    drawCharacter(g, look, artColors(), 0);
  }, [look]);
  return (
    <canvas ref={ref} role="img" aria-label="Thử trang phục" className="h-40 w-40 object-contain" />
  );
}
