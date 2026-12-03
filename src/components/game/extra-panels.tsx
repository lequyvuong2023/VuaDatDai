import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { adjustMarket } from "@/lib/market.functions";
import { LESSONS_PER_DAY, SCHOOL_DAYS, SCHOOL_DAY_SECONDS, SCHOOL_LEVELS, UNIVERSITY_BONUS, TERRAINS, BUILDINGS, plotValue, vnd, type Plot } from "@/lib/game";
import { Btn, Card, MoneyInput, type Run } from "./ui";

type Me = { edu_level: number; school_level: number | null; school_started: string | null; school_day: number; school_done_today: number; school_repeats: number };

export function SchoolPanel({ me, run }: { me: Me; run: Run }) {
  const qc = useQueryClient();
  const [answer, setAnswer] = useState("");
  const q = useQuery({
    queryKey: ["schoolQ", me.school_level, me.school_day, me.school_done_today],
    enabled: me.school_level != null && me.school_done_today < LESSONS_PER_DAY,
    queryFn: async () => { const { data, error } = await supabase.rpc("school_question"); if (error) throw error; return data; },
  });
  const dayLeft = me.school_started
    ? Math.max(0, SCHOOL_DAY_SECONDS - (Math.floor((Date.now() - new Date(me.school_started).getTime()) / 1000) % SCHOOL_DAY_SECONDS)) : 0;

  async function submit() {
    if (answer.trim() === "") return;
    const { data, error } = await supabase.rpc("school_answer", { _answer: Number(answer.replace(",", ".")) });
    setAnswer("");
    if (error) { toast.error(error.message); return; }
    if (data) toast.success("Chính xác! ✅"); else toast.error("Sai rồi, thử câu khác nhé");
    qc.invalidateQueries({ queryKey: ["profiles"] });
    qc.invalidateQueries({ queryKey: ["schoolQ"] });
  }

  return (
    <>
      <Card title="🎓 Học vấn">
        <p>Bằng cấp hiện tại: <b>{me.edu_level === 0 ? "Chưa đi học" : `Tốt nghiệp ${SCHOOL_LEVELS[me.edu_level]}`}</b></p>
        {me.school_repeats > 0 && <p className="text-xs text-destructive">Đã đúp {me.school_repeats} lần</p>}
        {me.school_level == null && me.edu_level < 4 && (
          <Btn onClick={() => run(() => supabase.rpc("school_enroll"), "Đã nhập học!")}>Đăng ký học {SCHOOL_LEVELS[me.edu_level + 1]}</Btn>
        )}
        {me.edu_level >= 4 && <p className="font-bold text-primary">🎉 Bạn đã tốt nghiệp đại học!</p>}
        <p className="text-xs text-muted-foreground">Mỗi cấp học {SCHOOL_DAYS} ngày, mỗi ngày học kéo dài 20 phút. Mỗi ngày phải làm đúng {LESSONS_PER_DAY} bài, thiếu là đúp và học lại từ đầu cấp. Tốt nghiệp đại học được thưởng {vnd(UNIVERSITY_BONUS)}.</p>
      </Card>
      {me.school_level != null && (
        <Card title={`📚 ${SCHOOL_LEVELS[me.school_level]} · Ngày ${me.school_day + 1}/${SCHOOL_DAYS}`}>
          <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(me.school_day / SCHOOL_DAYS) * 100}%` }} /></div>
          <p>Bài hôm nay: <b>{me.school_done_today}/{LESSONS_PER_DAY}</b> · Hết ngày sau {Math.floor(dayLeft / 60)}:{String(dayLeft % 60).padStart(2, "0")}</p>
          {me.school_done_today >= LESSONS_PER_DAY ? (
            <p className="rounded-xl bg-secondary p-2 font-bold">✅ Xong bài hôm nay. Quay lại vào ngày học tiếp theo nhé!</p>
          ) : q.data ? (
            <div className="space-y-2 rounded-xl border-2 bg-card p-3">
              <p className="text-base font-bold">{q.data}</p>
              <input className="w-full rounded-xl border-2 bg-background px-3 py-2" inputMode="decimal" placeholder="Nhập đáp án" value={answer}
                onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
              <Btn onClick={submit}>Nộp bài</Btn>
            </div>
          ) : <p className="text-muted-foreground">Đang lấy câu hỏi…</p>}
        </Card>
      )}
    </>
  );
}

export function TransferCard({ myCode, transfers, profiles, me, run }: {
  myCode: number | null; me: string; run: Run;
  transfers: { id: string; sender_id: string; receiver_id: string; amount: number; note: string | null; created_at: string }[];
  profiles: { id: string; username: string; player_code: number | null }[];
}) {
  const [code, setCode] = useState("");
  const [amt, setAmt] = useState("");
  const [note, setNote] = useState("");
  const target = profiles.find((p) => String(p.player_code) === code);
  const nm = (id: string) => { const p = profiles.find((x) => x.id === id); return p ? `${p.username} (#${p.player_code})` : "?"; };
  return (
    <Card title="💸 Chuyển tiền">
      <p>ID của bạn: <b className="font-display text-lg">#{myCode}</b></p>
      <input inputMode="numeric" className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder="ID người nhận" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      {code && <p className="text-xs">{target ? `Người nhận: ${target.username}` : "Không tìm thấy ID này"}</p>}
      <MoneyInput value={amt} onChange={setAmt} />
      <input className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder="Lời nhắn (không bắt buộc)" maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} />
      <Btn disabled={!target || !amt} onClick={async () => {
        if (await run(() => supabase.rpc("transfer_money", { _code: Number(code), _amount: Number(amt), _note: note }), "Chuyển tiền thành công")) { setAmt(""); setNote(""); }
      }}>Chuyển</Btn>
      {transfers.length > 0 && <div className="space-y-1 pt-1">
        {transfers.map((t) => (
          <p key={t.id} className="text-xs">{t.sender_id === me ? `➡️ Gửi ${nm(t.receiver_id)}` : `⬅️ Nhận từ ${nm(t.sender_id)}`}: <b>{vnd(Number(t.amount))}</b>{t.note ? ` · “${t.note}”` : ""}</p>
        ))}
      </div>}
    </Card>
  );
}

export function AdminPanel({ plots, profiles, market, run }: {
  plots: Plot[]; run: Run;
  profiles: { id: string; username: string; player_code: number | null; coins: number; banned: boolean; edu_level: number; jail_until: string | null }[];
  market: { base_index: number; note: string | null; updated_at: string } | undefined;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [amt, setAmt] = useState("");
  const [jailMinutes, setJailMinutes] = useState("30");
  const [mk, setMk] = useState("");
  useEffect(() => { if (market) setMk(String(market.base_index)); }, [market]);
  const list = profiles.filter((p) => !search || p.username.toLowerCase().includes(search.toLowerCase()) || String(p.player_code).includes(search));
  const u = profiles.find((p) => p.id === sel);
  const theirPlots = u ? plots.filter((p) => p.owner_id === u.id) : [];
  const act = (a: string, extra: { _user?: string; _amount?: number; _plot?: number }, ok: string) =>
    run(() => supabase.rpc("admin_action", { _action: a, ...extra }), ok);
  return (
    <>
      <Card title="🛡️ Thị trường">
        <p>Chỉ số gốc hiện tại: <b>{market ? Number(market.base_index).toFixed(4) : "…"}</b></p>
        {market?.note && <p className="text-xs text-muted-foreground">“{market.note}”</p>}
        <MoneyInput value={mk} onChange={setMk} placeholder="Chỉ số mới (0,3 – 3)" />
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => act("set_market", { _amount: Number(mk.replace(",", ".")) }, "Đã đặt chỉ số")}>Đặt chỉ số</Btn>
          <Btn variant="soft" onClick={async () => {
            const r = await adjustMarket({ data: { force: true } }).catch(() => null);
            toast[r?.updated ? "success" : "error"](r?.updated ? "AI đã điều chỉnh thị trường" : "AI chưa điều chỉnh được");
            qc.invalidateQueries({ queryKey: ["market"] });
          }}>Để AI điều chỉnh</Btn>
        </div>
      </Card>
      <Card title={`👥 Người chơi (${profiles.length})`}>
        <input className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder="Tìm theo tên hoặc ID" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="max-h-56 space-y-1 overflow-y-auto">
          {list.map((p) => (
            <button key={p.id} onClick={() => setSel(p.id)} className={`flex w-full justify-between rounded-lg px-2 py-1.5 text-left ${sel === p.id ? "bg-accent text-accent-foreground" : "bg-card"}`}>
              <span>#{p.player_code} {p.username} {p.banned && "🚫"}</span><b>{vnd(Number(p.coins))}</b>
            </button>
          ))}
        </div>
      </Card>
      {u && (
        <Card title={`⚙️ ${u.username} · #${u.player_code}`}>
          <p>Tiền mặt: <b>{vnd(Number(u.coins))}</b> · {u.banned ? <b className="text-destructive">Đang bị khóa</b> : "Đang hoạt động"}</p>
          {u.jail_until && new Date(u.jail_until).getTime() > Date.now() && <p className="rounded-lg bg-accent p-2 text-xs font-bold">🚔 Đang giam đến {new Date(u.jail_until).toLocaleString("vi-VN")}</p>}
          <MoneyInput value={amt} onChange={setAmt} placeholder="Số tiền (âm để trừ)" />
          <div className="grid grid-cols-2 gap-2">
            <Btn onClick={() => act("add_money", { _user: u.id, _amount: Number(amt) }, "Đã cộng tiền")}>Thêm tiền</Btn>
            <Btn variant="soft" onClick={() => act("set_money", { _user: u.id, _amount: Number(amt) }, "Đã đặt số dư")}>Đặt số dư</Btn>
          </div>
          {u.banned
            ? <Btn variant="soft" onClick={() => act("unban", { _user: u.id }, "Đã mở khóa")}>Mở khóa tài khoản</Btn>
            : <Btn variant="danger" onClick={() => { if (confirm(`Khóa tài khoản ${u.username}?`)) act("ban", { _user: u.id }, "Đã khóa tài khoản"); }}>Khóa tài khoản</Btn>}
          {u.jail_until && new Date(u.jail_until).getTime() > Date.now()
            ? <Btn variant="soft" onClick={() => act("unjail", { _user: u.id }, "Đã mở tạm giam")}>Mở tạm giam ngay</Btn>
            : <div className="space-y-2 rounded-xl bg-muted p-2">
              <label className="block text-xs font-bold" htmlFor="admin-jail-minutes">Thời gian giam (1–10080 phút)</label>
              <input id="admin-jail-minutes" type="number" min={1} max={10080} step={1} className="w-full rounded-lg border-2 bg-card px-3 py-2" value={jailMinutes} onChange={(e) => setJailMinutes(e.target.value)} />
              <Btn variant="danger" onClick={() => {
                const minutes = Number(jailMinutes);
                if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) { toast.error("Nhập số phút từ 1 đến 10080"); return; }
                if (confirm(`Giam ${u.username} trong ${minutes} phút?`)) void act("jail", { _user: u.id, _amount: minutes }, `Đã giam ${minutes} phút`);
              }}>Giam người chơi</Btn>
            </div>}
          <div className="grid grid-cols-2 gap-2">
            <Btn variant="soft" onClick={() => act("graduate", { _user: u.id }, "Đã cấp bằng đại học")}>Cấp bằng ĐH</Btn>
            <Btn variant="soft" onClick={() => act("reset_school", { _user: u.id }, "Đã hủy việc học")}>Hủy việc học</Btn>
          </div>
          <p className="pt-1 font-bold">Đất sở hữu ({theirPlots.length})</p>
          {theirPlots.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-card px-2 py-1">
              <span className="text-xs">#{p.id + 1} {TERRAINS[p.terrain].name} {p.building ? `${BUILDINGS[p.building].icon} c${p.level}` : ""} · {vnd(plotValue(plots, p))}</span>
              <button className="rounded-lg bg-destructive px-2 py-1 text-xs font-bold text-destructive-foreground"
                onClick={() => { if (confirm(`Tịch thu ô #${p.id + 1}?`)) act("reclaim_plot", { _plot: p.id }, "Đã tịch thu đất"); }}>Tịch thu</button>
            </div>
          ))}
          {theirPlots.length > 1 && <Btn variant="danger" onClick={() => { if (confirm("Tịch thu toàn bộ đất?")) act("reclaim_all", { _user: u.id }, "Đã tịch thu toàn bộ đất"); }}>Tịch thu toàn bộ đất</Btn>}
        </Card>
      )}
    </>
  );
}
