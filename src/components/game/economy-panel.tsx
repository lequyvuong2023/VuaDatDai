import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useEconomySummary } from '@/hooks/use-economy';
import { vnd } from '@/lib/game';
import { Card } from './ui';
type Contract = { key: string; label: string; goal: number; progress: number; reward: number; claimed: boolean };
export function EconomyPanel() {
  const qc = useQueryClient();
  const summary = useEconomySummary();
  const contracts = useQuery({ queryKey: ['economyContracts'], queryFn: async () => { const { data, error } = await supabase.rpc('economy_contracts'); if (error) throw error; return data as unknown as Contract[]; } });
  const history = useQuery({ queryKey: ['incomeHistory'], queryFn: async () => { const { data, error } = await supabase.from('income_events').select('id,source,profit,tax,relief,created_at').order('created_at', { ascending: false }).limit(20); if (error) throw error; return data; } });
  const s = summary.data;
  async function claim(key: string) {
    const { data, error } = await supabase.rpc('economy_claim', { _key: key });
    if (error) toast.error(error.message); else { toast.success(`Đã nhận ${vnd(Number(data))}`); void qc.invalidateQueries(); }
  }
  return <>
    <Card title="🧾 Thuế lợi nhuận hôm nay">
      {s ? <><div className="grid grid-cols-2 gap-3 text-xs"><div><span className="text-muted-foreground">Lợi nhuận đã ghi nhận</span><p className="text-lg font-bold">{vnd(s.income)}</p></div><div><span className="text-muted-foreground">Bậc thuế hiện tại</span><p className="text-lg font-bold text-primary">{s.rate}%{s.newcomer ? ' · Người mới' : ''}</p></div><div><span className="text-muted-foreground">Đã nộp</span><p className="font-bold">{vnd(s.tax)}</p></div><div><span className="text-muted-foreground">Được miễn giảm</span><p className="font-bold text-primary">{vnd(s.relief)}</p></div></div><p className="text-xs text-muted-foreground">Kỳ tính: ngày thật theo giờ Việt Nam. Vốn, tiền vay và tiền chuyển không chịu thuế.</p>{s.vip && <p className="font-bold text-primary">👑 VIP Kinh tế · miễn thuế mua sắm · trợ giá lao động</p>}</> : <p className="text-xs text-muted-foreground">{summary.isError ? 'Chưa tải được thu nhập.' : 'Đang tải thu nhập…'}</p>}
      <div className="space-y-1 border-t pt-3 text-xs"><p>0–10 triệu: <b>0%</b></p><p>Phần 10–50 triệu: <b>2,5%</b></p><p>Phần 50–200 triệu: <b>5%</b></p><p>Phần trên 200 triệu: <b>9%</b></p></div>
      <p className="text-xs text-primary">Chỉ thu trên phần lãi thực phát sinh. Không thu ngược vào vốn; người mới 7 ngày đầu được miễn.</p>
    </Card>
    <Card title="🤖 Trợ lý Kinh tế AI">
      <p className="text-sm">{s?.policy.note ?? 'Chính sách hỗ trợ lao động đang được cập nhật.'}</p>
      {s && <div className="grid grid-cols-3 gap-2 text-center text-xs"><div className="border-r"><b>Lương ×{Number(s.policy.wage_multiplier).toFixed(2)}</b></div><div className="border-r"><b>Cá ×{(Number(s.policy.fish_multiplier)*(s.fish_hour?1.25:1)).toFixed(2)}</b></div><div><b>Thuê ×{Number(s.policy.rent_multiplier).toFixed(2)}</b></div></div>}
      <p className="text-xs text-muted-foreground">Thương lái giá cao: 17:00–19:59 giờ Việt Nam, thêm 25%. Cổ tức cổ phiếu mỗi ngày thật sau khi giữ đủ 24 giờ.</p>
      {s?.policy.paused && <p className="text-xs text-destructive">AI đang tạm nghỉ: {s.policy.pause_reason}. Chính sách an toàn hiện tại vẫn áp dụng.</p>}
    </Card>
    <Card title="📋 Hợp đồng & hỗ trợ lao động">
      {(contracts.data ?? []).map(c => <div key={c.key} className="flex items-center justify-between gap-2 border-b pb-3 last:border-0"><div className="min-w-0"><p className="text-sm font-bold">{c.label}</p><p className="text-xs text-muted-foreground">{Math.min(c.progress,c.goal)}/{c.goal} · {vnd(c.reward)}</p></div><Button size="sm" disabled={c.claimed || c.progress<c.goal} onClick={() => void claim(c.key)}>{c.claimed?'Đã nhận':'Nhận'}</Button></div>)}
      <p className="text-xs text-muted-foreground">Trợ cấp miễn thuế; thưởng hợp đồng có thuế theo lãi. Tất cả tiền thưởng lấy từ kho bạc.</p>
    </Card>
    <Card title="📜 Lịch sử lợi nhuận & thuế">
      {!history.data?.length && <p className="text-xs text-muted-foreground">Chưa có lợi nhuận mới trong kỳ.</p>}
      {history.data?.map(e => <div key={e.id} className="flex items-center justify-between gap-2 border-b py-1 text-xs"><div><b>{e.source}</b><p className="text-muted-foreground">{new Date(e.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p></div><div className="text-right"><p>{vnd(e.profit)}</p><p className="text-muted-foreground">Thuế {vnd(e.tax)}</p></div></div>)}
    </Card>
  </>;
}