import { useEffect, useRef } from "react";
import { titleVisual } from "@/lib/live-titles";
import { useTitleMotion } from "@/hooks/use-title-motion";
import { characterDisplayName, nameplateOffset } from "@/lib/nameplate";

const labels = new Set<{ node: HTMLDivElement; x: number; y: number }>();
let timer: ReturnType<typeof setInterval> | undefined;
function keepInView() {
  for (const entry of labels) {
    const r = entry.node.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const frame = entry.node.closest("[data-nameplate-viewport]")?.getBoundingClientRect();
    const bounds = { left: Math.max(6, (frame?.left ?? 0) + 6), top: Math.max(6, (frame?.top ?? 0) + 6), right: Math.min(innerWidth - 6, (frame?.right ?? innerWidth) - 6), bottom: Math.min(innerHeight - 6, (frame?.bottom ?? innerHeight) - 6) };
    const offset = nameplateOffset({ left: r.left - entry.x, top: r.top - entry.y, width: r.width, height: r.height }, bounds);
    if (offset.x === entry.x && offset.y === entry.y) continue;
    entry.x = offset.x; entry.y = offset.y;
    entry.node.style.translate = `${offset.x}px ${offset.y}px`;
  }
}

function Wing({ right = false }: { right?: boolean }) {
  return <svg viewBox="0 0 38 30" aria-hidden="true" className={`title-wing ${right ? "title-wing-right" : ""}`}>
    <path d="M35 24C22 26 6 17 2 2c8 7 16 9 28 9l5 13Z" />
    <path d="M32 22C21 23 10 18 6 10c7 4 13 4 22 5M30 23c-8 1-14-2-19-6 6 1 11 1 17 0" />
  </svg>;
}

export function TitleBadge({ title }: { title: string }) {
  useTitleMotion();
  const visual = titleVisual(title);
  return <div className={`character-title character-title-rank-${visual.rank} character-title-${visual.category}`}><Wing /><span className="title-banner">{title.replace(/^[^\p{L}\p{N}]+/u, "").toLocaleUpperCase("vi-VN")}</span><Wing right /></div>;
}

export function Nameplate({ name, title, mine = false, icon = "◆" }: { name: string; title?: string | null; mine?: boolean; icon?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    const entry = { node, x: 0, y: 0 };
    labels.add(entry); keepInView();
    if (!timer) timer = setInterval(keepInView, 80);
    return () => { labels.delete(entry); if (!labels.size) { clearInterval(timer); timer = undefined; } };
  }, []);
  return <div ref={ref} className={`character-nameplate ${mine ? "character-nameplate-mine" : ""}`} data-character-nameplate>
    {title && <TitleBadge title={title} />}
    {name && <div className="character-name"><span aria-hidden="true" className="character-name-icon">{icon}</span><span>{characterDisplayName(name)}{mine ? " (bạn)" : ""}</span></div>}
  </div>;
}