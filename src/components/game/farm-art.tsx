import atlas from "@/assets/avatar/avatar-farm-sprites.png.asset.json";
import frames from "@/assets/avatar/farm-tight-frames.json";

export function FarmArt({ id, className = "size-16" }: { id: number | string; className?: string }) {
  const frame = (frames as Record<string, { x: number; y: number; w: number; h: number }>)[String(id)];
  if (!frame) return null;
  return <svg aria-hidden="true" viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`} className={`${className} shrink-0 overflow-hidden [image-rendering:pixelated]`}><image href={atlas.url} width="1024" height="1200" /></svg>;
}