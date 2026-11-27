import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Msg = { id: number; user_id: string; province: number; body: string; created_at: string };
const BUBBLE_MS = 7000;

// Province chat; recent messages also show as speech bubbles over each player.
export function Chat({ province, profiles, onBubbles }: { province: number; profiles: { id: string; username: string }[]; onBubbles: (b: Record<string, string>) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    supabase.from("chat_messages").select("*").eq("province", province).order("id", { ascending: false }).limit(40)
      .then(({ data }) => { if (alive) setMsgs((data ?? []).reverse()); });
    const ch = supabase.channel(`chat-${province}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `province=eq.${province}` },
        ({ new: m }) => setMsgs((x) => [...x.slice(-60), m as Msg])).subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [province]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
    const calc = () => {
      const now = Date.now(), b: Record<string, string> = {};
      for (const m of msgs) if (now - new Date(m.created_at).getTime() < BUBBLE_MS) b[m.user_id] = m.body;
      onBubbles(b);
    };
    calc(); const t = setInterval(calc, 1000); return () => clearInterval(t);
  }, [msgs, onBubbles]);
  async function send() {
    const b = text.trim(); if (!b) return;
    setText("");
    const { error } = await supabase.rpc("send_chat", { _body: b });
    if (error) { toast.error(error.message); setText(b); }
  }
  const name = (id: string) => profiles.find((p) => p.id === id)?.username ?? "?";
  return (
    <div className="absolute left-3 top-20 z-10 w-[260px] max-w-[calc(100vw-1.5rem)]">
      <button onClick={() => setOpen((o) => !o)} className="mb-1 rounded-full bg-card/90 px-3 py-1 text-xs font-bold shadow-tile">💬 Chat tỉnh {open ? "▾" : "▸"}</button>
      {open && (
        <div className="rounded-2xl bg-foreground/55 p-2 text-background backdrop-blur-sm">
          <div ref={box} className="max-h-36 space-y-0.5 overflow-y-auto text-xs">
            {msgs.length === 0 && <p className="opacity-70">Chưa có tin nhắn. Chào mọi người đi!</p>}
            {msgs.map((m) => <p key={m.id} className="break-words"><b className="text-accent">{name(m.user_id)}:</b> {m.body}</p>)}
          </div>
          <form className="mt-1 flex gap-1" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Nhập tin nhắn…" className="min-w-0 flex-1 rounded-lg bg-background px-2 py-1 text-xs text-foreground" />
            <button className="shrink-0 rounded-lg bg-primary px-2 text-xs font-bold text-primary-foreground">Gửi</button>
          </form>
        </div>
      )}
    </div>
  );
}
