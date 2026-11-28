import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { EconomySummary } from '@/lib/tax';
export function useEconomySummary() {
  return useQuery({ queryKey: ['economySummary'], staleTime: 15000, queryFn: async () => {
    const { data, error } = await supabase.rpc('economy_summary'); if (error) throw error;
    return data as unknown as EconomySummary;
  } });
}