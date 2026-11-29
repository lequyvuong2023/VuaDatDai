import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen, Fish, ShoppingBag, X, MessageCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { FISH, RARITY, upgradeCost, type FishingInventory, type FishingSession, type FishingStage, type Spot } from "@/lib/fishing";
import { vnd } from "@/lib/game";
import { useEconomySummary } from "@/hooks/use-economy";
import { fishingSale } from "@/lib/tax";
import { FishArt } from "./fish-art";
import { FishingScene, ReelGauge } from "./fishing-scene";
import { titleLabel } from "@/lib/achievements";

type Angler = { user_id: string; stage: string; aim: number; updated_at: string };
type Profile = { id: string; username: string; outfit: string | null; title?: string | null };
type Action = "cast" | "hook" | "step" | "abort" | "sell" | "keep" | "upgrade" | "bait";
export function Fishing({ me, profiles, bubbles, onClose }: { me: string; profiles: Profile[]; bubbles: Record<string, string>; onClose: () => void }) {
  const qc = useQueryClient();
  const economy = useEconomySummary();
  const sale = (value: number, cost = 0) => fishingSale(value, cost, economy.data);
  const [spot, setSpot] = useState<Spot>("lake"), [bait, setBait] = useState<"worm" | "shrimp">("worm");
  const [aim, setAim] = useState(1), [stage, setStage] = useState<FishingStage>("idle");
  const [session, setSession] = useState<FishingSession | null>(null), [panel, setPanel] = useState<"book" | "bag" | "gear" | null>(null);
  const [busy, setBusy] = useState(false), [anglers, setAnglers] = useState<Angler[]>([]), [message, setMessage] = useState("");
  const hold = useRef(false), live = useRef(true), state = useRef<FishingSession | null>(null), lock = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null), offset = useRef(0);
  const sequence = useRef(0);
  const inventory = useQuery({ queryKey: ["fishingInventory", me], queryFn: async () => { const { data, error } = await supabase.rpc("fishing_inventory"); if (error) throw error; return data as unknown as FishingInventory; } });
  const refresh = useCallback(() => { void qc.invalidateQueries({ queryKey: ["fishingInventory", me] }); void qc.invalidateQueries({ queryKey: ["profiles"] }); void qc.invalidateQueries({ queryKey: ["economySummary"] }); }, [qc, me]);
  const action = useCallback(async (what: Action, catchId?: string) => {
    const request = ++sequence.current;
    const start = Date.now();
    const args = { _action: what, _spot: spot, _bait: bait, _holding: hold.current, ...(catchId ? { _catch: catchId } : {}), ...(state.current ? { _session: state.current.id } : {}) };
    const { data, error } = await supabase.rpc("fishing_action", args);
    if (error) throw new Error(error.message);
    const s = data as unknown as FishingSession;
    if (s.server_now) offset.current = Date.parse(s.server_now) - (start + Date.now()) / 2;
    if (!live.current && what === "cast" && s.id) void supabase.rpc("fishing_action", { _action: "abort", _session: s.id }).then(() => undefined);
    if (live.current && s.id && request === sequence.current) { state.current = s; setSession(s); setStage(s.stage); }
    return s;
  }, [spot, bait]);
  useEffect(() => {
    live.current = true;
    // A previous tab/closed window cannot leave a dangling fishing attempt.
    void supabase.rpc("fishing_action", { _action: "abort" }).then(() => undefined);
    const release = () => { hold.current = false; };
    window.addEventListener("pointerup", release); window.addEventListener("blur", release);
    return () => {
      live.current = false; hold.current = false;
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener("pointerup", release); window.removeEventListener("blur", release);
      const id = state.current?.id;
      void supabase.rpc("fishing_action", { _action: "abort", ...(id ? { _session: id } : {}) }).then(() => undefined);
      void supabase.from("fishing_presence").delete().eq("user_id", me).then(() => undefined);
    };
  }, [me]);
  useEffect(() => {
    let alive = true;
    const pull = async () => {
      const { data } = await supabase.from("fishing_presence").select("user_id,stage,aim,updated_at").eq("spot", spot).gt("updated_at", new Date(Date.now() - 20000).toISOString()).order("updated_at", { ascending: false }).limit(12);
      if (alive) setAnglers((data ?? []).filter(a => a.user_id !== me));
    };
    void pull();
    const channel = supabase.channel(`fishing-${spot}-${me}-${Math.random()}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "fishing_presence", filter: `spot=eq.${spot}` }, () => void pull()).on("postgres_changes", { event: "UPDATE", schema: "public", table: "fishing_presence", filter: `spot=eq.${spot}` }, () => void pull()).subscribe();
    const interval = setInterval(() => void pull(), 5000);
    return () => { alive = false; clearInterval(interval); void supabase.removeChannel(channel); };
  }, [spot, me]);
  useEffect(() => {
    let alive = true;
    const publish = async () => {
      if (!alive) return;
      await supabase.from("fishing_presence").upsert({ user_id: me, spot, stage, aim, updated_at: new Date().toISOString() });
      if (!alive || !live.current) await supabase.from("fishing_presence").delete().eq("user_id", me);
    };
    void publish(); const t = setInterval(() => void publish(), 8000);
    return () => { alive = false; clearInterval(t); };
  }, [me, spot, stage, aim]);
  useEffect(() => {
    if (stage !== "waiting" || !session?.bite_at) return;
    const bite = Date.parse(session.bite_at);
    const t = setTimeout(() => setStage("bite"), Math.max(0, bite - Date.now() - offset.current));
    return () => clearTimeout(t);
  }, [stage, session?.bite_at]);
  useEffect(() => {
    if (stage !== "bite") return;
    const t = setTimeout(() => { if (lock.current) return; void action("hook").catch(e => toast.error(String(e))); }, Math.max(0, Date.parse(session?.bite_at ?? "") + 2400 - Date.now() - offset.current + 80));
    return () => clearTimeout(t);
  }, [stage, action, session?.bite_at]);
  useEffect(() => {
    if (stage !== "reeling") return;
    let alive = true;
    const step = async () => {
      try {
        const s = await action("step");
        if (!alive || !live.current) return;
        if (s.stage === "reeling") timer.current = setTimeout(() => void step(), 140);
        else { hold.current = false; refresh(); }
      } catch (e) { if (alive && live.current) { toast.error((e as Error).message); setStage("missed"); hold.current = false; } }
    };
    timer.current = setTimeout(() => void step(), 160);
    return () => { alive = false; if (timer.current) clearTimeout(timer.current); };
  }, [stage, action, refresh]);
  async function command(what: Action, id?: string, selectedBait?: "worm" | "shrimp") {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      if (what === "cast") { setStage("casting"); setPanel(null); }
      if (what === "sell") { const c = (inventory.data?.bag ?? []).find(c => c.id === id) ?? session?.catch; if (c) { const quote = sale(c.value, c.bait_cost); if (!window.confirm(`Bán cá: ${vnd(quote.gross)} · thuế dự kiến ${vnd(quote.tax)} · nhận ${vnd(quote.net)}. Thuế theo lãi hôm nay, không tính vốn mồi. Xác nhận bán?`)) return; } }
      const s = selectedBait ? await supabase.rpc("fishing_action", { _action: what, _bait: selectedBait }).then(({ data, error }) => { if (error) throw new Error(error.message); return data as unknown as FishingSession; }) : await action(what, id);
      if (what === "cast" && live.current) { setStage("casting"); timer.current = setTimeout(() => { if (live.current) setStage(s.stage); }, 750); }
      if (["cast", "sell", "keep", "upgrade", "bait"].includes(what)) refresh();
      if(what==="hook" && s.stage==="caught")refresh();
      if (what === "sell") { toast.success("Cá đã bán, tiền đã vào tài khoản"); if (id === session?.catch?.id) { setStage("idle"); setSession(null); } }
      if (what === "keep") { toast.success("Đã lưu cá vào bể"); if (id === session?.catch?.id) { setStage("idle"); setSession(null); } }
      if (what === "abort") { hold.current = false; setStage("idle"); }
    } catch (e) { toast.error((e as Error).message); if (what === "cast") setStage("idle"); }
    finally { if (live.current) setBusy(false); lock.current = false; }
  }
  const gear = inventory.data?.gear, bag = inventory.data?.bag ?? [], book = inventory.data?.book ?? [];
  const fish = FISH.find(f => f.id === session?.catch?.fish_id);
  const active = ["casting", "waiting", "bite", "reeling"].includes(stage);
  const labels: Record<FishingStage, string> = { idle: "Một ngày đẹp trời để câu cá", casting: "Đang quăng cần…", waiting: "Phao đang nhấp nhô…", bite: "CẮN CÂU!", reeling: "Cá đang giãy!", caught: "Bắt được cá rồi!", missed: "Cá đã nhả mồi" };
  return <section role="dialog" aria-modal="true" aria-label="Câu cá" className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-sky" data-fishing-stage={stage}>
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <FishingScene stage={stage} aim={aim} session={session} username={profiles.find(p => p.id === me)?.username ?? "Bạn"} title={titleLabel(profiles.find(p => p.id === me)?.title)} outfit={profiles.find(p => p.id === me)?.outfit ?? null} anglers={anglers.slice(0, 4).map(a => ({ id: a.user_id, name: profiles.find(p => p.id === a.user_id)?.username ?? "Người câu", title: titleLabel(profiles.find(p => p.id === a.user_id)?.title), stage: a.stage }))} onAim={setAim} />
      <header className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <div className="rounded-xl border bg-card/95 px-3 py-2 shadow-sm"><h1 className="text-xl font-extrabold text-primary">Câu cá</h1><p className="text-xs font-bold">{spot === "lake" ? "Hồ sen" : "Bến sông"} · {anglers.length + 1} người câu</p></div>
        <div className="flex gap-1.5"><Button variant="secondary" size="icon" aria-label="Sổ cá" title="Sổ cá" onClick={() => setPanel(panel === "book" ? null : "book")}><BookOpen /></Button><Button variant="secondary" size="icon" aria-label="Túi cá" title="Túi cá" onClick={() => setPanel(panel === "bag" ? null : "bag")}><Fish /></Button><Button variant="secondary" size="icon" aria-label="Cần và mồi" title="Cần và mồi" disabled={active} onClick={() => setPanel(panel === "gear" ? null : "gear")}><ShoppingBag /></Button><Button size="icon" aria-label="Thoát câu cá" title="Thoát câu cá" className="bg-teal text-teal-foreground" onClick={onClose}><X /></Button></div>
      </header>
      <div className="absolute left-3 top-24 flex gap-1 rounded-lg border bg-card/90 p-1"><Button size="sm" variant={spot === "lake" ? "default" : "ghost"} disabled={active} onClick={() => { setSpot("lake"); setStage("idle"); }}>🌸 Hồ sen</Button><Button size="sm" variant={spot === "river" ? "default" : "ghost"} disabled={active} onClick={() => { setSpot("river"); setStage("idle"); }}>🌿 Bến sông</Button></div>
      <div className="pointer-events-none absolute right-3 top-24 max-w-[40%] space-y-2">{anglers.slice(0, 4).map((a) => <div key={a.user_id} className="flex items-center gap-2 rounded-lg border bg-card/95 p-2 text-xs shadow-sm"><span className="text-2xl">🎣</span><div className="min-w-0"><b className="block truncate">{profiles.find(p => p.id === a.user_id)?.username ?? "Người câu"}</b><span>{a.stage === "reeling" ? "Đang kéo cá" : "Đang câu"}</span>{bubbles[a.user_id] && <p className="mt-1 break-words rounded-md bg-secondary px-2 py-1">{bubbles[a.user_id]}</p>}</div></div>)}</div>
      {bubbles[me] && <div className="absolute bottom-[48%] left-[23%] max-w-48 -translate-x-1/2 rounded-xl border bg-card px-3 py-2 text-xs shadow-sm">{bubbles[me]}</div>}
      <div className="pointer-events-none absolute inset-x-3 bottom-4 text-center"><span className={`inline-block rounded-full border bg-card/95 px-5 py-2 font-display text-lg font-extrabold shadow-sm ${stage === "bite" ? "animate-coin text-destructive" : "text-primary"}`}>{labels[stage]}</span></div>
      {stage === "caught" && session?.catch && <div className="absolute inset-0 flex items-center justify-center bg-foreground/20 p-4"><div className="w-full max-w-xs rounded-2xl border-2 border-gold bg-card p-4 text-center shadow-card"><p className="text-sm font-bold text-primary">✨ Bắt được cá rồi!</p><div className="mx-auto h-28 w-48"><FishArt id={session.catch.fish_id} /></div><h2 className="text-2xl font-extrabold">{fish?.name}</h2><p className="text-xs font-bold text-muted-foreground">{RARITY[fish?.rarity ?? 1]} · {session.catch.size_cm} cm</p><div className="mt-4 grid grid-cols-2 gap-2"><Button disabled={busy} onClick={() => void command("sell", session.catch?.id)}>Bán {vnd(sale(session.catch.value, session.catch.bait_cost).net)}</Button><Button variant="secondary" disabled={busy} onClick={() => void command("keep", session.catch?.id)}>Lưu vào bể</Button></div><Button className="mt-2 w-full" variant="ghost" disabled={busy} onClick={() => { setStage("idle"); setSession(null); }}>Câu tiếp</Button></div></div>}
      {panel && <aside className="absolute inset-3 z-10 flex flex-col overflow-hidden rounded-xl border bg-card/98 shadow-card sm:inset-y-3 sm:left-auto sm:w-96"><div className="flex items-center justify-between border-b p-3"><h2 className="text-lg font-bold">{panel === "book" ? `Sổ cá · ${book.length}/${FISH.length}` : panel === "bag" ? `Túi & bể cá · ${bag.length}/100` : "Cần & mồi"}</h2><Button variant="ghost" size="icon" aria-label="Đóng sổ cá" onClick={() => setPanel(null)}><X /></Button></div><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {panel === "book" && <div className="grid grid-cols-2 gap-2">{FISH.map(f => { const b = book.find(b => b.fish_id === f.id); return <div key={f.id} className="rounded-lg border bg-background p-2 text-center"><div className="h-20"><FishArt id={f.id} hidden={!b} /></div><b className="text-xs">{b ? f.name : "Chưa khám phá"}</b><p className="text-[10px] text-muted-foreground">{RARITY[f.rarity]} · {b ? `${b.count} cá · kỷ lục ${b.biggest} cm` : f.spot === "lake" ? "Hồ sen" : "Bến sông"}</p></div>; })}</div>}
        {panel === "bag" && <div className="space-y-2">{!bag.length && <p className="py-8 text-center text-sm text-muted-foreground">Túi cá đang trống.</p>}{bag.map(c => <div key={c.id} className="flex items-center gap-2 rounded-lg border p-2"><div className="h-14 w-20 shrink-0"><FishArt id={c.fish_id} /></div><div className="min-w-0 flex-1"><b className="text-xs">{FISH.find(f => f.id === c.fish_id)?.name}</b><p className="text-xs">{c.size_cm} cm {c.kept ? "· Trong bể" : ""}</p></div><Button size="sm" disabled={busy} onClick={() => void command("sell", c.id)}>Bán {vnd(sale(c.value, c.bait_cost).net)}</Button></div>)}</div>}
        {panel === "gear" && <div className="space-y-5"><div className="border-b pb-4"><p className="text-4xl">🎣</p><h3 className="text-xl font-bold">Cần cấp {gear?.rod_level ?? 1}</h3>{gear && gear.rod_level < 4 ? <Button className="mt-3 w-full" disabled={busy} onClick={() => void command("upgrade")}>Nâng cấp · {vnd(upgradeCost(gear.rod_level))}</Button> : <p className="text-sm text-primary">Cấp cao nhất</p>}</div><h3 className="font-bold">Mồi câu</h3><div className="flex items-center justify-between gap-2"><span>🪱 Giun · {gear?.worms ?? 0}</span><Button size="sm" disabled={busy} onClick={() => void command("bait", undefined, "worm")}>10 mồi · 10.000đ</Button></div><div className="flex items-center justify-between gap-2"><span>🦐 Tôm · {gear?.shrimp ?? 0}</span><Button size="sm" disabled={busy} onClick={() => void command("bait", undefined, "shrimp")}>10 mồi · 30.000đ</Button></div><p className="text-xs text-muted-foreground">Miễn thuế mua mồi · Mồi tôm tăng cơ hội gặp cá hiếm.</p></div>}
      </div></aside>}
    </div>
    <footer className="relative z-10 shrink-0 border-t bg-card px-3 py-2 sm:px-5 sm:py-3"><div className="mx-auto max-w-lg space-y-2">
      {stage === "reeling" && session ? <ReelGauge session={session} clockOffset={offset.current} /> : <div className="flex items-center justify-between gap-2 text-xs"><div className="flex items-center gap-1"><Button variant="ghost" size="icon" aria-label="Ngắm trái" disabled={active} onClick={() => setAim(a => Math.max(0, a - 1))}><ChevronLeft /></Button><span className="whitespace-nowrap">Điểm {aim + 1}</span><Button variant="ghost" size="icon" aria-label="Ngắm phải" disabled={active} onClick={() => setAim(a => Math.min(2, a + 1))}><ChevronRight /></Button></div><select aria-label="Mồi câu" value={bait} disabled={active} onChange={e => setBait(e.target.value === "shrimp" ? "shrimp" : "worm")} className="h-9 max-w-40 rounded-lg border bg-background px-2 font-bold"><option value="worm">🪱 Giun ({gear?.worms ?? 0})</option><option value="shrimp">🦐 Tôm ({gear?.shrimp ?? 0})</option></select></div>}
      <div className="flex gap-2">{stage === "reeling" ? <Button aria-label="Giữ để kéo cá" className="h-12 flex-1 touch-none select-none bg-teal text-lg font-extrabold text-teal-foreground" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold.current = true; }} onPointerUp={() => { hold.current = false; }} onPointerCancel={() => { hold.current = false; }} onKeyDown={e => { if (e.key === " " || e.key === "Enter") hold.current = true; }} onKeyUp={() => { hold.current = false; }}>Giữ để kéo cá</Button> : <Button className={`h-12 flex-1 text-lg font-extrabold ${stage === "bite" ? "bg-destructive text-destructive-foreground" : ""}`} disabled={busy || stage === "casting" || stage === "caught" || inventory.isPending || inventory.isError} onClick={() => void command(stage === "waiting" || stage === "bite" ? "hook" : "cast")}>{stage === "bite" ? "Kéo!" : stage === "waiting" ? "Kéo sớm" : stage === "missed" ? "Câu tiếp" : "Thả cần"}</Button>}{active && <Button variant="secondary" className="h-12" disabled={busy} onClick={() => void command("abort")}>Thu cần</Button>}</div>
      <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); const text = message.trim(); if (!text) return; void supabase.rpc("send_chat", { _body: text }).then(({ error }) => { if (error) toast.error(error.message); else setMessage(""); }); }}><MessageCircle className="size-4 shrink-0 text-teal" /><input aria-label="Chat tại hồ câu" maxLength={200} value={message} onChange={e => setMessage(e.target.value)} placeholder="Trò chuyện cùng người câu…" className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs" /><Button type="submit" size="sm" variant="secondary" disabled={!message.trim()}>Gửi</Button></form>
      {inventory.isError && <p className="text-xs text-destructive">Không tải được kho cá. <Button size="sm" variant="ghost" onClick={() => void inventory.refetch()}>Thử lại</Button></p>}
    </div></footer>
  </section>;
}