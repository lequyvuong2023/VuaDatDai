import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { LiveBoard } from "@/lib/live-titles";
export function useLiveTitles() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["liveTitles"], staleTime: 15000, refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.rpc("live_title_board");
    if (error) throw error;
    return data as unknown as LiveBoard;
  } });
  useEffect(() => {
    if (!query.data) return;
    const timer = setTimeout(() => {
      void qc.invalidateQueries({ queryKey: ["liveTitles"] });
      void qc.invalidateQueries({ queryKey: ["achievements"] });
      void qc.invalidateQueries({ queryKey: ["profiles"] });
    }, Math.max(0, Date.parse(query.data.next_at) - Date.parse(query.data.server_now) + 200));
    return () => clearTimeout(timer);
  }, [query.data, qc]);
  return query;
}
