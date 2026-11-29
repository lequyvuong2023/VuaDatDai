import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X, Droplets, Bug, Sprout, Package, ChefHat, Users, Leaf, ShoppingBasket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { canHarvest, farmProgress, farmSprite, type FarmItem } from "@/lib/farm";
import { vnd } from "@/lib/game";
import { FarmArt as AvatarSprite } from "./farm-art";
import ground from "@/assets/avatar/avatar-farm-meadow.png.asset.json";

type Props = { me: string; profiles: { id: string; username: string; coins: number }[]; onClose: () => void };
type Tab = "garden" | "warehouse" | "kitchen" | "friends";
export function Farm({ me, profiles, onClose }: Props) {
  const qc = useQueryClient();
  const [owner, setOwner] = useState(me), [tab, setTab] = useState<Tab>("garden");
  const [slot, setSlot] = useState<number | null>(null), [pending, setPending] = useState(false), [now, setNow] = useState(0);
  const busy = useRef(false);
  const catalog = useQuery({ queryKey: ["farmCatalog"], staleTime: Infinity, queryFn: async () => { const r = await supabase.from("farm_catalog").select("*").order("price"); if (r.error) throw r.error; return r.data as FarmItem[]; } });
  const beds = useQuery({ queryKey: ["farm", owner], staleTime: 15000, queryFn: async () => { const r = await supabase.from("farm_beds").select("*").eq("user_id",owner).order("slot"); if(r.error)throw r.error; return r.data; }, refetchInterval: owner === me ? false : 15000 });
  const inventory = useQuery({ queryKey: ["farmInventory", me], queryFn: async () => { const r = await supabase.from("farm_inventory").select("*").eq("user_id",me).gt("quantity",0).order("item_id"); if(r.error)throw r.error; return r.data; } });
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()),1000); return () => clearInterval(t); }, []);
  const mine = owner === me;
  const ownerName = profiles.find(p => p.id===owner)?.username ?? "Bạn";
  const items = catalog.data ?? [];
  const selected = beds.data?.find(b => b.slot===slot);
  const selectedItem = items.find(i => i.id===selected?.item_id);
  async function act(action: string, targetSlot?: number, item?: string) {
    if(busy.current)return; busy.current=true;setPending(true);
    try {
      const r = await supabase.rpc("farm_action", { _action: action, _owner:owner, ...(targetSlot===undefined?{}:{_slot:targetSlot}), ...(item===undefined?{}:{_item:item}) });
      if(r.error){toast.error(r.error.message);return;}
      const receipt=r.data as {message?:string;received?:number};toast.success(receipt.message ?? "Đã lưu",receipt.received ? {description:`Nhận ${vnd(receipt.received)}`} : {});
      await Promise.all([qc.invalidateQueries({queryKey:["farm",owner]}),qc.invalidateQueries({queryKey:["farmInventory",me]}),qc.invalidateQueries({queryKey:["profiles"]})]);
      if(action==="plant" || action==="harvest")setSlot(null);
    } finally {busy.current=false;setPending(false);}
  }
  const switches: {key:Tab;label:string;icon:typeof Leaf}[] = [{key:"garden",label:"Vườn",icon:Leaf},{key:"warehouse",label:"Kho",icon:Package},{key:"kitchen",label:"Bếp",icon:ChefHat},{key:"friends",label:"Thăm bạn",icon:Users}];
  return <section role="dialog" aria-label="Nông trại" className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-terrain-plain">
    <header className="flex shrink-0 items-center justify-between gap-2 border-b bg-card/95 px-3 py-2">
      <div className="min-w-0"><h1 className="truncate text-lg font-extrabold">🌾 Nông trại · {ownerName}</h1><p className="text-xs text-muted-foreground">{vnd(profiles.find(p=>p.id===me)?.coins ?? 0)} · {inventory.data?.reduce((s,r)=>s+r.quantity,0) ?? 0} nông sản trong kho</p></div>
      <Button size="icon" className="shrink-0 rounded-full bg-teal text-teal-foreground" aria-label="Thoát nông trại" onClick={onClose}><X /></Button>
    </header>
    <nav className="flex shrink-0 justify-center gap-1 border-b bg-card/90 p-1.5">{switches.map(t=><Button key={t.key} variant={tab===t.key?"default":"ghost"} className="min-w-0 gap-1 px-2 text-xs" onClick={()=>{setTab(t.key);setSlot(null);}}><t.icon className="size-4"/>{t.label}</Button>)}</nav>
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {tab==="garden" && <div className="flex h-full flex-col items-center justify-center gap-2 px-2 py-2">
        {!mine && <Button variant="secondary" size="sm" onClick={()=>{setOwner(me);setSlot(null);}}>Về vườn của tôi</Button>}
        {beds.isError && <p role="alert" className="text-destructive">Chưa tải được vườn. <Button variant="outline" onClick={()=>void beds.refetch()}>Thử lại</Button></p>}
        {beds.isPending && <p>Đang vào vườn…</p>}
        <div className="farm-scene relative min-h-0 flex-1">
          <img src={ground.url} alt="Vườn Avatar với lối đi, cây xanh, luống đất và chuồng gỗ" className="absolute inset-0 size-full [image-rendering:pixelated]" />
          <div className="absolute inset-x-0 top-[16%] text-center"><span className="bg-card/95 px-3 py-1 font-display text-sm font-bold text-primary">Vườn của {ownerName}</span></div>
          {Array.from({length:12},(_,i)=>{ const b=beds.data?.find(x=>x.slot===i); const item=items.find(x=>x.id===b?.item_id);const ready=b && item && canHarvest(b,item,now);const left=b?Math.max(0,Math.ceil((Date.parse(b.ready_at)-now)/1000)):0;
            const position=i<9?{left:`${(95+(i%3)*180)/720*100}%`,top:`${(205+Math.floor(i/3)*125)/900*100}%`,width:"23.6%",height:"14%"}:{left:`${(80+(i-9)*210)/720*100}%`,top:"79%",width:"19.4%",height:"14%"};
            return <Button variant="ghost" key={i} aria-label={b ? `${item?.name ?? "Cây"} ô ${i+1}` : `${i<9?"Luống":"Chuồng"} trống ${i+1}`} onClick={()=>setSlot(i)} style={position} className={`absolute flex h-auto min-h-0 flex-col justify-end gap-0 overflow-visible rounded-none p-0 hover:bg-primary/10 focus-visible:ring-gold ${slot===i?"ring-2 ring-gold":""}`}>
              {item && b ? <><div className="absolute inset-x-[10%] bottom-5 top-0 flex items-end justify-center"><AvatarSprite id={item.kind==="animal"?item.id:farmSprite(b,item,now)} className="size-full"/></div><span className={`relative max-w-full whitespace-normal bg-card/95 px-1 text-[10px] font-bold leading-tight ${ready?"text-primary":"text-foreground"}`}>{ready?`✓ ${b.remaining} ${item.kind==="animal"?(item.id==="cow"?"sữa":"trứng"):item.name}`:left>0?`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")} · ${!b.watered?"💧":!b.pests_cleared&&item.kind==="crop"?"🐛":"🌱"}`:"Cần chăm sóc"}</span></>:<><Sprout className="mb-1 size-5 text-primary"/><span className="relative max-w-full whitespace-normal bg-card/90 px-1 text-[10px] font-bold leading-tight text-foreground">{i<9?"Gieo hạt":"Vật nuôi"}</span></>}
            </Button>;
          })}
        </div>
        <div className="flex shrink-0 flex-wrap justify-center gap-3 text-[11px] font-bold text-primary"><span>9 luống · 3 chuồng</span><span>Thương lái Ba Lúa</span></div>
      </div>}
      {(tab==="warehouse" || tab==="kitchen") && <div className="mx-auto h-full max-w-2xl space-y-3 overflow-y-auto overscroll-contain p-4">
        <h2 className="text-lg font-bold">{tab==="warehouse"?"Kho nông sản":"Bếp nông trại"}</h2>
        {tab==="warehouse" && inventory.data?.length===0 && <p>Kho đang trống.</p>}
        {(tab==="warehouse"?(inventory.data??[]).map(r=>({item:items.find(i=>i.id===r.item_id),quantity:r.quantity})):items.filter(i=>i.kind==="recipe").map(item=>({item,quantity:0}))).map(({item,quantity})=>item && <article key={item.id} className="flex items-center gap-3 rounded-lg border bg-card p-3"><AvatarSprite id={item.sprites.at(-1)??1}/><div className="min-w-0 flex-1"><h3 className="font-bold">{item.name}{quantity>0?` ×${quantity}`:""}</h3><p className="text-xs text-muted-foreground">{tab==="warehouse"?`${vnd(item.sell_price)} / phần` : Object.entries((item.ingredients??{}) as Record<string,number>).map(([key,n])=>`${n} ${items.find(i=>i.id===key)?.name??key}`).join(" · ")}</p></div><Button disabled={pending || !mine} size="sm" onClick={()=>void act(tab==="warehouse"?"sell":"cook",undefined,item.id)}>{tab==="warehouse"?"Bán hết":"Nấu"}</Button></article>)}
      </div>}
      {tab==="friends" && <div className="mx-auto h-full max-w-lg space-y-2 overflow-y-auto p-4"><h2 className="text-lg font-bold">Vườn người chơi</h2>{profiles.filter(p=>p.id!==me).map(p=><Button key={p.id} variant="outline" className="w-full justify-between" onClick={()=>{setOwner(p.id);setTab("garden");setSlot(null);}}>{p.username}<span>🌱 Đến thăm</span></Button>)}</div>}
      {slot!==null && tab==="garden" && <div className="absolute inset-0 flex items-center justify-center bg-foreground/30 p-3 backdrop-blur-sm" onClick={()=>setSlot(null)}><div role="dialog" aria-label={`Ô nông trại ${slot+1}`} className="flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-lg border bg-card shadow-card" onClick={e=>e.stopPropagation()}><div className="flex items-center justify-between border-b p-3"><h2 className="font-bold">{selectedItem?.name??(slot<9?"Chọn hạt giống":"Chọn vật nuôi")}</h2><Button size="icon" variant="ghost" aria-label="Đóng chọn luống" onClick={()=>setSlot(null)}><X/></Button></div><div className="space-y-2 overflow-y-auto p-3">
        {!selected && mine && items.filter(i=>i.kind===(slot<9?"crop":"animal")).map(i=><Button key={i.id} variant="outline" className="h-auto w-full justify-between gap-2 py-2" disabled={pending} onClick={()=>void act("plant",slot,i.id)}><span className="flex items-center gap-2"><AvatarSprite id={i.kind==="animal"?i.id:i.sprites.at(-1)??1} className="size-10"/>{i.name}</span><span className="text-right text-xs">{vnd(i.price)}<br/>{i.duration_sec/60} phút</span></Button>)}
        {!selected && !mine && <p>Luống này đang trống.</p>}
        {selected && selectedItem && <><div className="flex justify-center"><AvatarSprite id={selectedItem.kind==="animal"?selectedItem.id:farmSprite(selected,selectedItem,now)} className="size-24"/></div><progress className="h-2 w-full accent-primary" value={farmProgress(selected,now)} max={1}/>
          {mine?<div className="grid grid-cols-2 gap-2"><Button variant="outline" disabled={pending||selected.watered} onClick={()=>void act("water",slot)}><Droplets/>{selectedItem.kind==="animal"?"Cho ăn":"Tưới nước"}</Button><Button variant="outline" disabled={pending||selected.fertilized} onClick={()=>void act("fertilize",slot)}><Sprout/>Bón 5.000</Button>{selectedItem.kind==="crop" && <Button variant="outline" disabled={pending||selected.pests_cleared} onClick={()=>void act("pests",slot)}><Bug/>Bắt sâu</Button>}<Button disabled={pending||!canHarvest(selected,selectedItem,now)} onClick={()=>void act("harvest",slot)}><ShoppingBasket/>Thu hoạch</Button></div>:<Button className="w-full" disabled={pending || selectedItem.kind!=="crop" || selected.remaining<=2 || !canHarvest(selected,selectedItem,now)} onClick={()=>void act("steal",slot)}>Hái 1 nông sản</Button>}
        </>}
      </div></div></div>}
    </div>
  </section>;
}