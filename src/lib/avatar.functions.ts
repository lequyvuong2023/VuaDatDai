import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { avatarById } from "./avatar/catalog";
export const buyAvatarItem = createServerFn({method:"POST"}).middleware([requireSupabaseAuth])
  .inputValidator(d=>z.object({id:z.string()}).parse(d)).handler(async ({data,context})=>{
    const item=avatarById.get(data.id);if(!item) return {error:"Không có trang phục này"};
    const {data:active}=await context.supabase.from("profiles").select("banned,approved").eq("id",context.userId).single();
    if(!active || active.banned || !active.approved)return {error:"Tài khoản chưa được vào game"};
    const {supabaseAdmin:db}=await import("@/integrations/supabase/client.server");
    // Publish only the fixed, packaged catalog entry; never accept price/kind from the browser.
    const {error}=await db.from("shop_items").upsert({id:item.id,kind:item.kind,name:item.name,icon:"👗",price:item.price,speed:1,sort:10000+Number(item.id.replace("avatar_","")),color:item.color,style:"street"},{onConflict:"id",ignoreDuplicates:true});
    if(error)return {error:"Chưa mở được món đồ này"};
    const receipt=await context.supabase.rpc("shop_buy",{_item:item.id});
    return receipt.error?{error:receipt.error.message}:{paid:receipt.data};
  });