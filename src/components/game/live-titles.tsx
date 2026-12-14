import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLiveTitles } from "@/hooks/use-live-titles";
import { LIVE_BOARDS, LIVE_NAMES, type LiveCategory } from "@/lib/live-titles";
import { vnd } from "@/lib/game";
export function LiveTitlePanel({ me }: { me: string }) {
  const board = useLiveTitles();
  const [category, setCategory] = useState<LiveCategory>("farm");
  const rows = board.data?.scores.filter(r => r.category === category) ?? [];
  return <section className="space-y-3" aria-label="Bảng danh hiệu thời gian thực">
    <h3 className="text-base font-extrabold">🏆 Top thời gian thực · 5 phút</h3>
    <div role="tablist" aria-label="Bảng Top 5 phút" className="grid grid-cols-4 gap-1 border-b pb-2">
      {LIVE_BOARDS.map(b => <Button key={b.key} role="tab" aria-selected={category === b.key} variant={category === b.key ? "default" : "ghost"} size="sm" className="h-auto min-h-9 min-w-0 whitespace-normal px-1 text-[11px]" onClick={() => setCategory(b.key)}>{b.icon} {b.label}</Button>)}
    </div>
    <p className="text-xs text-muted-foreground">{LIVE_BOARDS.find(b => b.key === category)?.rule}</p>
    <p className="text-xs">Lần cập nhật tiếp: <b>{board.data ? new Date(board.data.next_at).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "…"}</b></p>
    {board.isError ? <div role="alert" className="text-sm text-destructive">Chưa tải được bảng Top. <Button size="sm" variant="outline" onClick={() => void board.refetch()}>Thử lại</Button></div> : <ol className="space-y-2">
      {!rows.length && <li className="py-3 text-center text-xs text-muted-foreground">Chưa có điểm. Hãy tham gia để mở danh hiệu!</li>}
      {rows.map(r => <li key={r.user_id} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border p-2 ${r.user_id === me ? "bg-secondary" : "bg-card"}`}>
        <div className="min-w-0"><p className="truncate text-sm font-bold">{r.rank <= 3 ? ["🥇","🥈","🥉"][r.rank-1] : `#${r.rank}`} {r.username}{r.user_id === me ? " (bạn)" : ""}</p>{r.rank <= 3 && <p className="text-xs font-semibold text-primary">{LIVE_NAMES[category][r.rank-1]}</p>}</div>
        <b className="self-center text-xs">{category === "assets" ? vnd(r.score) : `${r.score.toLocaleString("vi-VN")} ${category === "pool" ? "thắng" : "điểm"}`}</b>
      </li>)}
    </ol>}
    <p className="text-xs text-muted-foreground">Top 1–3 mở quyền đeo trong Tủ Danh hiệu. Mất hạng sẽ thu hồi và tháo danh hiệu Top; danh hiệu thành tựu vẫn giữ. Đồng điểm: đạt sớm hơn đứng trước.</p>
  </section>;
}
