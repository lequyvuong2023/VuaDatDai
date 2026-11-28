import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Clients only settle deterministic work; the authenticated hourly callback owns AI inference.
export const npcEconomy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed } = await context.supabase.rpc("g_is_player");
    if (!allowed) throw new Error("Tài khoản không được vào game");
    await context.supabase.rpc("economy_refresh");
    const { error } = await context.supabase.rpc("company_settle_all");
    if (error) throw new Error(error.message);
    return { updated: true };
  });
