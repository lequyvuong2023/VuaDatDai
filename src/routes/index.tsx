import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BUILDINGS, MAX_LEVEL, TERRAINS, build, buyPlot, createGame, netWorth, plotIncome, plotPrice,
  sell, sellPrice, tick, titleOf, totalIncome, upgrade, upgradeCost,
  type BuildingType, type GameState, type Terrain,
} from "@/lib/game";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Đế Chế Đất Vàng — Mua đất, xây nhà, làm giàu" },
      { name: "description", content: "Game mẫu: mua từng mảnh đất, xây nông trại, nhà, cửa hàng, cao ốc và leo lên danh hiệu Vua Đất Đai." },
      { property: "og:title", content: "Đế Chế Đất Vàng" },
      { property: "og:description", content: "Mua đất, xây nhà, thu tiền và trở thành Vua Đất Đai." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Game,
});

const SAVE = "de-che-dat-vang-v1";
const fmt = (n: number) => n.toLocaleString("vi-VN");
const terrainBg: Record<Terrain, string> = {
  plain: "bg-terrain-plain", forest: "bg-terrain-forest", river: "bg-terrain-river", center: "bg-terrain-center",
};

function Game() {
  const [g, setG] = useState<GameState>(createGame);
  const [sel, setSel] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(SAVE); if (raw) setG(JSON.parse(raw)); } catch { /* bỏ qua */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(SAVE, JSON.stringify(g)); }, [g, loaded]);
  useEffect(() => { const t = setInterval(() => setG(tick), 2000); return () => clearInterval(t); }, []);

  const worth = netWorth(g);
  const income = totalIncome(g);
  const owned = g.plots.filter((p) => p.owned).length;
  const p = sel !== null ? g.plots[sel] : undefined;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold leading-none text-primary">Đế Chế Đất Vàng</h1>
          <p className="text-sm text-muted-foreground">Ngày {g.day} · Danh hiệu: <b className="text-foreground">{titleOf(worth)}</b></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Stat label="Xu" value={`🪙 ${fmt(g.coins)}`} hl />
          <Stat label="Thu mỗi ngày" value={`+${fmt(income)}`} />
          <Stat label="Tài sản" value={fmt(worth)} />
          <Stat label="Đất sở hữu" value={`${owned}/100`} />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="rounded-2xl bg-map-frame p-2 shadow-card sm:p-3">
          <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
            {g.plots.map((q) => (
              <button
                key={q.id}
                onClick={() => setSel(q.id)}
                aria-label={`Ô ${q.id + 1}`}
                className={`relative flex aspect-square items-center justify-center rounded-md text-lg shadow-tile transition-transform hover:-translate-y-0.5 sm:text-2xl ${terrainBg[q.terrain]} ${q.owned ? "ring-2 ring-gold" : "opacity-80"} ${sel === q.id ? "outline outline-3 outline-primary -translate-y-0.5" : ""}`}
              >
                {q.building ? BUILDINGS[q.building.type].icon : TERRAINS[q.terrain].icon}
                {q.building && q.building.level > 1 && (
                  <span className="absolute bottom-0 right-0.5 text-[10px] font-bold text-foreground">{q.building.level}</span>
                )}
                {q.owned && !q.building && <span className="absolute left-0.5 top-0 text-[10px]">🚩</span>}
              </button>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border-2 bg-card p-4 shadow-card">
            {!p ? (
              <p className="text-muted-foreground">👆 Chọn một ô đất trên bản đồ để mua hoặc xây dựng.</p>
            ) : (
              <div className="space-y-3">
                <h2 className="text-2xl font-bold">Ô #{p.id + 1} · {TERRAINS[p.terrain].name}</h2>
                {!p.owned ? (
                  <>
                    <p className="text-sm text-muted-foreground">Mảnh đất còn trống. Giá: <b className="text-foreground">🪙 {fmt(plotPrice(p))}</b></p>
                    <Btn disabled={g.coins < plotPrice(p)} onClick={() => setG((s) => buyPlot(s, p.id))}>Mua đất</Btn>
                  </>
                ) : !p.building ? (
                  <>
                    <p className="text-sm text-muted-foreground">Đất của bạn. Xây gì đây?</p>
                    <div className="grid gap-2">
                      {(Object.keys(BUILDINGS) as BuildingType[]).map((t) => {
                        const b = BUILDINGS[t];
                        const ok = b.allowed.includes(p.terrain);
                        return (
                          <Btn key={t} variant="soft" disabled={!ok || g.coins < b.cost} onClick={() => setG((s) => build(s, p.id, t))}>
                            <span>{b.icon} {b.name}</span>
                            <span className="text-xs">{ok ? `🪙 ${fmt(b.cost)} · +${b.income}/ngày` : "Không xây được ở đây"}</span>
                          </Btn>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-lg">{BUILDINGS[p.building.type].icon} {BUILDINGS[p.building.type].name} · Cấp {p.building.level}</p>
                    <p className="text-sm text-muted-foreground">Thu nhập: <b className="text-primary">+{fmt(plotIncome(p))}</b> xu mỗi ngày</p>
                    {p.building.level < MAX_LEVEL ? (
                      <Btn disabled={g.coins < upgradeCost(p)} onClick={() => setG((s) => upgrade(s, p.id))}>Nâng cấp · 🪙 {fmt(upgradeCost(p))}</Btn>
                    ) : <p className="text-sm font-bold text-primary">Đã đạt cấp tối đa ⭐</p>}
                  </>
                )}
                {p.owned && (
                  <Btn variant="danger" onClick={() => { setG((s) => sell(s, p.id)); }}>Bán lại · nhận 🪙 {fmt(sellPrice(p))}</Btn>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border-2 bg-secondary p-4 text-sm text-secondary-foreground">
            <h3 className="mb-1 text-lg font-bold">Cách chơi</h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>Mua đất, xây công trình để thu xu mỗi ngày (2 giây = 1 ngày).</li>
              <li>💧 Ven sông hợp nông trại, ✨ trung tâm hợp cửa hàng và cao ốc.</li>
              <li>Tài sản đạt 500.000 để thành <b>Vua Đất Đai</b>.</li>
            </ul>
            <button className="mt-3 text-xs underline text-muted-foreground" onClick={() => { if (confirm("Chơi lại từ đầu?")) { setG(createGame()); setSel(null); } }}>Chơi lại từ đầu</button>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Stat({ label, value, hl }: { label: string; value: string; hl?: boolean }) {
  return (
    <div className={`rounded-xl border-2 px-3 py-1.5 shadow-card ${hl ? "bg-accent text-accent-foreground" : "bg-card"}`}>
      <div className="text-[11px] uppercase tracking-wide opacity-70">{label}</div>
      <div className="font-display text-lg font-extrabold leading-tight">{value}</div>
    </div>
  );
}

function Btn({ children, onClick, disabled, variant = "primary" }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; variant?: "primary" | "soft" | "danger" }) {
  const v = { primary: "bg-primary text-primary-foreground", soft: "bg-muted text-foreground border-2", danger: "bg-destructive text-destructive-foreground" }[variant];
  return (
    <button onClick={onClick} disabled={disabled} className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 font-bold shadow-tile transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 ${v}`}>
      {children}
    </button>
  );
}
