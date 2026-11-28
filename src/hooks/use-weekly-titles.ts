import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { WeeklyBoard } from "@/lib/weekly-titles";

export function useWeeklyTitles() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["weeklyTitles"], refetchInterval: 30000, queryFn: async () => {
    const { data, error } = await supabase.rpc("weekly_title_board");
    if (error) throw error;
    return data as unknown as WeeklyBoard;
  } });
  useEffect(() => {
    if (!query.data?.ends_at) return;
    const timer = setTimeout(() => {
      void qc.invalidateQueries({ queryKey: ["weeklyTitles"] });
      void qc.invalidateQueries({ queryKey: ["achievements"] });
      void qc.invalidateQueries({ queryKey: ["profiles"] });
    }, Math.max(0, Date.parse(query.data.ends_at) - Date.now() + 100));
    return () => clearTimeout(timer);
  }, [query.data?.ends_at, qc]);
  return query;
}