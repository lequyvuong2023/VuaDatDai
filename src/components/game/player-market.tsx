import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Store, PackagePlus, Handshake, History, X, Search, ArrowLeft, RefreshCw, LockKeyhole } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { canListItem, marketPrice, marketStatus, type MarketListing, type MarketPage, type MarketScope } from '@/lib/sky-market';
import { statLines, WORN_SLOTS, rarityName, type SkyInventory, type SkyItem } from '@/lib/sky-equipment';
import { SkyItemArt } from './sky-item-art';
const num = (n: number) => n.toLocaleString('vi-VN');
const tabs = [{id:'market',name:'Chợ',Icon:Store},{id:'mine',name:'Quầy của tôi',Icon:PackagePlus},{id:'direct',name:'Đề nghị riêng',Icon:Handshake},{id:'history',name:'Lịch sử',Icon:History}] as const;
export function PlayerMarket({me,onClose}:{me:string;onClose:()=>void}) {
 const qc=useQueryClient(),root=useRef<HTMLElement>(null);
 useEffect(()=>{const node=root.current;if(!node)return;const previous=document.activeElement as HTMLElement|null;node.querySelector<HTMLButtonElement>('button')?.focus();const trap=(e:KeyboardEvent)=>{if(e.key!=='Tab')return;const controls=Array.from(node.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)')).filter(el=>el.getClientRects().length>0),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}};node.addEventListener('keydown',trap);return()=>{node.removeEventListener('keydown',trap);previous?.focus();};},[]);
 const [scope,setScope]=useState<MarketScope>('market'),[search,setSearch]=useState(''),[rarity,setRarity]=useState(''),[slot,setSlot]=useState(''),[level,setLevel]=useState(0);
 const [selected,setSelected]=useState<MarketListing|null>(null),[selling,setSelling]=useState(false),[item,setItem]=useState<SkyItem|null>(null);
 const [price,setPrice]=useState(''),[recipient,setRecipient]=useState(''),[privateSale,setPrivate]=useState(false),[confirm,setConfirm]=useState(false);
 const [notice,setNotice]=useState('');const request=useRef<{fingerprint:string;id:string}|null>(null);
 const market=useInfiniteQuery({queryKey:['skyMarket',me,scope,search,rarity,slot,level],initialPageParam:null as {time:string;id:string}|null,queryFn:async({pageParam})=>{
  const {data,error}=await supabase.rpc('sky_gear_market_read',{_scope:scope,_search:search,_rarity:rarity,_slot:slot,_level:level,...(pageParam?{_before:pageParam.time,_before_id:pageParam.id}:{})});if(error)throw error;return data as unknown as MarketPage;
 },getNextPageParam:p=>{const last=p.listings.at(-1);return p.has_more&&last?{time:last.created_at,id:last.id}:undefined;},staleTime:10000});
 const inventory=useInfiniteQuery({queryKey:['skyInventory',me],enabled:selling,initialPageParam:null as string|null,queryFn:async({pageParam})=>{
  const {data,error}=await supabase.rpc('sky_inventory',pageParam?{_cursor:pageParam}:{});if(error)throw error;return data as unknown as SkyInventory;
 },getNextPageParam:p=>p.has_more?p.items.at(-1)?.id:undefined});
 const worn=useQuery({queryKey:['skyMarketWorn',me],enabled:selling,queryFn:async()=>{const {data,error}=await supabase.from('sky_players').select('equipped_weapon_id,equipped_outfit_id').eq('user_id',me).maybeSingle();if(error)throw error;return data;}});
 const recipientInfo=useQuery({queryKey:['skyMarketRecipient',recipient],enabled:selling&&privateSale&&!!recipient,queryFn:async()=>{const {data,error}=await supabase.from('profiles').select('id,username,player_code').eq('player_code',Number(recipient)).maybeSingle();if(error)throw error;return data;}});
 const first=market.data?.pages[0],entries=market.data?.pages.flatMap(p=>p.listings)??[],items=inventory.data?.pages.flatMap(p=>p.items)??[],catalog=inventory.data?.pages[0]?.catalog??[];
 const mutate=useMutation({mutationFn:async(input:{action:'create'|'buy'|'cancel'|'decline';listing?:MarketListing})=>{
  if(input.action==='create'){
   const amount=marketPrice(price);if(!item||amount===null)throw new Error('Chọn đồ và nhập giá hợp lệ.');
   const fingerprint=JSON.stringify([item.id,amount,privateSale?recipient:null]);
   if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,id:crypto.randomUUID()};
   const {data,error}=await supabase.rpc('sky_market_create',{_item:item.id,_price:amount,_recipient_code:privateSale?Number(recipient):null!,_request:request.current.id});if(error)throw error;return data as unknown as MarketListing;
  }
  const l=input.listing;if(!l)throw new Error('Chọn giao dịch.');
  const {data,error}=await supabase.rpc('sky_market_respond',{_listing:l.id,_action:input.action,_expected_price:l.price});if(error)throw error;return data as unknown as MarketListing;
 },onSuccess:(l,v)=>{
  request.current=null;setConfirm(false);setSelected(null);setSelling(false);setItem(null);
  setNotice(v.action==='create'?'Đã giữ món đồ và đăng đề nghị bán.':l.status==='sold'?'Giao dịch thành công. Tiền và vật phẩm đã chuyển.':'Đề nghị đã kết thúc. Món đồ không còn bị giữ.');
  for(const key of ['skyMarket','skyInventory','skyPlayer','skyWear','skyMarketWorn'])void qc.invalidateQueries({queryKey:[key,me]});
 },onError:()=>{void qc.invalidateQueries({queryKey:['skyMarket',me]});}});
 const pending=mutate.isPending,amount=marketPrice(price);
 const reset=()=>{setSelected(null);setSelling(false);setConfirm(false);mutate.reset();};
 const close=()=>{if(!pending)onClose();};
 return <div className="player-market-shade" onClick={close}>
 <section ref={root} className="player-market" role="dialog" aria-modal="true" aria-label="Chợ người chơi" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}>
  <header><Store size={26}/><div><small>THIÊN MẠCH · TRAO ĐỔI CHIẾN LỢI PHẨM</small><h2>Chợ người chơi</h2></div><strong>◈ {num(first?.penya??0)}<small>Penya</small></strong><button aria-label="Đóng chợ" disabled={pending} onClick={close}><X size={22}/></button></header>
  <div className="player-market-toolbar">
   <label><Search size={17}/><input aria-label="Tìm vật phẩm" disabled={pending} placeholder="Tìm tên vật phẩm" value={search} maxLength={80} onChange={e=>{setSearch(e.target.value);reset();}}/></label>
   <select aria-label="Độ hiếm" disabled={pending} value={rarity} onChange={e=>{setRarity(e.target.value);reset();}}><option value="">Mọi độ hiếm</option>{['common','rare','epic','mythic'].map(r=><option key={r} value={r}>{rarityName(r)}</option>)}</select>
   <select aria-label="Loại trang bị" value={slot} disabled={pending} onChange={e=>{setSlot(e.target.value);reset();}}><option value="">Mọi loại</option>{[{slot:"weapon",label:"Vũ khí"},...WORN_SLOTS.filter(s=>s.slot!=="ring2").map(s=>({slot:s.slot==="ring1"?"ring":s.slot,label:s.label})),{slot:"outfit",label:"Ngoại hình"},{slot:"material",label:"Nguyên liệu"}].map(s=><option key={s.slot} value={s.slot}>{s.label}</option>)}</select>
   <select aria-label="Cấp trang bị" value={level} disabled={pending} onChange={e=>{setLevel(Number(e.target.value));reset();}}><option value={0}>Mọi cấp</option>{[1,10,20,30,40,50].map(n=><option key={n} value={n}>Lv{n}</option>)}</select>
   <button aria-label="Làm mới chợ" disabled={market.isFetching} onClick={()=>void market.refetch()}><RefreshCw size={18}/></button>
   <button className="market-primary" disabled={pending||!first?.has_player} onClick={()=>{reset();setSelling(true);setItem(null);setNotice('');}}><PackagePlus size={18}/>Đăng bán</button>
  </div>
  {notice&&<p className="market-notice" role="status">{notice}</p>}
  {mutate.error&&<p className="market-error" role="alert">{mutate.error.message}</p>}
  <div className="player-market-frame">
  <main className="player-market-main" data-selling={selling}>
   <div className={`market-feed ${selling||selected?'market-feed-covered':''}`}>
    {!first?.has_player&&!market.isPending&&<p className="market-help">Mở Phiêu lưu để kích hoạt ví Penya trước khi mua bán.</p>}
    {market.isPending?<p className="market-empty">Đang mở chợ…</p>:market.isError?<div className="market-empty" role="alert"><p>Không tải được chợ.</p><button onClick={()=>void market.refetch()}>Thử lại</button></div>:entries.length===0?<div className="market-empty"><Store size={42}/><h3>{scope==='direct'?'Chưa có đề nghị riêng':'Chưa có món phù hợp'}</h3><p>{scope==='mine'?'Đồ đang mặc cần tháo trước khi bán.':'Chợ chỉ hiển thị đồ thật do người chơi đăng, không có hàng giả để lấp đầy.'}</p></div>:<div className="market-list">{entries.map(l=><button className="market-card" data-rarity={l.item_snapshot.rarity} aria-label={`Xem ${l.item_snapshot.name} #${l.id.slice(0,8)}`} aria-pressed={selected?.id===l.id} key={l.id} onClick={()=>{setSelling(false);setSelected(l);setConfirm(false);mutate.reset();}}>
     <SkyItemArt itemKey={l.item_snapshot.item_key}/><span><small>{rarityName(l.item_snapshot.rarity)} · +{l.item_snapshot.upgrade_plus}</small><b>{l.item_snapshot.name}</b><small>{l.seller_name} · #{l.seller_code}{l.recipient_id?' · Riêng tư':''}</small><em>{l.status==='open'?`${num(l.price)} Penya`:marketStatus(l.status)}</em></span>
    </button>)}</div>}
    {market.hasNextPage&&<button className="market-more" disabled={market.isFetchingNextPage} onClick={()=>void market.fetchNextPage()}>Xem thêm vật phẩm</button>}
   </div>
   <aside className={`market-detail ${selling||selected?'market-detail-active':''}`}>
    {selling?<>
     <div className="market-detail-heading"><button aria-label="Quay lại chợ" disabled={pending} onClick={reset}><ArrowLeft size={20}/></button><h3>{privateSale?'Gửi đề nghị riêng':'Đăng bán chiến lợi phẩm'}</h3></div>
     <div className="market-detail-scroll">
      <p>Mỗi lượt đăng một món. Món sẽ được giữ đến khi bán hoặc hủy; không mất cấp rèn.</p>
      {inventory.isPending?<p>Đang tải túi đồ…</p>:inventory.isError?<button onClick={()=>void inventory.refetch()}>Tải lại túi đồ</button>:<div className="market-inventory">{items.map(i=><button key={i.id} aria-label={`Bán ${i.name} #${i.id.slice(0,8)}`} aria-pressed={item?.id===i.id} disabled={pending||worn.isPending||worn.isError||Object.values(inventory.data?.pages[0]?.gear??{}).some(g=>g?.id===i.id)||!canListItem(i,worn.data?.equipped_weapon_id,worn.data?.equipped_outfit_id)||!catalog.some(c=>c.item_key===i.item_key)} onClick={()=>setItem(i)}><SkyItemArt itemKey={i.item_key}/><span>{i.name} +{i.upgrade_plus}</span>{(i.locked||i.listing_id||worn.data?.equipped_weapon_id===i.id||worn.data?.equipped_outfit_id===i.id)&&<LockKeyhole size={12}/>}</button>)}</div>}
      {!inventory.isPending&&items.length===0&&<p>Túi chưa có chiến lợi phẩm để bán.</p>}
      {inventory.hasNextPage&&<button disabled={inventory.isFetchingNextPage} onClick={()=>void inventory.fetchNextPage()}>Xem thêm túi đồ</button>}
      {item&&<p className="market-chosen"><b>{item.name} +{item.upgrade_plus}</b> · #{item.id.slice(0,8)}</p>}
      <label className="market-field">Giá bán (Penya)<input aria-label="Giá bán Penya" inputMode="numeric" value={price} maxLength={10} disabled={pending} placeholder="Từ 1 đến 1.000.000.000" onChange={e=>setPrice(e.target.value.replace(/\D/g,''))}/></label>
      <label className="market-check"><input type="checkbox" checked={privateSale} disabled={pending} onChange={e=>setPrivate(e.target.checked)}/>Chỉ bán cho một người</label>
      {privateSale&&<label className="market-field">ID người nhận<input aria-label="ID người nhận" inputMode="numeric" value={recipient} maxLength={10} disabled={pending} onChange={e=>setRecipient(e.target.value.replace(/\D/g,''))}/></label>}
      {privateSale&&recipient&&<p>{recipientInfo.isFetching?"Đang tìm người nhận…":recipientInfo.data?`Người nhận: ${recipientInfo.data.username} · #${recipientInfo.data.player_code}`:"Không tìm thấy người nhận."}</p>}
      <small>Không thêm phí chợ. Chỉ tiền ảo, không nạp hoặc rút tiền thật. Đồ đang mặc phải tháo trước.</small>
     </div>
     <footer className="market-sale-footer"><div className="market-submit-summary"><b>{item?`${item.name} +${item.upgrade_plus}`:"Chưa chọn vật phẩm"} · {amount!==null?`${num(amount)} Penya`:"Chưa nhập giá"}</b>{privateSale&&<small>{recipientInfo.data?`Gửi tới ${recipientInfo.data.username} · #${recipientInfo.data.player_code}`:"Chọn người nhận hợp lệ"}</small>}</div><button className="market-primary" disabled={pending||!item||amount===null||(privateSale&&(!recipient||Number(recipient)<1||!recipientInfo.data||recipientInfo.data.id===me))} onClick={()=>mutate.mutate({action:'create'})}>{pending?'Đang đăng…':privateSale?'Gửi đề nghị bán':'Đăng lên chợ'}</button></footer>
    </>:selected?<>
     <div className="market-detail-heading"><button aria-label="Quay lại chợ" disabled={pending} onClick={reset}><ArrowLeft size={20}/></button><h3>Chi tiết giao dịch</h3></div>
     <div className="market-detail-scroll">
      <div className="market-feature-art"><SkyItemArt itemKey={selected.item_snapshot.item_key}/></div>
      <small>{rarityName(selected.item_snapshot.rarity)} · Mã món #{selected.item_id.slice(0,8)}</small>
      <h3>{selected.item_snapshot.name} +{selected.item_snapshot.upgrade_plus}</h3>
      <small>Cấp {selected.item_snapshot.req_level ?? 1}{selected.item_snapshot.set_name ? ` · ${selected.item_snapshot.set_name}` : ""}</small>
      <div className="sky-rolled-lines">{statLines(selected.item_snapshot.stats).map(l=><b key={l}>{l}</b>)}</div>
      <small>Dòng phụ giữ nguyên khi mua; không quay lại chỉ số.</small>
      <p>Người bán: <b>{selected.seller_name} · #{selected.seller_code}</b></p>
      {selected.recipient_id&&<p>Người nhận: <b>{selected.recipient_name} · #{selected.recipient_code}</b></p>}
      <p className="market-price">◈ {num(selected.price)} <small>Penya</small></p>
      <p>{marketStatus(selected.status)} · {new Date(selected.created_at).toLocaleString('vi-VN')}</p>
      <small>Nhận đúng món và cấp rèn hiển thị. Mua xong vào Túi đồ để mặc; không tự thay đồ đang cầm.</small>
      {confirm&&<p role="status" className="market-confirm">Xác nhận trả {num(selected.price)} Penya cho {selected.seller_name} để nhận {selected.item_snapshot.name} +{selected.item_snapshot.upgrade_plus}?</p>}
     </div>
     <footer className="market-buy-footer"><div className="market-submit-summary"><b>{selected.item_snapshot.name} +{selected.item_snapshot.upgrade_plus} · {num(selected.price)} Penya</b></div><div className="market-buy-actions">{selected.status==='open'&&(selected.seller_id===me?<button disabled={pending} onClick={()=>mutate.mutate({action:'cancel',listing:selected})}>Hủy bán · Lấy lại đồ</button>:<>
      {confirm&&<button disabled={pending} onClick={()=>setConfirm(false)}>Quay lại</button>}
      <button className="market-primary" disabled={pending||!first?.has_player||(first.penya<selected.price)} onClick={()=>confirm?mutate.mutate({action:'buy',listing:selected}):setConfirm(true)}>{pending?'Đang chuyển…':first&&first.penya<selected.price?'Không đủ Penya':confirm?'Xác nhận mua':'Mua vật phẩm'}</button>
      {selected.recipient_id===me&&!confirm&&<button disabled={pending} onClick={()=>mutate.mutate({action:'decline',listing:selected})}>Từ chối</button>}
     </>)}</div></footer>
    </>:<div className="market-empty"><Handshake size={40}/><h3>Chạm món để xem kỹ</h3><p>So giá, kiểm tra cấp rèn và người bán trước khi xác nhận.</p></div>}
   </aside>
  </main>
  <nav aria-label="Các mục chợ">{tabs.map(t=><button key={t.id} disabled={pending} aria-pressed={scope===t.id&&!selling} onClick={()=>{setScope(t.id);reset();setNotice('');}}><t.Icon size={20}/><span>{t.name}</span></button>)}</nav>
  </div>
 </section></div>;
}
