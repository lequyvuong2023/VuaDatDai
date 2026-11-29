import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { cardAction } from "@/lib/cards.functions";
import { boardAction } from "@/lib/board.functions";
import { isNpc, NPC_JOIN_MS, NPC_THINK_MS } from "@/lib/npc";
import { turnExpired, turnStart, type TimedGame } from "@/lib/turns";

// Keep active tables progressing even while their panel is closed.
export function useTableDriver() {
  const qc = useQueryClient();
  const cards = useServerFn(cardAction), boards = useServerFn(boardAction);
  const cardTables = useQuery({ queryKey: ["cardTables"], queryFn: async () => (await supabase.from("card_tables").select("*").order("created_at", { ascending: false }).limit(30)).data ?? [], refetchInterval: 15000 });
  const boardTables = useQuery({ queryKey: ["boardTables"], queryFn: async () => (await supabase.from("board_tables").select("*").order("created_at", { ascending: false }).limit(30)).data ?? [], refetchInterval: 15000 });
  const captained = useRef<{card:string[];board:string[]}>({card:[],board:[]});
  useEffect(()=>{
    let alive=true,busy=false;
    const heartbeat=async()=>{if(busy || document.visibilityState==="hidden")return;busy=true;try{const {data,error}=await supabase.rpc("table_heartbeat");if(alive&&!error&&data)captained.current=data as {card:string[];board:string[]};}finally{busy=false;}};
    void heartbeat();const t=setInterval(()=>void heartbeat(),15000);
    return ()=>{alive=false;clearInterval(t);};
  },[]);
  const latest = useRef({ cardTables: cardTables.data, boardTables: boardTables.data });
  latest.current = { cardTables: cardTables.data, boardTables: boardTables.data };
  useEffect(() => {
    const ch = supabase.channel(`table-clock-${Math.random()}`).on("postgres_changes", { event: "*", schema: "public", table: "card_tables" }, () => qc.invalidateQueries({ queryKey: ["cardTables"] })).on("postgres_changes", { event: "*", schema: "public", table: "board_tables" }, () => qc.invalidateQueries({ queryKey: ["boardTables"] })).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [qc]);
  useEffect(() => {
    let busy = false;
    const id = setInterval(async () => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      try {
        for (const kind of ["card", "board"] as const) {
          const tables = kind === "card" ? latest.current.cardTables : latest.current.boardTables;
          for (const t of tables ?? []) {
            if (!captained.current[kind].includes(t.id)) continue;
            const seats = t.seats as (string | null)[];
            const age = Date.now() - Date.parse(t.updated_at);
            const start = turnStart(t.updated_at, "state" in t ? t.state : undefined);
            const expired = t.status === "playing" && turnExpired(t.game as TimedGame, start);
            const npc = t.status === "waiting" ? seats.includes(null) && seats.some(s => s && !isNpc(s)) && age >= NPC_JOIN_MS : isNpc(seats[t.turn]) && age >= NPC_THINK_MS;
            if (!expired && !npc) continue;
            const data = { action: expired ? "timeout" as const : "npc_tick" as const, tableId: t.id };
            const r = kind === "card" ? await cards({ data }) : await boards({ data });
            if (r.ok) { void qc.invalidateQueries({ queryKey: [kind === "card" ? "cardTables" : "boardTables"] }); void qc.invalidateQueries({ queryKey: ["profiles"] }); }
          }
        }
      } catch { /* Retry on the next tick after a connection failure. */ }
      finally { busy = false; }
    }, 1000);
    return () => clearInterval(id);
  }, [cards, boards, qc]);
}