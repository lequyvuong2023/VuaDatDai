import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DAY_MS = 24 * 60 * 1000;
const INDUSTRIES = ["shipper", "seller", "builder", "farmer", "chef"] as const;

// Once per game day the "virtual state" AI sets NPC demand per industry and shop prices, then companies settle profit/loss.
export const npcEconomy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: m } = await db.from("market_state").select("npc_at,demand,shop_index").eq("id", 1).single();
    if (!m || Date.now() - new Date(m.npc_at).getTime() < DAY_MS) return { updated: false };
    const { data: claimed } = await db.from("market_state").update({ npc_at: new Date().toISOString() }).eq("id", 1).eq("npc_at", m.npc_at).select("id");
    if (!claimed?.length) return { updated: false };

    const [{ data: companies }, { data: profiles }, { data: tr }] = await Promise.all([
      db.from("companies").select("industry,cash,productivity,last_profit,tasks_done"),
      db.from("profiles").select("job,coins"),
      db.from("treasury").select("balance").eq("id", 1).single(),
    ]);
    const stats = {
      previous_demand: m.demand, shop_index: Number(m.shop_index), treasury: tr?.balance ?? 0,
      companies_by_industry: INDUSTRIES.map((i) => {
        const cs = (companies ?? []).filter((c) => c.industry === i);
        return { industry: i, companies: cs.length, total_cash: cs.reduce((a, c) => a + Number(c.cash), 0), avg_productivity: cs.length ? cs.reduce((a, c) => a + Number(c.productivity), 0) / cs.length : 0 };
      }),
      workers_by_job: INDUSTRIES.map((i) => ({ job: i, players: (profiles ?? []).filter((p) => p.job === i).length })),
      money_supply: (profiles ?? []).reduce((a, p) => a + Number(p.coins), 0),
    };

    let demand: Record<string, number> = m.demand as Record<string, number>;
    let shop = Number(m.shop_index);
    let note = "";
    try {
      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const res = await generateResponse({
        model: "openai/gpt-6.1-terra",
        instructions:
          "Bạn mô phỏng hàng nghìn người dân NPC trong một game kinh tế Việt Nam, mua bán như người bình thường. " +
          "Với mỗi ngành (shipper=giao hàng, seller=bán lẻ, builder=xây dựng, farmer=nông sản, chef=ăn uống) hãy đặt mức cầu 0.5–1.5 " +
          "(1 là bình thường): ngành quá nhiều công ty/vốn thì cầu giảm, ngành thiếu thì cầu tăng, có chút ngẫu nhiên theo mùa vụ, tin tức. " +
          "Đồng thời là nhà nước ảo quản lý giá cửa hàng (shop_index 0.8–1.4): tiền trong dân nhiều thì tăng nhẹ để chống lạm phát, thay đổi không quá 3%. " +
          "Ghi chú ngắn tiếng Việt như bản tin kinh tế.",
        input: [{ role: "user", content: JSON.stringify(stats) }],
        text: { format: { type: "json_schema", name: "npc", strict: true, schema: {
          type: "object", additionalProperties: false, required: ["shipper", "seller", "builder", "farmer", "chef", "shop_index", "note"],
          properties: { shipper: { type: "number" }, seller: { type: "number" }, builder: { type: "number" }, farmer: { type: "number" }, chef: { type: "number" }, shop_index: { type: "number" }, note: { type: "string" } },
        } } },
      });
      let text = "";
      for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content) if (c.type === "output_text") text += c.text;
      const out = JSON.parse(text) as Record<string, number> & { note: string };
      demand = Object.fromEntries(INDUSTRIES.map((i) => [i, Math.min(1.5, Math.max(0.5, Number(out[i]) || 1))]));
      shop = Math.min(1.4, Math.max(0.8, Math.min(shop * 1.03, Math.max(shop * 0.97, Number(out["shop_index"]) || shop))));
      note = String(out.note).slice(0, 240);
    } catch (e) {
      console.error("NPC economy AI failed", e);
      demand = Object.fromEntries(INDUSTRIES.map((i) => [i, Math.round((0.8 + Math.random() * 0.4) * 100) / 100]));
      note = "Thị trường NPC dao động bình thường.";
    }
    await db.from("market_state").update({ demand, shop_index: Math.round(shop * 1000) / 1000, npc_note: note }).eq("id", 1);
    await db.rpc("company_settle_all");
    return { updated: true };
  });
