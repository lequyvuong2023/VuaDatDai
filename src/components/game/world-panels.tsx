import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Btn, Card, MoneyInput, type Run } from "./ui";
import { JOBS, vnd, type Job, type Plot } from "@/lib/game";
import { PROVINCES, TAXI_MAX_KM, distanceKm, travelFare } from "@/lib/provinces";
import { EconomyPanel } from './economy-panel';

// Map of Vietnam: pick a province, travel by taxi or plane.
export function MapPanel({ province, coins, run }: { province: number; coins: number; run: Run }) {
  const [to, setTo] = useState<number | null>(null);
  const lat = (v: number) => ((23.4 - v) / (23.4 - 8.5)) * 100, lng = (v: number) => ((v - 102.1) / (109.5 - 102.1)) * 100;
  const km = to !== null ? distanceKm(province, to) : 0;
  return (
    <>
      <Card title={`🌏 Bạn đang ở ${PROVINCES[province]?.name}`}>
        <div className="relative mx-auto aspect-[1/1.6] w-full max-w-[260px] rounded-2xl border-2 bg-sky/40">
          {PROVINCES.map((p) => (
            <button key={p.idx} title={p.name} onClick={() => setTo(p.idx)}
              style={{ top: `${lat(p.lat)}%`, left: `${lng(p.lng)}%` }}
              className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background ${p.idx === province ? "bg-primary ring-2 ring-primary" : p.idx === to ? "bg-destructive" : "bg-foreground/60"}`} />
          ))}
        </div>
        <select className="w-full rounded-xl border-2 bg-card px-3 py-2" value={to ?? ""} onChange={(e) => setTo(e.target.value === "" ? null : Number(e.target.value))}>
          <option value="">Chọn tỉnh muốn đến…</option>
          {PROVINCES.map((p) => <option key={p.idx} value={p.idx} disabled={p.idx === province}>{p.name} · giá đất x{p.land} · lương x{p.wage}</option>)}
        </select>
        {to !== null && to !== province && (
          <>
            <p>{PROVINCES[to]?.name}: cách <b>{Math.round(km)} km</b></p>
            <Btn variant="soft" disabled={km > TAXI_MAX_KM || coins < travelFare(km, "taxi")} onClick={() => run(() => supabase.rpc("travel", { _to: to, _mode: "taxi" }), "Đã tới nơi bằng taxi")}>
              🚕 Taxi <span>{km > TAXI_MAX_KM ? "Quá xa" : vnd(travelFare(km, "taxi"))}</span></Btn>
            <Btn disabled={coins < travelFare(km, "plane")} onClick={() => run(() => supabase.rpc("travel", { _to: to, _mode: "plane" }), "Hạ cánh an toàn ✈️")}>
              ✈️ Máy bay <span>{vnd(travelFare(km, "plane"))}</span></Btn>
            <p className="text-xs text-muted-foreground">Miễn thuế vé đi lại. Lương nhiệm vụ và giá đất thay đổi theo vùng.</p>
          </>
        )}
      </Card>
    </>
  );
}

type Item = { id: string; kind: string; name: string; icon: string; price: number; speed: number };

export function ShopPanel({ me, myPlots, shopIndex, run }: { me: { outfit: string | null; vehicle: string | null; pants: string | null; shoes: string | null; jewelry: string | null }; myPlots: Plot[]; shopIndex: number; run: Run }) {
  const items = useQuery({ queryKey: ["shopItems"], staleTime: Infinity, queryFn: async () => (await supabase.from("shop_items").select("*").order("sort")).data as Item[] ?? [] });
  const owned = useQuery({ queryKey: ["owned"], queryFn: async () => (await supabase.from("owned_items").select("item_id")).data?.map((r) => r.item_id) ?? [] });
  const [plot, setPlot] = useState<number | null>(myPlots[0]?.id ?? null);
  const price = (i: Item) => Math.round(i.price * shopIndex);
  const section = (kind: string, title: string) => (
    <Card title={title}>
      {kind === "decor" && (
        <select className="w-full rounded-xl border-2 bg-card px-3 py-2" value={plot ?? ""} onChange={(e) => setPlot(Number(e.target.value))}>
          {myPlots.length === 0 && <option value="">Bạn chưa có đất</option>}
          {myPlots.map((p) => <option key={p.id} value={p.id}>Ô #{(p.id % 100) + 1} · {PROVINCES[Math.floor(p.id / 100)]?.name}</option>)}
        </select>
      )}
      {(items.data ?? []).filter((i) => i.kind === kind).map((i) => {
        const has = owned.data?.includes(i.id);
        const on = [me.outfit, me.vehicle, me.pants, me.shoes, me.jewelry].includes(i.id);
        return (
          <div key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border-2 bg-card p-2">
            <div className="min-w-0"><b>{i.icon} {i.name}</b>{kind === "vehicle" && <span className="text-xs text-muted-foreground"> · tốc độ x{i.speed}</span>}</div>
            {kind !== "decor" && has
              ? <button className="rounded-lg bg-muted px-3 py-1 text-xs font-bold" onClick={() => run(() => supabase.rpc("shop_equip", { _kind: kind, _item: (on ? null : i.id) as string }), on ? "Đã cất" : "Đã dùng")}>{on ? "Đang dùng ✓" : "Dùng"}</button>
              : <button className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground" onClick={() => run(() => supabase.rpc("shop_buy", kind === "decor" ? { _item: i.id, _plot: plot ?? -1 } : { _item: i.id }), "Đã mua!")}>{vnd(price(i))}</button>}
          </div>
        );
      })}
    </Card>
  );
  return (
    <>
      <p className="text-xs text-muted-foreground">Cửa hàng do nhà nước ảo (AI) quản lý giá · chỉ số giá {(shopIndex * 100).toFixed(1)} · miễn thuế mua sắm để bảo vệ vốn.</p>
      {section("outfit", "👕 Shop quần áo")}
      {section("pants", "👖 Quần / váy")}
      {section("shoes", "👟 Giày dép")}
      {section("jewelry", "💍 Trang sức & phụ kiện")}
      {section("vehicle", "🛵 Shop phương tiện")}
      {section("decor", "🏮 Đồ trang trí nhà")}
    </>
  );
}

type Company = { id: string; owner_id: string; plot_id: number; name: string; industry: string; cash: number; shares_total: number; productivity: number; last_revenue: number; last_profit: number; tasks_done: number };
type Task = { id: string; company_id: string; title: string; reward: number; duration_sec: number; taken_by: string | null; ends_at: string | null; done: boolean };

export function CompanyPanel({ me, towers, profiles, demand, note, run }: {
  me: string; towers: Plot[]; profiles: { id: string; username: string }[]; demand: Record<string, number>; note: string | null; run: Run;
}) {
  const companies = useQuery({ queryKey: ["companies"], queryFn: async () => (await supabase.from("companies").select("*").order("cash", { ascending: false })).data as Company[] ?? [] });
  const shares = useQuery({ queryKey: ["companyShares"], queryFn: async () => (await supabase.from("company_shares").select("*")).data ?? [] });
  const tasks = useQuery({ queryKey: ["companyTasks"], refetchInterval: 5000, queryFn: async () => (await supabase.from("company_tasks").select("*").eq("done", false).order("created_at")).data as Task[] ?? [] });
  const [name, setName] = useState(""); const [ind, setInd] = useState<Job>("seller"); const [cap, setCap] = useState("200000000");
  const [plot, setPlot] = useState<number | null>(null);
  const [amt, setAmt] = useState("10000000"); const [title, setTitle] = useState(""); const [reward, setReward] = useState("1000000"); const [mins, setMins] = useState("5");
  const uname = (id: string | null) => profiles.find((p) => p.id === id)?.username ?? "?";
  const free = towers.filter((t) => !(companies.data ?? []).some((c) => c.plot_id === t.id));
  const act = (args: Record<string, unknown>, ok: string) => run(() => supabase.rpc("company_action", args as never), ok);
  const mine = (companies.data ?? []).filter((c) => c.owner_id === me);
  return (
    <>
      <Card title="📊 Nhu cầu NPC hôm nay (AI)">
        <div className="grid grid-cols-5 gap-1 text-center text-xs">
          {(Object.keys(JOBS) as Job[]).filter((j) => j !== "thief").map((j) => <div key={j} className="rounded-lg bg-card p-1">{JOBS[j].icon}<br /><b className={(demand[j] ?? 1) >= 1 ? "text-primary" : "text-destructive"}>x{(demand[j] ?? 1).toFixed(2)}</b></div>)}
        </div>
        {note && <p className="text-xs text-muted-foreground">📰 {note}</p>}
      </Card>
      <Card title="🏢 Mở công ty">
        {free.length === 0 ? <p className="text-muted-foreground">Bạn cần sở hữu hoặc thuê một chung cư (chưa có công ty) để mở công ty.</p> : <>
          <select className="w-full rounded-xl border-2 bg-card px-3 py-2" value={plot ?? ""} onChange={(e) => setPlot(Number(e.target.value))}>
            <option value="">Chọn chung cư…</option>
            {free.map((t) => <option key={t.id} value={t.id}>Chung cư ô #{(t.id % 100) + 1} · {PROVINCES[Math.floor(t.id / 100)]?.name}</option>)}
          </select>
          <input className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder="Tên công ty" value={name} onChange={(e) => setName(e.target.value)} />
          <select className="w-full rounded-xl border-2 bg-card px-3 py-2" value={ind} onChange={(e) => setInd(e.target.value as Job)}>
            {(Object.keys(JOBS) as Job[]).filter((j) => j !== "thief").map((j) => <option key={j} value={j}>{JOBS[j].icon} Ngành {JOBS[j].name}</option>)}
          </select>
          <MoneyInput value={cap} onChange={setCap} placeholder="Vốn (tối thiểu 200 triệu)" />
          <Btn disabled={plot === null} onClick={() => act({ _action: "create", _plot: plot, _name: name, _industry: ind, _amount: Number(cap) }, "Đã mở công ty!")}>Mở công ty <span>Miễn lệ phí</span></Btn>
        </>}
      </Card>
      {mine.map((c) => (
        <Card key={c.id} title={`🍸 Mini bar · ${c.name}`}>
          <p className="text-xs text-muted-foreground">Đăng việc cho mọi người làm. Lương trả từ quỹ công ty; làm càng nhiều việc, năng suất càng cao.</p>
          <input className="w-full rounded-xl border-2 bg-card px-3 py-2" placeholder="Tên việc (vd: Giao 20 đơn hàng)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <MoneyInput value={reward} onChange={setReward} placeholder="Lương" />
            <input inputMode="numeric" className="w-full rounded-xl border-2 bg-card px-3 py-2" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, ""))} placeholder="Phút" />
          </div>
          <Btn onClick={() => act({ _action: "post", _company: c.id, _title: title, _amount: Number(reward), _duration: Number(mins) * 60 }, "Đã đăng việc")}>Đăng việc</Btn>
        </Card>
      ))}
      <Card title="🍸 Việc đang tuyển (mini bar)">
        {(tasks.data ?? []).length === 0 && <p className="text-muted-foreground">Chưa có việc nào.</p>}
        {(tasks.data ?? []).map((t) => {
          const co = companies.data?.find((c) => c.id === t.company_id);
          const left = t.ends_at ? Math.max(0, Math.ceil((new Date(t.ends_at).getTime() - Date.now()) / 1000)) : 0;
          return (
            <div key={t.id} className="rounded-xl border-2 bg-card p-2">
              <p><b>{t.title}</b> · {co?.name}</p>
              <p className="text-xs text-muted-foreground">Lương {vnd(t.reward)} · {Math.round(t.duration_sec / 60)} phút{t.taken_by ? ` · ${uname(t.taken_by)} đang làm` : ""}</p>
              {!t.taken_by && <Btn variant="soft" onClick={() => act({ _action: "take", _task: t.id }, "Đã nhận việc")}>Nhận việc</Btn>}
              {t.taken_by === me && <Btn disabled={left > 0} onClick={() => act({ _action: "claim", _task: t.id }, "Đã nhận lương")}>{left > 0 ? `Còn ${left}s` : "Nhận lương"}</Btn>}
            </div>
          );
        })}
      </Card>
      <Card title="💼 Công ty trong nước · góp vốn chia lợi nhuận">
        <MoneyInput value={amt} onChange={setAmt} placeholder="Số tiền góp vốn" />
        {(companies.data ?? []).map((c) => {
          const myShares = shares.data?.find((s) => s.company_id === c.id && s.user_id === me)?.shares ?? 0;
          const price = Math.max(10000, Math.floor(c.cash / Math.max(1, c.shares_total)));
          return (
            <div key={c.id} className="rounded-xl border-2 bg-card p-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><b className="truncate">{c.name}</b><span className={c.last_profit >= 0 ? "text-primary" : "text-destructive"}>{c.last_profit >= 0 ? "▲" : "▼"} {vnd(c.last_profit)}</span></div>
              <p className="text-xs text-muted-foreground">{JOBS[c.industry as Job]?.icon} {JOBS[c.industry as Job]?.name} · Chủ: {uname(c.owner_id)} · Quỹ {vnd(c.cash)} · {vnd(price)}/cp · Năng suất x{Number(c.productivity).toFixed(2)}</p>
              {myShares > 0 && <p className="text-xs">Bạn giữ {myShares}/{c.shares_total} cp ({((myShares / c.shares_total) * 100).toFixed(1)}%)</p>}
              <div className="mt-1 grid grid-cols-2 gap-2">
                <Btn onClick={() => act({ _action: "invest", _company: c.id, _amount: Number(amt) }, "Đã góp vốn")}>Góp vốn</Btn>
                <Btn variant="soft" disabled={myShares < 1} onClick={() => act({ _action: "divest", _company: c.id, _amount: Math.max(1, Math.floor(myShares / 2)) }, "Đã bán bớt cổ phần")}>Bán ½ cp</Btn>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">Mỗi 24 phút công ty lời/lỗ theo nhu cầu NPC. Chỉ thuế lũy tiến trên lãi, chia 50% lãi sau thuế thành cổ tức; không thu trùng cổ tức. Vốn không chịu thuế.</p>
      </Card>
    </>
  );
}

export function TreasuryPanel({ events }: { events: { id: number; kind: string; title: string; cost: number; starts_at: string; province: number | null }[] }) {
  const tr = useQuery({ queryKey: ["treasury"], queryFn: async () => (await supabase.from("treasury").select("*").eq("id", 1).single()).data });
  const taxes = useQuery({ queryKey: ["myTaxes"], queryFn: async () => (await supabase.from("tax_log").select("*").order("created_at", { ascending: false }).limit(15)).data ?? [] });
  return (
    <>
      <EconomyPanel />
      <Card title="🏛️ Kho bạc Nhà nước">
        <p>Số dư: <b className="text-primary">{vnd(Number(tr.data?.balance ?? 0))}</b></p>
        <p className="text-xs text-muted-foreground">Đã thu {vnd(Number(tr.data?.total_collected ?? 0))} · đã chi {vnd(Number(tr.data?.total_spent ?? 0))}</p>
        <p className="text-xs text-muted-foreground">Mỗi ngày game, khi kho bạc có từ 20 triệu, nhà nước chi tối đa 5% cho an sinh và nhạc hội; ưu tiên giữ quỹ hỗ trợ lao động.</p>
      </Card>
      <Card title="🎤 Sự kiện gần đây">
        {events.length === 0 && <p className="text-muted-foreground">Chưa có sự kiện.</p>}
        {events.map((e) => <p key={e.id}>{e.kind === "concert" ? "🎶" : "🤝"} {e.title}{e.province !== null ? ` · ${PROVINCES[e.province]?.name}` : ""} · {vnd(Number(e.cost))}</p>)}
      </Card>
      <Card title="🧾 Thuế bạn đã nộp">
        {(taxes.data ?? []).length === 0 && <p className="text-muted-foreground">Chưa có.</p>}
        {(taxes.data ?? []).map((t) => <p key={t.id} className="flex justify-between"><span>{t.kind}</span><b>{vnd(Number(t.amount))}</b></p>)}
      </Card>
    </>
  );
}
