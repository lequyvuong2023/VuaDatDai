import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const INTERVAL_MS = 10 * 60 * 1000;

// Lets the AI nudge the land market every 10 minutes, keeping prices stable (no runaway inflation).
export const adjustMarket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { force?: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: m } = await context.supabase.from("market_state").select("*").eq("id", 1).single();
    if (!m) return { updated: false };
    let force = false;
    if (data.force) {
      const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
      force = !!isAdmin;
    }
    if (!force && Date.now() - new Date(m.updated_at).getTime() < INTERVAL_MS) return { updated: false };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // claim the slot first so concurrent players don't trigger duplicate AI calls
    const { data: claimed } = await supabaseAdmin.from("market_state")
      .update({ updated_at: new Date().toISOString() }).eq("id", 1).eq("updated_at", m.updated_at).select("id");
    if (!claimed?.length) return { updated: false };

    const [{ data: profiles }, { data: plots }] = await Promise.all([
      supabaseAdmin.from("profiles").select("coins,savings"),
      supabaseAdmin.from("plots").select("owner_id,building"),
    ]);
    const money = (profiles ?? []).reduce((a, p) => a + Number(p.coins) + Number(p.savings), 0);
    const stats = {
      current_index: Number(m.base_index),
      players: profiles?.length ?? 0,
      money_supply_vnd: money,
      owned_plots: (plots ?? []).filter((p) => p.owner_id).length,
      buildings: (plots ?? []).filter((p) => p.building).length,
      total_plots: plots?.length ?? 0,
    };

    try {
      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const res = await generateResponse({
        model: "openai/gpt-6.1-terra",
        instructions:
          "Bạn là ngân hàng trung ương quản lý thị trường đất của một game kinh tế Việt Nam. " +
          "Đặt chỉ số giá đất mới dựa trên cung cầu (tỷ lệ đất đã có chủ, số công trình, lượng tiền). " +
          "Mục tiêu: giá phản ánh thị trường nhưng không lạm phát — tăng tối đa khoảng 0,5% mỗi lần khi cầu cao, có thể giảm khi cầu thấp. " +
          "Thay đổi không quá ±3% so với chỉ số hiện tại, giữ trong khoảng 0,5–2,5. Ghi chú ngắn bằng tiếng Việt.",
        input: [{ role: "user", content: JSON.stringify(stats) }],
        text: {
          format: {
            type: "json_schema", name: "market", strict: true,
            schema: {
              type: "object", additionalProperties: false, required: ["new_index", "note"],
              properties: { new_index: { type: "number" }, note: { type: "string" } },
            },
          },
        },
      });
      let text = "";
      for (const item of res.output ?? []) {
        if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
      }
      const out = JSON.parse(text) as { new_index: number; note: string };
      const cur = stats.current_index;
      const next = Math.min(2.5, Math.max(0.5, Math.min(cur * 1.03, Math.max(cur * 0.97, out.new_index))));
      await supabaseAdmin.from("market_state")
        .update({ base_index: Math.round(next * 10000) / 10000, note: out.note.slice(0, 200), updated_at: new Date().toISOString() }).eq("id", 1);
      return { updated: true };
    } catch (e) {
      console.error("AI market adjust failed", e);
      return { updated: false };
    }
  });
