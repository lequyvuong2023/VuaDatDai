export type Terrain = "plain" | "river" | "forest" | "center";
export type BuildingType = "farm" | "house" | "shop" | "tower";

export interface Plot {
  id: number;
  terrain: Terrain;
  owned: boolean;
  building: { type: BuildingType; level: number } | null;
}

export interface GameState {
  coins: number;
  day: number;
  plots: Plot[];
}

export const GRID = 10;
export const BASE_PLOT_PRICE = 500;
export const MAX_LEVEL = 5;

export const TERRAINS: Record<Terrain, { name: string; mult: number; icon: string }> = {
  plain: { name: "Đồng bằng", mult: 1, icon: "" },
  forest: { name: "Rừng", mult: 0.7, icon: "🌲" },
  river: { name: "Ven sông", mult: 1.4, icon: "💧" },
  center: { name: "Trung tâm", mult: 2.4, icon: "✨" },
};

export const BUILDINGS: Record<
  BuildingType,
  { name: string; icon: string; cost: number; income: number; allowed: Terrain[]; bonus: Partial<Record<Terrain, number>> }
> = {
  farm: { name: "Nông trại", icon: "🌾", cost: 300, income: 5, allowed: ["plain", "river", "forest"], bonus: { river: 1.5 } },
  house: { name: "Nhà ở", icon: "🏠", cost: 800, income: 14, allowed: ["plain", "river", "center"], bonus: { river: 1.2 } },
  shop: { name: "Cửa hàng", icon: "🏪", cost: 2000, income: 38, allowed: ["plain", "river", "center"], bonus: { center: 1.6 } },
  tower: { name: "Cao ốc", icon: "🏢", cost: 6000, income: 120, allowed: ["center"], bonus: {} },
};

export const TITLES = [
  { min: 0, name: "Dân thường" },
  { min: 10000, name: "Địa chủ" },
  { min: 40000, name: "Đại gia" },
  { min: 150000, name: "Lãnh chúa" },
  { min: 500000, name: "Vua Đất Đai" },
];

function seeded(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

export function createGame(): GameState {
  const rnd = seeded(42);
  const plots: Plot[] = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const x = i % GRID, y = Math.floor(i / GRID);
    const dc = Math.hypot(x - 5.5, y - 4.5);
    let terrain: Terrain = "plain";
    if (dc < 2.2) terrain = "center";
    else if (Math.abs(x - y * 0.6 - 1) < 0.8) terrain = "river";
    else if (rnd() < 0.22) terrain = "forest";
    plots.push({ id: i, terrain, owned: false, building: null });
  }
  return { coins: 3000, day: 1, plots };
}

export const plotPrice = (p: Plot) => Math.round(BASE_PLOT_PRICE * TERRAINS[p.terrain].mult);

export function plotIncome(p: Plot): number {
  if (!p.owned || !p.building) return 0;
  const b = BUILDINGS[p.building.type];
  return Math.round(b.income * p.building.level * (b.bonus[p.terrain] ?? 1));
}

export const upgradeCost = (p: Plot) => (p.building ? BUILDINGS[p.building.type].cost * (p.building.level + 1) : 0);

export function plotValue(p: Plot): number {
  if (!p.owned) return 0;
  let v = plotPrice(p);
  if (p.building) {
    const c = BUILDINGS[p.building.type].cost;
    for (let l = 1; l <= p.building.level; l++) v += c * l;
  }
  return v;
}

export const sellPrice = (p: Plot) => Math.round(plotValue(p) * 0.7);
export const totalIncome = (s: GameState) => s.plots.reduce((a, p) => a + plotIncome(p), 0);
export const netWorth = (s: GameState) => s.coins + s.plots.reduce((a, p) => a + plotValue(p), 0);
export const titleOf = (worth: number) => [...TITLES].reverse().find((t) => worth >= t.min)!.name;

function update(s: GameState, id: number, fn: (p: Plot) => Plot, cost: number): GameState {
  return { ...s, coins: s.coins - cost, plots: s.plots.map((p) => (p.id === id ? fn(p) : p)) };
}

export function buyPlot(s: GameState, id: number): GameState {
  const p = s.plots[id];
  if (!p || p.owned || s.coins < plotPrice(p)) return s;
  return update(s, id, (q) => ({ ...q, owned: true }), plotPrice(p));
}

export function build(s: GameState, id: number, type: BuildingType): GameState {
  const p = s.plots[id];
  const b = BUILDINGS[type];
  if (!p || !p.owned || p.building || !b.allowed.includes(p.terrain) || s.coins < b.cost) return s;
  return update(s, id, (q) => ({ ...q, building: { type, level: 1 } }), b.cost);
}

export function upgrade(s: GameState, id: number): GameState {
  const p = s.plots[id];
  if (!p?.building || p.building.level >= MAX_LEVEL || s.coins < upgradeCost(p)) return s;
  const bld = p.building;
  return update(s, id, (q) => ({ ...q, building: { ...bld, level: bld.level + 1 } }), upgradeCost(p));
}

export function sell(s: GameState, id: number): GameState {
  const p = s.plots[id];
  if (!p?.owned) return s;
  return update(s, id, (q) => ({ ...q, owned: false, building: null }), -sellPrice(p));
}

export const tick = (s: GameState): GameState => ({ ...s, coins: s.coins + totalIncome(s), day: s.day + 1 });
