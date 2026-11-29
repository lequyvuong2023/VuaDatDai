import atlas from "@/assets/avatar/farm-atlas-large.png.asset.json";
import map from "@/assets/avatar/farm-atlas-map.json";

export function AvatarSprite({ id, className = "size-16" }: { id: number; className?: string }) {
  const rect = (map as Record<string, { x: number; y: number }>)[String(id)];
  if (!rect) return null;
  return <svg aria-hidden="true" viewBox={`${rect.x} ${rect.y} 96 96`} className={`${className} shrink-0 overflow-hidden [image-rendering:pixelated]`}><image href={atlas.url} width="1536" height="1440" /></svg>;
}