import { generateResponse, GatewayError } from '@lovable.dev/ai-gateway';
import { z } from 'zod';
const Output = z.object({ shipper:z.number(),seller:z.number(),builder:z.number(),farmer:z.number(),chef:z.number(),shop_index:z.number(),wage_multiplier:z.number(),fish_multiplier:z.number(),rent_multiplier:z.number(),relief_multiplier:z.number(),fish_goal:z.number(),work_goal:z.number(),fish_contract:z.string(),work_contract:z.string(),note:z.string() });
const INDUSTRIES = ['shipper','seller','builder','farmer','chef'] as const;
const clamp = (v: number, min: number, max: number) => Math.max(min,Math.min(max,v));
export async function runEconomyBalancer() {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const now = new Date().toISOString();
  const { data: policy, error } = await db.from('economy_policy').select('*').eq('id',1).single();
  if (error || !policy) throw new Error('Không tải được chính sách kinh tế');
  if (policy.paused || Date.parse(policy.next_run_at)>Date.now() || (policy.lease_until && Date.parse(policy.lease_until)>Date.now())) return {updated:false};
  const { data: locked } = await db.from('economy_policy').update({lease_until:new Date(Date.now()+180000).toISOString(),next_run_at:new Date(Date.now()+3600000).toISOString()}).eq('id',1).eq('next_run_at',policy.next_run_at).eq('paused',false).select('id');
  if (!locked?.length) return {updated:false};
  try {
    const [statsResult,marketResult] = await Promise.all([db.rpc('economy_stats'),db.from('market_state').select('shop_index,demand').eq('id',1).single()]);
    if (statsResult.error || marketResult.error) throw new Error('Không đọc được chỉ số kinh tế');
    const stats = statsResult.data, market = marketResult.data;
    const response = await generateResponse({
      model:'openai/gpt-6.1-terra',
      instructions:'Bạn điều tiết nền kinh tế game Việt Nam. Chỉ xuất JSON theo schema. Bảo vệ người mới, không thu trên vốn. Dựa trên dòng tiền, thu nhập và quỹ, chọn cầu mỗi ngành 0.5–1.5, shop_index 0.8–1.4 thay đổi tối đa 3%, trợ lương 1–1.6, giá cá 1–3, thuê 1–1.3, giảm thuế 0.5–1 (thấp là giảm nhiều). Không tăng thu nhập vô hạn. Người thấp vốn được trợ cấp qua hợp đồng lao động. Tạo hai tên hợp đồng tiếng Việt: cung cấp cá 1–5 con, làm 1–3 ca. Không hứa lợi nhuận chắc chắn, không khuyến khích cờ bạc. Ghi bản tin ngắn dưới 180 ký tự.',
      input:[{role:'user',content:JSON.stringify({stats,policy,market})}],
      text:{format:{type:'json_schema',name:'economic_policy',strict:true,schema:{type:'object',additionalProperties:false,required:['shipper','seller','builder','farmer','chef','shop_index','wage_multiplier','fish_multiplier','rent_multiplier','relief_multiplier','fish_goal','work_goal','fish_contract','work_contract','note'],properties:Object.fromEntries([...INDUSTRIES,'shop_index','wage_multiplier','fish_multiplier','rent_multiplier','relief_multiplier','fish_goal','work_goal'].map(k=>[k,{type:'number'}]).concat([['fish_contract',{type:'string'}],['work_contract',{type:'string'}],['note',{type:'string'}]]))}}},
    });
    let text='';
    for(const item of response.output ?? []) if(item.type==='message') for(const c of item.content) if(c.type==='output_text')text+=c.text;
    if(!text)throw new Error('AI không trả chính sách hợp lệ');
    const out=Output.parse(JSON.parse(text));
    const shop=Number(market?.shop_index ?? 1);
    const {error:marketError}=await db.from('market_state').update({demand:Object.fromEntries(INDUSTRIES.map(k=>[k,clamp(out[k],0.5,1.5)])),shop_index:clamp(out.shop_index,Math.max(0.8,shop*0.97),Math.min(1.4,shop*1.03)),npc_note:out.note.slice(0,180),npc_at:now}).eq('id',1);
    if(marketError)throw new Error('Không lưu được cung cầu');
    const {error:saveError}=await db.from('economy_policy').update({wage_multiplier:clamp(out.wage_multiplier,1,1.6),fish_multiplier:clamp(out.fish_multiplier,1,3),rent_multiplier:clamp(out.rent_multiplier,1,1.3),relief_multiplier:clamp(out.relief_multiplier,0.5,1),fish_goal:Math.round(clamp(out.fish_goal,1,5)),work_goal:Math.round(clamp(out.work_goal,1,3)),fish_contract:out.fish_contract.slice(0,80),work_contract:out.work_contract.slice(0,80),note:out.note.slice(0,180),updated_at:now,lease_until:null,rate_failures:0}).eq('id',1);
    if(saveError)throw new Error('Không lưu được chính sách');
    const {error:settleError}=await db.rpc('company_settle_all');
    if(settleError)throw new Error('Không hoàn tất báo cáo doanh nghiệp');
    return {updated:true};
  } catch(e) {
    const failures=policy.rate_failures+1;
    const denied=e instanceof GatewayError && (e.httpStatus===402 || e.httpStatus===403);
    const rateLimited=e instanceof GatewayError && e.httpStatus===429;
    const paused=denied || (rateLimited && failures>=3) || !(e instanceof GatewayError);
    await db.from('economy_policy').update({lease_until:null,paused,rate_failures:rateLimited?failures:policy.rate_failures,pause_reason:denied?'AI chưa đủ quyền hoặc tín dụng; cần quản trị viên khôi phục.':paused?'AI chưa tạo được chính sách hợp lệ. Chính sách an toàn vẫn giữ nguyên.':null}).eq('id',1);
    console.error('Economy policy update failed',e instanceof GatewayError?e.toJSON():e);
    return {updated:false,paused};
  }
}