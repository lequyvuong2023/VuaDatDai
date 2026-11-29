import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Plot } from "@/lib/game";
import { adjustMarket } from "@/lib/market.functions";
import { npcEconomy } from "@/lib/economy.functions";

export function useGameData(uid: string) {
  const qc = useQueryClient();
  const profiles = useQuery({ queryKey: ["profiles"], queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id,username,coins,savings,job,quest_id,quest_ends_at,quests_done,player_code,banned,edu_level,school_level,school_started,school_day,school_done_today,school_repeats,approved,province,outfit,vehicle,pants,shoes,jewelry,jail_until,title,last_spin,hat,glasses,wings,backpack,pet,social_zone,gems");
    if (error) throw error; return data;
  }});
  const province = profiles.data?.find((p) => p.id === uid)?.province;
  const prov = province ?? 0;
  const plots = useQuery({ queryKey: ["plots", prov], enabled: province !== undefined, queryFn: async () => {
    const { data, error } = await supabase.from("plots").select("*").gte("id", prov * 100).lt("id", prov * 100 + 100).order("id");
    if (error) throw error; return data as Plot[];
  }});
  const ownedPlots = useQuery({ queryKey: ["ownedPlots"], queryFn: async () => {
    const { data, error } = await supabase.from("plots").select("*").not("owner_id", "is", null).order("id");
    if (error) throw error; return data as Plot[];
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
  const market = useQuery({ queryKey: ["market"], queryFn: async () => {
    const { data, error } = await supabase.from("market_state").select("*").eq("id", 1).single();
    if (error) throw error; return data;
  }});
  const isAdmin = useQuery({ queryKey: ["isAdmin", uid], staleTime: Infinity, queryFn: async () => {
    const { data } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
    return !!data;
  }});
  const transfers = useQuery({ queryKey: ["transfers", uid], queryFn: async () => {
    const { data, error } = await supabase.from("transfers").select("*").or(`sender_id.eq.${uid},receiver_id.eq.${uid}`).order("created_at", { ascending: false }).limit(20);
    if (error) throw error; return data;
  }});
  const decor = useQuery({ queryKey: ["decor", prov], queryFn: async () => {
    const { data, error } = await supabase.from("plot_decor").select("*").gte("plot_id", prov * 100).lt("plot_id", prov * 100 + 100);
    if (error) throw error; return data;
  }});
  const events = useQuery({ queryKey: ["events"], queryFn: async () => {
    const { data, error } = await supabase.from("city_events").select("*").order("id", { ascending: false }).limit(10);
    if (error) throw error; return data;
  }});

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    let globalDriver = false;
    const viewerKey = crypto.randomUUID();
    const pending = new Set<string>();
    const bump = (k: string) => { pending.add(k); clearTimeout(t); t = setTimeout(() => { for (const key of pending) void qc.invalidateQueries({ queryKey: [key] }); pending.clear(); }, 300); };
    const ch = supabase.channel("city-maintenance", { config: { presence: { key: viewerKey } } })
      .on("presence", { event: "sync" }, () => { globalDriver = Object.keys(ch.presenceState()).sort()[0] === viewerKey; })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, ({ new: row }) => {
        qc.setQueryData<NonNullable<typeof profiles.data>>(["profiles"], rows => rows?.map(profile => {
          if (profile.id !== row['id']) return profile;
          // Retain the public projection rather than adding unrequested fields.
          const patch = Object.fromEntries(Object.keys(profile).filter(key => key in row).map(key => [key, row[key]]));
          return { ...profile, ...patch };
        }));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "plots" }, () => { bump("plots"); bump("ownedPlots"); })
      .on("postgres_changes", { event: "*", schema: "public", table: "rentals" }, () => bump("rentals"))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "city_events" }, () => bump("events"))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "treasury" }, () => bump("treasury"))
      .subscribe(status => { if (status === "SUBSCRIBED") void ch.track({ online: true }); });
    // collect rent/interest on the server, then refresh balances
    let collecting=false;
    const iv = setInterval(async () => {
      if(collecting || document.visibilityState==="hidden")return;
      collecting=true;
      try {
      await Promise.all([
        supabase.rpc("game_collect"), supabase.rpc("school_sync"),
        ...(globalDriver ? [supabase.rpc("treasury_tick"), supabase.rpc("economy_refresh")] : []),
      ]);
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["loans", uid] });
      } finally {collecting=false;}
    }, 15000);
    const mk = setInterval(async () => {
      if (!globalDriver || document.visibilityState === "hidden") return;
      await Promise.all([adjustMarket({ data: {} }).catch(() => null), npcEconomy().catch(() => null)]);
      qc.invalidateQueries({ queryKey: ["market"] });
      qc.invalidateQueries({ queryKey: ["companies"] });
    }, 60000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); clearInterval(mk); clearTimeout(t); };
  }, [qc, uid]);

  return { plots, ownedPlots, profiles, rentals, quests, holdings, loans, market, isAdmin, transfers, decor, events };
}
