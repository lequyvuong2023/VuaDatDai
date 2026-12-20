import { setPieceCount, ZODIAC_NAMES, type ZodiacId } from "@/lib/zodiac";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Hammer,
  Backpack,
  UserRound,
  X,
  LockKeyhole,
  UnlockKeyhole,
  ArrowUp,
  ArrowDown,
  Shield,
  Check,
  ChevronRight,
  Scissors,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { SkyController } from "@/hooks/use-sky-rpg";
import { SKY_CLASSES, upgradeCost, flightSpeed, weaponAura } from "@/lib/sky-rpg";
import type { Look } from "@/lib/fashion";
import {
  canEquip,
  equipmentStats,
  forgeChance,
  forgeStones,
  dismantleStones,
  type DismantleReceipt,
  rarityName,
  starterName,
  type ForgeReceipt,
  type SkyInventory,
  type SkyItem,
  WORN_SLOTS,
  statLines,
  isWornGear,
  meetsLevel,
} from "@/lib/sky-equipment";
import { SkyItemArt, ForgeArt } from "./sky-item-art";
import { SkyCharacterPreview } from "./sky-character-preview";
import { EquipmentAttributeEditor } from "./equipment-attribute-editor";
import { SkyAudio } from "@/lib/sky-audio";

const number = (n: number) => n.toLocaleString("vi-VN");
type Tab = "upgrade" | "bag" | "stats";

export function SkyWorkbench({ sky, look }: { sky: SkyController; look: Look }) {
  const p = sky.query.data!,
    qc = useQueryClient(),
    dialog = useRef<HTMLDivElement>(null),
    audio = useRef<SkyAudio | null>(null);
  const [tab, setTab] = useState<Tab>(sky.panel === "bag" ? "bag" : "upgrade"),
    [target, setTarget] = useState<"weapon" | "mount">("weapon"),
    [selected, setSelected] = useState<SkyItem | null>(null);
  const [previewSet, setPreviewSet] = useState<ZodiacId | null>(null);
  const [forgeFrom, setForgeFrom] = useState(0);
  const [running, setRunning] = useState(false),
    [animationDone, setAnimationDone] = useState(false),
    [result, setResult] = useState<ForgeReceipt | null>(null);
  const [splitting, setSplitting] = useState<SkyItem | null>(null);
  const request = useRef<{ id: string; plus: number; item: string | null; target: string } | null>(null);
  const isAdmin = useQuery({queryKey:["equipmentAdmin",sky.user],queryFn:async()=>{const {data,error}=await supabase.rpc("has_role",{_user_id:sky.user,_role:"admin"});if(error)throw error;return data;}});
  const inventory = useInfiniteQuery({
    queryKey: ["skyInventory", sky.user],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("sky_inventory", {
        ...(pageParam ? { _cursor: pageParam } : {}),
      });
      if (error) throw error;
      return data as unknown as SkyInventory;
    },
    getNextPageParam: (last) => (last.has_more ? last.items.at(-1)?.id : undefined),
    staleTime: 15000,
  });
  useEffect(() => {
    setSelected((old) =>
      old ? (inventory.data?.pages.flatMap((v) => v.items).find((i) => i.id === old.id) ?? old) : null,
    );
  }, [inventory.data]);
  const first = inventory.data?.pages[0],
    catalog = first?.catalog ?? [],
    items = inventory.data?.pages.flatMap((v) => v.items) ?? [],
    stones = first?.stones ?? 0,
    worn = first?.gear ?? {};
  const equipped = catalog.find((c) => c.item_key === p.equipped_weapon_key),
    current = equipmentStats(p),
    cls = SKY_CLASSES.find((c) => c.id === p.class_id)!;
  const plus = running ? forgeFrom : target === "weapon" ? p.weapon_plus : p.mount_plus,
    key = target === "mount" ? "mount" : (p.equipped_weapon_key ?? "starter");
  const cost = upgradeCost(plus),
    needed = forgeStones(plus),
    chance = forgeChance(plus);
  const forge = useMutation({
    mutationFn: async (r: { id: string; plus: number; item: string | null; target: string }) => {
      const { data, error } = await supabase.rpc("sky_forge", {
        _target: r.target,
        _expected_plus: r.plus,
        // SQL accepts NULL for the starter weapon; generated UUID argument types omit nullability.
        _expected_item: r.item!,
        _request_id: r.id,
      });
      if (error) throw error;
      return data as unknown as ForgeReceipt;
    },
    onSuccess: (r) => {
      sky.acceptReceipt(r);
      setResult(r);
      request.current = null;
    },
    onError: () => {
      setRunning(false);
      setAnimationDone(true);
    },
  });
  const equipment = useMutation({
    mutationFn: async ({ action, item, slot }: { action: string; item?: string; slot?: string }) => {
      const definition = catalog.find(c => c.item_key === (items.find(i => i.id === item) ?? Object.values(worn).find(i=>i?.id===item))?.item_key);
      const extra = isWornGear(definition) || WORN_SLOTS.some(s => s.slot === slot);
      const { data, error } = await supabase.rpc(extra ? "sky_gear_action" : "sky_equipment_action", {
        _action: action,
        ...(item ? { _item: item } : {}),
        ...(slot ? { _slot: slot } : {}),
      });
      if (error) throw error;
      return data as unknown as { player: typeof p; event: string };
    },
    onSuccess: (r) => {
      sky.acceptReceipt(r);
      void qc.invalidateQueries({ queryKey: ["skyInventory", sky.user] });
    },
  });
  const dismantle = useMutation({
    mutationFn: async (item: SkyItem) => {
      const { data, error } = await supabase.rpc("sky_dismantle", { _item: item.id, _expected_plus: item.upgrade_plus });
      if (error) throw error;
      return data as unknown as DismantleReceipt;
    },
    onSuccess: (r) => {
      // The receipt carries the recalculated player; the bag and stone count refetch from it.
      sky.acceptReceipt(r);
      setSelected(null);
      setSplitting(null);
      toast.success(r.stones > 0 ? `Đã tách ${r.name} +${r.plus} · Nhận ${r.stones} Đá Rèn Cự Nhân` : `Đã tách ${r.name} · Không hoàn đá`);
    },
    onError: () => setSplitting(null),
  });
  const pending = forge.isPending || equipment.isPending || dismantle.isPending || running;
  useEffect(() => {
    if (!running) return;
    // Some mobile browsers suppress SVG animation events; the receipt remains authoritative.
    const timer = window.setTimeout(() => setAnimationDone(true), 1500);
    return () => window.clearTimeout(timer);
  }, [running]);
  useEffect(() => {
    if (result && animationDone) setRunning(false);
  }, [result, animationDone]);
  useEffect(() => {
    if (sky.panel === "bag") setTab("bag");
    else if (sky.panel === "upgrade") setTab("upgrade");
  }, [sky.panel]);
  useEffect(() => {
    const root = dialog.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    root.querySelector<HTMLButtonElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        const buttons = Array.from(
          root.querySelectorAll<HTMLElement>('button:not(:disabled),[tabindex="0"]'),
        ).filter((e) => e.getClientRects().length);
        const first = buttons[0],
          last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    root.addEventListener("keydown", key);
    return () => {
      root.removeEventListener("keydown", key);
      previous?.focus();
      audio.current?.dispose();
    };
  }, []);
  const switchTab = (next: Tab) => {
    if (pending) return;
    setTab(next);
    setSelected(null);
    if (next !== "stats") sky.setPanel(next);
  };
  const startForge = () => {
    if (pending) return;
    const item = target === "weapon" ? (p.equipped_weapon_id ?? null) : null;
    const old = request.current;
    const r =
      old && old.plus === plus && old.item === item && old.target === target
        ? old
        : { id: crypto.randomUUID(), plus, item, target };
    request.current = r;
    setForgeFrom(plus);
    setResult(null);
    setRunning(true);
    setAnimationDone(false);
    if (!sky.muted) {
      audio.current ??= new SkyAudio();
      audio.current.play("forge");
    }
    forge.mutate(r);
  };
  const choose = catalog.find((c) => c.item_key === selected?.item_key),
    delta =
      selected && choose?.slot === "weapon"
        ? equipmentStats(p, choose.attack, selected.upgrade_plus).cp - current.cp
        : 0;
  const error = forge.error ?? equipment.error ?? dismantle.error;
  const equippedSlots = [
    {
      slot: "weapon",
      key: p.equipped_weapon_key ?? "starter",
      name: equipped?.name ?? starterName(p.class_id),
      plus: p.weapon_plus,
      active: !!p.equipped_weapon_id,
    },
    {
      slot: "outfit",
      key: p.equipped_outfit_key ?? "giant-regalia",
      name: catalog.find((c) => c.item_key === p.equipped_outfit_key)?.name ?? "Chưa mặc ngoại hình Boss",
      plus: 0,
      active: !!p.equipped_outfit_id,
    },
    {
      slot: "mount",
      key: "mount",
      name: "Ván bay Thiên Mạch",
      plus: p.mount_plus,
      active: false,
    },
  ] as const;
  const wearingSelected = selected && (p.equipped_weapon_id === selected.id || p.equipped_outfit_id === selected.id || Object.values(worn).some(i => i?.id === selected.id));
  const wearingSplit = !!splitting && (p.equipped_weapon_id === splitting.id || p.equipped_outfit_id === splitting.id || Object.values(worn).some(i => i?.id === splitting.id));
  const selectedSlot = choose?.slot === "ring" ? "ring1" : choose?.slot;
  const comparison = Object.entries(worn).find(([slot]) => slot === selectedSlot)?.[1];
  const [showSets, setShowSets] = useState(false);

  return (
    <div
      className="sky-modal-shade sky-workbench-shade"
      onClick={() => {
        if (!pending) sky.setPanel(null);
      }}
    >
      <div
        ref={dialog}
        className="sky-workbench"
        role="dialog"
        aria-modal="true"
        aria-label={tab === "upgrade" ? "Lò rèn Thiên Mạch" : tab === "bag" ? "Túi đồ phiêu lưu" : "Chỉ số nhân vật"}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sky-workbench-header">
          <div>
            <span className="sky-eyebrow">THIÊN MẠCH</span>
            <h2>{tab === "upgrade" ? "Lò rèn" : tab === "bag" ? "Túi đồ" : "Nhân vật"}</h2>
          </div>
          <div className="sky-workbench-wallet">
            <strong>◈ {number(p.penya)}</strong>
            <small>Penya</small>
          </div>
          <button
            className="sky-workbench-close"
            aria-label="Đóng bảng phiêu lưu"
            disabled={forge.isPending || equipment.isPending}
            onClick={() => sky.setPanel(null)}
          >
            <X size={20} />
          </button>
        </header>

        <div className="sky-workbench-shell">
          <aside className="sky-paper-doll">
            <div className="sky-paper-doll-heading">
              <span>Cấp {p.level} · {cls.name}</span>
              <strong>{number(current.cp)} LC</strong>
            </div>
            <SkyCharacterPreview look={look} player={previewSet ? {...p,equipped_weapon_key:`zodiac-${previewSet}-${p.class_id === "acrobat" ? "bow" : p.class_id === "magician" ? "staff" : "blade"}`} : p} appearance={previewSet ? Object.fromEntries(["helmet","armor","gloves","boots","wings","offhand"].map(slot=>[slot,`zodiac-${previewSet}-${slot}`])) : Object.fromEntries(Object.entries(worn).map(([slot,item])=>[slot,item?.item_key]))} />
            <div className="sky-gear-columns">
              {(["left", "right"] as const).map(side => (
                <div key={side} className={`sky-gear-column sky-gear-column-${side}`}>
                  {side === "left" && <button className="sky-gear-bubble" aria-label={`Vũ khí đang mặc: ${equippedSlots[0].name} +${p.weapon_plus}`} disabled={pending} onClick={() => switchTab("stats")}><SkyItemArt itemKey={p.equipped_weapon_key ?? "starter"} classId={p.class_id}/><small>Vũ khí</small></button>}
                  {WORN_SLOTS.filter(s => s.side === side).map(s => {
                    const i = worn[s.slot];
                    return <button key={s.slot} className="sky-gear-bubble" data-empty={!i} data-rarity={i?.rarity} aria-label={`${s.label}: ${i?.name ?? "Chưa mặc"}`} disabled={pending} onClick={() => { if(i) { switchTab("bag"); setSelected(i); } else switchTab("stats"); }}>
                      <SkyItemArt itemKey={i?.item_key ?? `empty-${s.slot.startsWith("ring") ? "ring" : s.slot}`} classId={p.class_id}/><small>{s.label}</small>
                    </button>;
                  })}
                </div>
              ))}
            </div>
            {previewSet && <button className="sky-zodiac-return" onClick={()=>setPreviewSet(null)}>Mẫu {ZODIAC_NAMES[previewSet]} · Về đồ đang mặc</button>}
            <div className="sky-gear-extras">
              <button aria-label={`Ngoại hình: ${equippedSlots[1].name}`} disabled={pending} onClick={() => switchTab("stats")}><SkyItemArt itemKey={p.equipped_outfit_key ?? "giant-regalia"}/><small>Ngoại hình</small></button>
              <button aria-label={`Ván bay +${p.mount_plus}`} disabled={pending} onClick={() => switchTab("stats")}><SkyItemArt itemKey="mount"/><small>Ván +{p.mount_plus}</small></button>
            </div>
          </aside>

          <main className="sky-workbench-body">
            {error && (
              <div className="sky-workbench-error" role="alert">
                {error.message}
                {forge.error && <small>Không gửi lượt mới khi chưa rõ kết quả. Bấm lại để kiểm tra cùng lượt rèn.</small>}
              </div>
            )}

            {tab === "upgrade" && (
              <section className="sky-forge-details sky-compact-panel">
                <div className="sky-forge-scroll">
                  <div className="sky-forge-compact-hero">
                    <ForgeArt
                      key={running ? "running" : "idle"}
                      itemKey={key}
                      classId={p.class_id}
                      running={running}
                      onComplete={() => setAnimationDone(true)}
                    />
                    <div>
                      {isAdmin.data && items.find(i=>i.id===p.equipped_weapon_id) && <EquipmentAttributeEditor key={p.equipped_weapon_id} item={items.find(i=>i.id===p.equipped_weapon_id)!} onSaved={r=>sky.acceptReceipt(r)}/>}
                      <div className="sky-workbench-segment" aria-label="Chọn loại trang bị rèn">
                        <button disabled={pending} aria-pressed={target === "weapon"} onClick={() => { setTarget("weapon"); setResult(null); forge.reset(); }}>Vũ khí</button>
                        <button disabled={pending} aria-pressed={target === "mount"} onClick={() => { setTarget("mount"); setResult(null); forge.reset(); }}>Ván bay</button>
                      </div>
                      <h3>{target === "mount" ? "Ván bay Thiên Mạch" : (equipped?.name ?? starterName(p.class_id))} <b>+{plus}</b></h3>
                      <p className="sky-forge-preview">
                        {target === "weapon"
                          ? `Công ${equipmentStats(p, p.equipment_attack ?? 0, plus).attack} → ${equipmentStats(p, p.equipment_attack ?? 0, plus).attack + (plus < 10 ? 9 : 0)}`
                          : `Tốc bay ${flightSpeed(plus).toFixed(1)} → ${flightSpeed(Math.min(10, plus + 1)).toFixed(1)} m/s`}
                      </p>
                    </div>
                  </div>

                  {result && !running && (
                    <div className="sky-forge-result" data-success={result.success} role="status">
                      <strong>{result.success ? <Check size={18} /> : <ArrowDown size={18} />} {result.event}</strong>
                      <small>Đã dùng {result.stones} đá · {number(result.cost)} Penya · Tỷ lệ {result.chance}%</small>
                    </div>
                  )}
                  <div className="sky-forge-chance">
                    <span>{plus >= 10 ? "ĐÃ ĐẠT GIỚI HẠN" : `NÂNG LÊN +${plus + 1}`}</span>
                    <strong>{chance}%</strong>
                    <small>Tỷ lệ thành công</small>
                    <div className="sky-chance-track"><i style={{ width: `${chance}%` }} /></div>
                  </div>
                  <div className="sky-forge-materials">
                    <div>
                      <SkyItemArt itemKey="giant-stone" />
                      <span><b>Đá Rèn Cự Nhân</b><small>{needed === 0 ? "Không cần đá ở +1 đến +3" : `Có ${number(stones)} · Cần ${needed} viên chưa khóa`}</small></span>
                      <strong data-enough={stones >= needed}>{needed}</strong>
                    </div>
                    <div>
                      <span className="sky-penya-icon">◈</span>
                      <span><b>Chi phí lượt rèn</b><small>Trừ cả khi thất bại</small></span>
                      <strong data-enough={p.penya >= cost}>{number(cost)}</strong>
                    </div>
                  </div>
                  {!pending && plus < 10 && (p.penya < cost || stones < needed) && (
                    <small className="sky-forge-hint">{p.penya < cost ? "Chưa đủ Penya." : "Hạ Giant Mushpang để nhận đá; mở khóa đá nếu cần."}</small>
                  )}
                  <details className="sky-forge-table">
                    <summary>Tỷ lệ +1 đến +10</summary>
                    <div>{Array.from({ length: 10 }, (_, i) => <span key={i}>+{i + 1}<b>{forgeChance(i)}%</b><small>{forgeStones(i)} đá</small></span>)}</div>
                  </details>
                </div>
                <p className="sky-forge-risk">
                  <Shield size={15} />
                  {plus < 3 ? "Mốc +1 đến +3: thành công chắc chắn." : `Thất bại: mất ${needed} đá + ${number(cost)} Penya, tụt xuống +${plus - 1}. Không vỡ đồ.`}
                </p>
                <button
                  className="sky-forge-submit"
                  disabled={pending || plus >= 10 || p.penya < cost || stones < needed || inventory.isPending || inventory.isError || sky.busy}
                  onClick={startForge}
                >
                  <Hammer size={19} />
                  {running ? "Đang rèn…" : forge.error ? "Kiểm tra lại lượt rèn" : plus >= 10 ? "Đã đạt +10" : `Rèn lên +${plus + 1}`}
                </button>
              </section>
            )}

            {tab === "bag" && (
              <div className="sky-bag-layout">
                <section className="sky-bag-grid-section">
                  <div className="sky-bag-heading"><h3>Chiến lợi phẩm</h3><small>{number(stones)} đá</small></div>
                  {inventory.isPending ? <p>Đang tải túi đồ…</p> : inventory.isError ? (
                    <p role="alert">Không tải được túi đồ. <button onClick={() => void inventory.refetch()}>Thử lại</button></p>
                  ) : items.length === 0 ? (
                    <div className="sky-bag-empty"><Backpack size={30} /><h3>Túi đồ trống</h3><p>Hạ quái để tìm vũ khí. Giant Mushpang luôn rơi đá rèn.</p></div>
                  ) : (
                    <div className="sky-bag-grid">
                      {items.map((i) => (
                        <button key={i.id} className="sky-item-tile" data-rarity={i.rarity} aria-pressed={selected?.id === i.id} aria-label={`${i.name}${i.upgrade_plus ? ` +${i.upgrade_plus}` : ""}`} onClick={() => setSelected(i)}>
                          <SkyItemArt itemKey={i.item_key} classId={p.class_id} />
                          {i.listing_id && <em>Đang bán</em>}
                          {i.locked && <LockKeyhole className="sky-item-lock" size={13} />}
                          <b>{i.upgrade_plus ? `+${i.upgrade_plus}` : rarityName(i.rarity)}</b>
                          <span>{i.name}</span>
                          {(p.equipped_weapon_id === i.id || p.equipped_outfit_id === i.id || Object.values(worn).some(w=>w?.id===i.id)) && <em>Đang mặc</em>}
                        </button>
                      ))}
                    </div>
                  )}
                  {inventory.hasNextPage && <button className="sky-bag-more" disabled={inventory.isFetchingNextPage} onClick={() => void inventory.fetchNextPage()}>{inventory.isFetchingNextPage ? "Đang tải…" : "Xem thêm đồ"}</button>}
                </section>
                <section className={`sky-item-detail ${selected ? "sky-item-detail-active" : ""}`}>
                  {selected ? (
                    <>
                      <div className="sky-item-detail-scroll">
                        <div className="sky-detail-art" data-rarity={selected.rarity}><SkyItemArt itemKey={selected.item_key} classId={p.class_id} /></div>
                        <span className="sky-eyebrow">{rarityName(selected.rarity)} · #{selected.id.slice(0, 8)}</span>
                        <h3>{selected.name}{selected.upgrade_plus ? ` +${selected.upgrade_plus}` : ""}</h3>
                        <p>{choose?.description ?? "Vật phẩm từ hành trình phiêu lưu."}</p>
                        <strong className="sky-item-level" data-locked={!meetsLevel(choose,p.level)}>Cần cấp {choose?.req_level ?? 1} · Bạn cấp {p.level}</strong>
                        <div className="sky-rolled-lines">
                          {statLines(selected.stats).map(line => <b key={line}>{line}</b>)}
                          {!statLines(selected.stats).length && <small>Không có dòng phụ</small>}
                        </div>
                        {comparison && comparison.id !== selected.id && <p>Đang mặc: {comparison.name} · {statLines(comparison.stats).join(" · ") || "Không có dòng phụ"}</p>}
                        {choose?.set_key && <div className="sky-set-bonuses"><b>{first?.sets?.find(s=>s.set_key===choose.set_key)?.name}</b>{first?.sets?.find(s=>s.set_key===choose.set_key)?.bonuses.map(b=><small key={b.pieces} data-active={(p.gear_stats?.sets?.find(s=>s.set_key===choose.set_key)?.count ?? 0)>=b.pieces && !b.pending}>{b.pieces} món: {b.label}{b.pending ? " · Chưa kích hoạt" : b.partial ? " · Một phần hiệu ứng chưa hỗ trợ" : ""}</small>)}</div>}
                        {choose?.slot === "weapon" && (
                          <>
                            <div className="sky-compare-row"><span>Lực chiến khi mặc</span><strong data-positive={delta >= 0}>{delta >= 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />} {delta >= 0 ? "+" : ""}{delta} LC</strong></div>
                            <div className="sky-compare-row"><span>Công</span><b>{current.attack} <ChevronRight size={12} /> {equipmentStats(p, choose.attack, selected.upgrade_plus).attack}</b></div>
                            <small>Đang cầm: {equipped?.name ?? starterName(p.class_id)} +{p.weapon_plus}</small>
                          </>
                        )}
                        {choose?.slot === "outfit" && <p className="sky-forge-hint">Ngoại hình riêng · Không cộng lực chiến.</p>}
                        {isAdmin.data && choose?.slot !== "material" && <EquipmentAttributeEditor key={selected.id} item={selected} onSaved={r=>sky.acceptReceipt(r)}/>}
                      </div>
                      <div className="sky-detail-actions">
                        {selected.listing_id && <small>Đang giữ cho giao dịch. Vào Chợ người chơi để hủy bán.</small>}
                        {choose && choose.slot !== "material" && (
                          <button disabled={pending || !canEquip(choose, p.class_id) || !meetsLevel(choose,p.level) || !!selected.listing_id || !!wearingSelected} onClick={() => equipment.mutate({ action: "equip", item: selected.id })}>
                            {wearingSelected ? "Đang trang bị" : !canEquip(choose, p.class_id) ? "Không đúng nghề" : !meetsLevel(choose,p.level) ? `Cần cấp ${choose.req_level}` : "Trang bị ngay"}
                          </button>
                        )}
                        <button disabled={pending || !!selected.listing_id} onClick={() => equipment.mutate({ action: selected.locked ? "unlock" : "lock", item: selected.id })}>
                          {selected.locked ? <UnlockKeyhole size={17} /> : <LockKeyhole size={17} />} {selected.locked ? "Mở khóa đồ" : "Khóa đồ"}
                        </button>
                        {choose && choose.slot !== "material" && (
                          <button className="sky-split-button" disabled={pending || !!selected.listing_id || selected.locked} onClick={() => setSplitting(selected)}>
                            <Scissors size={17} /> {selected.locked ? "Mở khóa để tách" : "Tách trang bị"}
                          </button>
                        )}
                      </div>
                    </>
                  ) : <div className="sky-bag-empty"><Backpack size={28} /><p>Chạm một món để so sánh và trang bị.</p></div>}
                </section>
              </div>
            )}

            {tab === "stats" && (
              <section className="sky-equipped-list sky-compact-panel">
                <div className="sky-stat-cells">
                  <div><small>Công</small><b>{number(current.attack)}</b></div>
                  <div><small>HP tối đa</small><b>{number(current.hp)}</b></div>
                  <div><small>Tốc bay</small><b>{current.speed.toFixed(1)} m/s</b></div>
                </div>
                <div className="sky-rolled-lines">{statLines(p.gear_stats).map(line=><b key={line}>{line}</b>)}</div>
                <h3>12 Cung Hoàng Đạo · Lv50</h3>
                <p className="sky-character-note">Chạm tên để xem mẫu, không cấp đồ hay thay trang bị đang mặc.</p>
                <div className="sky-zodiac-catalog">{(Object.entries(ZODIAC_NAMES) as [ZodiacId,string][]).map(([id,name])=><button key={id} aria-label={`Xem mẫu ${name}`} aria-pressed={previewSet===id} onClick={()=>setPreviewSet(id)}><SkyItemArt itemKey={`zodiac-${id}-helmet`}/><span>{name}</span></button>)}</div>
                <button onClick={()=>setShowSets(!showSets)} aria-expanded={showSets}>Bộ trang bị · Lv10–50</button>
                {showSets && <div className="sky-set-bonuses">{first?.sets?.map(s=><div key={s.set_key}><b>{s.name} · Lv{s.level} · {p.gear_stats?.sets?.find(a=>a.set_key===s.set_key)?.count ?? 0}/{setPieceCount(s.set_key)}</b>{s.bonuses.map(b=><small key={b.pieces} data-active={(p.gear_stats?.sets?.find(a=>a.set_key===s.set_key)?.count ?? 0)>=b.pieces && !b.pending}>{b.pieces} món: {b.label}{b.pending ? " · Chưa kích hoạt" : b.partial ? " · Một phần hiệu ứng chưa hỗ trợ" : ""}</small>)}</div>)}</div>}
                <p className="sky-character-note">Lực chiến được tính từ Công và HP tối đa; không phải hệ số sát thương.</p>
                <h3>Trang bị đang mặc</h3>
                {equippedSlots.map((i) => (
                  <article key={i.slot}>
                    <SkyItemArt itemKey={i.key} classId={p.class_id} />
                    <div><b>{i.name}{i.slot !== "outfit" ? ` +${i.plus}` : ""}</b><small>{i.slot === "weapon" ? `Hào quang: ${weaponAura(i.plus) === "gold" ? "Vàng" : weaponAura(i.plus) === "purple" ? "Tím" : weaponAura(i.plus) === "blue" ? "Lam" : "Chưa mở"}` : i.slot === "outfit" ? "Ngoại hình, không tăng chỉ số" : "Nâng ván để bay nhanh hơn"}</small></div>
                    {i.active && <button disabled={pending} onClick={() => equipment.mutate({ action: "unequip", slot: i.slot })}>Tháo</button>}
                  </article>
                ))}
                {WORN_SLOTS.map(s=><article key={s.slot}><SkyItemArt itemKey={worn[s.slot]?.item_key ?? `empty-${s.slot.startsWith("ring") ? "ring" : s.slot}`}/><div><b>{s.label}</b><small>{worn[s.slot]?.name ?? "Chưa mặc"}</small></div>{worn[s.slot] && <button disabled={pending} onClick={()=>equipment.mutate({action:"unequip",slot:s.slot})}>Tháo</button>}</article>)}
                <details className="sky-drop-guide">
                  <summary>Nguồn chiến lợi phẩm</summary>
                  <p>Đồ bộ: quái thường 18% rơi thêm một món; Boss luôn rơi thêm một món. Mốc bộ phù hợp cấp hiện tại (tối thiểu Lv10), độ hiếm và dòng phụ ngẫu nhiên. Các lượt độc lập. Đồ cũ vẫn rơi: 25% rơi vũ khí Mầm Xanh theo nghề. Giant Mushpang: 100% đá, 25% vũ khí Vương Nấm, 5% ngoại hình Nấm. Mỗi lượt hạ quái: 0,1% thần khí. Các lượt độc lập, không bảo đảm sau đủ lượt.</p>
                </details>
              </section>
            )}
          </main>

          {splitting && (
            <div className="sky-split-shade" onClick={() => { if (!dismantle.isPending) setSplitting(null); }} onKeyDown={(e) => { if (e.key === "Escape" && !dismantle.isPending) { e.stopPropagation(); setSplitting(null); } }}>
              <div className="sky-split-confirm" role="alertdialog" aria-modal="true" aria-label="Xác nhận tách trang bị" onClick={(e) => e.stopPropagation()}>
                <SkyItemArt itemKey={splitting.item_key} classId={p.class_id} />
                <div>
                  <h3>Xác nhận tách {splitting.name}{splitting.upgrade_plus ? ` +${splitting.upgrade_plus}` : ""} để nhận lại {dismantleStones(splitting.upgrade_plus)} Đá Rèn Cự Nhân?</h3>
                  <p>{dismantleStones(splitting.upgrade_plus) > 0 ? "Mỗi cấp hiện tại hoàn 1 viên. Đá đã mất do rèn thất bại không được hoàn." : "Trang bị +0 không hoàn đá."} Món đồ sẽ biến mất vĩnh viễn{wearingSplit ? " và được tháo khỏi nhân vật" : ""}.</p>
                </div>
                <footer>
                  <button autoFocus disabled={dismantle.isPending} onClick={() => setSplitting(null)}>Hủy</button>
                  <button className="sky-split-accept" disabled={dismantle.isPending} onClick={() => dismantle.mutate(splitting)}>
                    <Scissors size={17} /> {dismantle.isPending ? "Đang tách…" : `Tách · Nhận ${dismantleStones(splitting.upgrade_plus)} đá`}
                  </button>
                </footer>
              </div>
            </div>
          )}

          <nav className="sky-workbench-tabs" aria-label="Xưởng trang bị">
            {([
              { id: "stats", label: "Nhân vật", Icon: UserRound },
              { id: "bag", label: "Túi đồ", Icon: Backpack },
              { id: "upgrade", label: "Lò rèn", Icon: Hammer },
            ] as const).map((t) => (
              <button key={t.id} disabled={pending} aria-pressed={tab === t.id} onClick={() => switchTab(t.id)}>
                <span className="sky-tab-bubble"><t.Icon size={20} /></span><span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
