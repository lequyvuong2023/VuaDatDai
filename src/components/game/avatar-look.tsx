import { avatarById, avatarFrames, type AvatarItem } from "@/lib/avatar/catalog";
import { avatarPages } from "@/lib/avatar/pages";
import type { Look } from "@/lib/fashion";
export function ClothingSprite({item,className="size-16"}:{item:AvatarItem;className?:string}) {
  const frame=item.frames[0];const rect=frame?avatarFrames[String(frame.img)]:undefined;
  if(!rect)return null;
  return <svg aria-hidden="true" className={`${className} [image-rendering:pixelated]`} viewBox={`${rect.x} ${rect.y} ${rect.w} ${rect.h}`}><image href={avatarPages[rect.page]} width={2048} height={2048}/></svg>;
}
export function AvatarLook({look}:{look:Look}){
  const defaults={outfit:"avatar_2",pants:"avatar_3"};
  const items=Object.entries(look).map(([key,id])=>avatarById.get(id??defaults[key as keyof typeof defaults]??"")).filter((i):i is AvatarItem=>!!i).sort((a,b)=>a.z-b.z);
  return <svg role="img" aria-label="Thử trang phục Avatar" viewBox="-60 -85 120 110" className="h-40 w-40 [image-rendering:pixelated]">
    <ellipse cx={0} cy={5} rx={18} ry={4} className="fill-foreground/20"/>
    <rect x={-7} y={-14} width={14} height={14} rx={3} className="fill-card"/>
    <ellipse cx={0} cy={-26} rx={11} ry={12} className="fill-playing-card"/>
    <path d="M-11 -25 Q-15 -42 0 -40 Q15 -41 11 -25 L7 -31 L0 -28 L-6 -32 Z" className="fill-foreground"/>
    <ellipse cx={-4} cy={-25} rx={2} ry={3} className="fill-foreground"/><ellipse cx={4} cy={-25} rx={2} ry={3} className="fill-foreground"/>
    <circle cx={-3.5} cy={-26} r={0.7} className="fill-card"/><circle cx={4.5} cy={-26} r={0.7} className="fill-card"/>
    {items.map(i=>{const f=i.frames[0],r=f?avatarFrames[String(f.img)]:undefined;if(!f||!r)return null;return <svg key={i.id} x={f.dx} y={f.dy} width={r.originalW} height={r.originalH} viewBox={`${r.x} ${r.y} ${r.w} ${r.h}`}><image href={avatarPages[r.page]} width={2048} height={2048}/></svg>;})}
  </svg>;
}