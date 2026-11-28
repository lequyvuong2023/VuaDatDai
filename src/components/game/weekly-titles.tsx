import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useWeeklyTitles } from "@/hooks/use-weekly-titles";
import { TITLE_BOARDS, type TitleCategory } from "@/lib/weekly-titles";
import { vnd } from "@/lib/game";

export function WeeklyTitlePanel({ me }: { me: string }) {
  const weekly = useWeeklyTitles();
  const [category, setCategory] = useState<TitleCategory>("fishing");
  const holder = weekly.data?.awards.find(a => a.category === category);
  const rows = weekly.data?.scores.filter(s => s.category === category) ?? [];
  const score = (n: number) => category === "assets" ? vnd(n) : `${n.toLocaleString("vi-VN")} ${category === "sam" ? "thắng" : "điểm"}`;
  return <section className="space-y-3">
    <h3 className="text-base font-extrabold">🏆 Danh hiệu top 1 tuần</h3>
    <div role="tablist" aria-label="Bảng top tuần" className="flex gap-1 border-b pb-2">
      {TITLE_BOARDS.map(b => <Button key={b.key} role="tab" aria-selected={category === b.key} variant={category === b.key ? "default" : "ghost"} size="sm" className="min-w-0 flex-1 whitespace-normal px-1 text-[10px]" onClick={() => setCategory(b.key)}>{b.icon} {b.label}</Button>)}
    </div>
    <div className="text-sm">
      <p className="font-bold text-primary">Người giữ danh hiệu: {holder ? `${holder.username}${holder.user_id === me ? " (bạn)" : ""}` : "Chưa chốt tuần đầu tiên"}</p>
      {holder && <p className="text-xs text-muted-foreground">Top 1 tuần đã chốt · {score(holder.score)}</p>}
      <p className="mt-1 text-xs text-muted-foreground">Chốt và đổi chủ: {weekly.data ? new Date(weekly.data.ends_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "…"}</p>
    </div>
    <p className="text-xs text-muted-foreground">{category === "fishing" ? "Mỗi cá ghi điểm bằng độ hiếm (1–4)." : category === "assets" ? "Xếp theo tiền mặt, tiết kiệm, đất và vốn doanh nghiệp đang sở hữu." : "Tính số ván Sâm lốc thắng trong tuần."} Đồng điểm: người đạt điểm sớm hơn đứng trước.</p>
    {weekly.isError ? <p role="alert" className="text-xs text-destructive">Chưa tải được bảng tuần.</p> : <ol className="space-y-1">
      {!rows.length && <li className="py-3 text-center text-xs text-muted-foreground">Chưa có điểm trong tuần này.</li>}
      {rows.map(r => <li key={r.user_id} className={`flex items-center justify-between gap-2 rounded-md px-2 py-2 text-xs ${r.user_id === me ? "bg-secondary" : ""}`}><span className="min-w-0 truncate"><b>{r.rank === 1 ? "🥇" : `#${r.rank}`}</b> {r.username}</span><b className="shrink-0">{score(r.score)}</b></li>)}
    </ol>}
    <p className="text-xs font-bold text-muted-foreground">Chỉ top 1 mỗi bảng tuần đã chốt được đeo danh hiệu trong tuần kế tiếp; hết tuần sẽ thu hồi.</p>
  </section>;
}