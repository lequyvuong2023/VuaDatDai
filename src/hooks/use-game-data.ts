import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Plot } from "@/lib/game";

export function useGameData(uid: string) {
  const qc = useQueryClient();
  const plots = useQuery({ queryKey: ["plots"], queryFn: async () => {
    const { data, error } = await supabase.from("plots").select("*").order("id");
    if (error) throw error; return data as Plot[];
  }});
  const profiles = useQuery({ queryKey: ["profiles"], queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id,username,coins,savings,job,quest_id,quest_ends_at,quests_done");
    if (error) throw error; return data;
  }});
  const rentals = useQuery({ queryKey: ["rentals"], queryFn: async () => {
    const { data, error } = await supabase.from("rentals").select("*");
    if (error) throw error; return data;
  }});
  const quests = useQuery({ queryKey: ["quests"], staleTime: Infinity, queryFn: async () => {
    const { data, error } = await supabase.from("quests").select("*").order("sort");
    if (error) throw error; return data;
  }});
  const holdings = useQuery({ queryKey: ["holdings", uid], queryFn: async () => {
    const { data, error } = await supabase.from("stock_holdings").select("*").eq("user_id", uid);
    if (error) throw error; return data;
  }});
  const loans = useQuery({ queryKey: ["loans", uid], queryFn: async () => {
    const { data, error } = await supabase.from("loans").select("*").eq("user_id", uid).order("created_at");
    if (error) throw error; return data;
  }});

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const bump = (k: string) => { clearTimeout(t); t = setTimeout(() => qc.invalidateQueries({ queryKey: [k] }), 300); };
    const ch = supabase.channel(`city-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "plots" }, () => bump("plots"))
      .on("postgres_changes", { event: "*", schema: "public", table: "rentals" }, () => bump("rentals"))
      .subscribe();
    // collect rent/interest on the server, then refresh balances
    const iv = setInterval(async () => {
      await supabase.rpc("game_collect");
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["loans", uid] });
    }, 4000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); };
  }, [qc, uid]);

  return { plots, profiles, rentals, quests, holdings, loans };
}
