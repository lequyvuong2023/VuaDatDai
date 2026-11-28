import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { titleLabel } from "@/lib/achievements";
import { PROVINCES } from "@/lib/provinces";
import { ChevronDown, ChevronUp, MessageCircle, Send } from "lucide-react";

type Msg = { id: number; user_id: string; province: number; body: string; created_at: string };
const BUBBLE_MS = 7000;

// Server-wide chat; recent messages also show as speech bubbles over each player.
export function Chat({ profiles, onBubbles, onView, open: openProp, onOpenChange }: { profiles: { id: string; username: string; title?: string | null }[]; onBubbles: (b: Record<string, string>) => void; onView: (id: string) => void; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [openLocal, setOpenLocal] = useState(true);
  const open = openProp ?? openLocal;
  const setOpen = (f: (o: boolean) => boolean) => { const v = f(open); setOpenLocal(v); onOpenChange?.(v); };
  const [sending, setSending] = useState(false);
  const nearBottom = useRef(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    setMsgs([]);
    onBubbles({});
    supabase.from("chat_messages").select("*").order("id", { ascending: false }).limit(40)
      .then(({ data }) => { if (alive) setMsgs((data ?? []).reverse()); });
    const ch = supabase.channel(`chat-all-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" },
        ({ new: m }) => setMsgs((x) => x.some(item => item.id === (m as Msg).id) ? x : [...x.slice(-59), m as Msg])).subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (nearBottom.current) box.current?.scrollTo({ top: box.current.scrollHeight });
    const calc = () => {
      const now = Date.now(), b: Record<string, string> = {};
      for (const m of msgs) if (now - new Date(m.created_at).getTime() < BUBBLE_MS) b[m.user_id] = m.body;
      onBubbles(b);
    };
    calc(); const t = setInterval(calc, 1000); return () => clearInterval(t);
  }, [msgs, onBubbles]);
  async function send() {
    const b = text.trim(); if (!b || sending) return;
    setSending(true);
    try {
      const { error } = await supabase.rpc("send_chat", { _body: b });
      if (error) toast.error(error.message);
      else { setText(""); nearBottom.current = true; }
    } catch { toast.error("Chưa gửi được tin nhắn, thử lại nhé"); }
    finally { setSending(false); }
  }
  const name = (id: string) => profiles.find((p) => p.id === id)?.username ?? "?";
  return (
    <div className="min-w-0 shrink-0 overflow-hidden rounded-2xl border bg-card/95 shadow-card backdrop-blur-sm">
      <Button variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="h-10 w-full justify-between rounded-none px-4 text-xs">
        <span className="flex items-center gap-2"><MessageCircle className="size-4" /> Chat toàn server <span className="text-muted-foreground">· {msgs.length}</span></span>{open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
      </Button>
      {open && (
        <div className="px-3 pb-3">
          <div ref={box} onScroll={() => { const el = box.current; if (el) nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }} className="h-28 space-y-2 overflow-y-auto overscroll-contain pr-1 text-xs">
            {msgs.length === 0 && <p className="text-muted-foreground">Chưa có tin nhắn.</p>}
            {msgs.map((m) => <div key={m.id} className="min-w-0"><p className="flex items-center justify-between gap-2"><button type="button" onClick={() => onView(m.user_id)} className="min-w-0 truncate text-left font-bold text-primary hover:underline">{name(m.user_id)}{titleLabel(profiles.find((p) => p.id === m.user_id)?.title) ? <span className="ml-1 text-[10px] font-semibold text-muted-foreground">{titleLabel(profiles.find((p) => p.id === m.user_id)?.title)}</span> : null}<span className="ml-1 text-[10px] font-normal text-muted-foreground">· {PROVINCES[m.province]?.name}</span></button><time className="shrink-0 text-[10px] text-muted-foreground">{new Date(m.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time></p><p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p></div>)}
          </div>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <input aria-label="Tin nhắn" disabled={sending} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Nhập tin nhắn…" className="h-10 min-w-0 flex-1 rounded-lg border bg-card px-3 text-sm" />
            <Button type="submit" size="icon" title="Gửi tin nhắn" aria-label="Gửi tin nhắn" disabled={sending || !text.trim()} className="size-10 shrink-0 rounded-lg"><Send className="size-4" /></Button>
          </form>
        </div>
      )}
    </div>
  );
}
