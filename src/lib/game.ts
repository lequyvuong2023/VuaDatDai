import { PROVINCES } from "./provinces";
import { incrementalTax } from "./tax";

// Client mirror of the server game rules (SQL functions are the authority).
export type Terrain = "plain" | "river" | "forest" | "center";
export type BuildingType = "farm" | "house" | "shop" | "tower";
export type Job = "shipper" | "seller" | "builder" | "farmer" | "chef" | "thief";

export interface Plot {
  id: number;
  terrain: Terrain;
  owner_id: string | null;
  building: BuildingType | null;
  level: number;
  loan_id: string | null;
}

export const GRID = 10;
export const DAY_SECONDS = 60; // 1 game day = 1 real minute (1 game hour = 2.5 seconds)
export const SAVINGS_RATE = 0.05;
export const LOAN_RATE = 0.09;
export const LOAN_LTV = 0.6;
export const JOB_CHANGE_COST = 20_000_000;
export const START_MONEY = 100_000_000;

export const TERRAINS: Record<Terrain, { name: string; mult: number }> = {
  plain: { name: "Đồng bằng", mult: 1 },
  forest: { name: "Rừng", mult: 0.7 },
  river: { name: "Ven sông", mult: 1.4 },
  center: { name: "Trung tâm", mult: 2.4 },
};

export const BUILDINGS: Record<BuildingType, { name: string; icon: string; cost: number; rent: number; allowed: Terrain[] }> = {
  farm: { name: "Nông trại", icon: "🌾", cost: 30_000_000, rent: 300_000, allowed: ["plain", "river", "forest"] },
  house: { name: "Nhà ở", icon: "🏠", cost: 600_000_000, rent: 1_750_000, allowed: ["plain", "river", "center"] },
  shop: { name: "Cửa hàng", icon: "🏪", cost: 1_200_000_000, rent: 3_500_000, allowed: ["plain", "river", "center"] },
  tower: { name: "Chung cư", icon: "🏢", cost: 6_000_000_000, rent: 20_000_000, allowed: ["center"] },
};

export const JOBS: Record<Job, { name: string; icon: string; desc: string }> = {
  shipper: { name: "Shipper", icon: "🛵", desc: "Giao hàng khắp phố" },
  seller: { name: "Người bán hàng", icon: "🛒", desc: "Đứng quầy, livestream, chốt đơn" },
  builder: { name: "Thầy xây dựng", icon: "👷", desc: "Sửa nhà, xây nhà, giám sát công trình" },
  farmer: { name: "Nông dân", icon: "🧑‍🌾", desc: "Trồng trọt, thu hoạch" },
  chef: { name: "Đầu bếp", icon: "👨‍🍳", desc: "Nấu ăn cho quán và nhà hàng" },
  thief: { name: "Ăn trộm", icon: "🥷", desc: "Trộm tiền người cùng tỉnh, bị bắt thì giam 3 ngày" },
};

export const STOCKS = [
  { ticker: "VDD", name: "Tập đoàn Đất Vàng", base: 100_000, k: 1 },
  { ticker: "XAY", name: "Xây dựng Việt", base: 250_000, k: 2.5 },
  { ticker: "SHIP", name: "Giao hàng Nhanh", base: 60_000, k: 4 },
  { ticker: "NHP", name: "Ngân hàng Hồng Phát", base: 30_000, k: 5.5 },
  { ticker: "MTC", name: "Công nghệ Miền Trung", base: 45_000, k: 7 },
] as const;

export const TITLES = [
  { min: 0, name: "Dân thường" },
  { min: 1e9, name: "Tiểu chủ" },
  { min: 5e9, name: "Đại gia" },
  { min: 20e9, name: "Lãnh chúa" },
  { min: 100e9, name: "Vua Đất Đai" },
];

const bucket = (now = Date.now()) => Math.floor(now / 10_000);

// base is set by the AI/admin on the server (market_state.base_index)
let marketBase = 1;
export const setMarketBase = (b: number) => { marketBase = b; };
export const marketIndex = (now = Date.now()) => {
  const b = bucket(now);
  return marketBase * (1 + 0.05 * Math.sin(b / 37) + 0.02 * Math.sin(b / 7));
};

export const SCHOOL_LEVELS = ["Chưa đi học", "Tiểu học", "Trung học cơ sở", "Trung học phổ thông", "Đại học"] as const;
export const SCHOOL_DAYS = 30;
export const SCHOOL_DAY_SECONDS = 1200;
export const LESSONS_PER_DAY = 5;
export const UNIVERSITY_BONUS = 20_000_000;

export const constructionIndex = (now = Date.now()) =>
  Math.pow(1.0001, Math.max(0, (now - Date.UTC(2026, 0, 1)) / 86_400_000));

export const buildCost = (b: BuildingType, now = Date.now()) => Math.round(BUILDINGS[b].cost * constructionIndex(now));

export const stockPrice = (ticker: string, now = Date.now()) => {
  const s = STOCKS.find((x) => x.ticker === ticker);
  if (!s) return 0;
  const b = bucket(now);
  return Math.max(1000, Math.round(s.base * (1 + 0.3 * Math.sin(b / 9 + s.k) + 0.12 * Math.sin(b / 2.3 + s.k * 2))));
};

export function builtNear(plots: Plot[], id: number) {
  const prov = Math.floor(id / 100), x = id % GRID, y = Math.floor((id % 100) / GRID);
  return plots.filter((q) => q.id !== id && q.building && Math.floor(q.id / 100) === prov
    && Math.abs((q.id % GRID) - x) <= 1 && Math.abs(Math.floor((q.id % 100) / GRID) - y) <= 1).length;
}

export const LAND_BASE_PRICE = 1_000_000_000;
export const landPrice = (plots: Plot[], p: Plot) =>
  Math.round(LAND_BASE_PRICE * TERRAINS[p.terrain].mult * (1 + 0.07 * builtNear(plots, p.id)) * marketIndex() * (PROVINCES[Math.floor(p.id / 100)]?.land ?? 1));

export function plotValue(plots: Plot[], p: Plot) {
  let v = landPrice(plots, p);
  if (p.building) for (let l = 1; l <= p.level; l++) v += buildCost(p.building) * l;
  return v;
}

export function rentBase(plots: Plot[], p: Plot) {
  if (!p.owner_id || !p.building) return 0;
  const bonus =
    p.building === "farm" && p.terrain === "river" ? 1.5 :
    p.building === "house" && p.terrain === "river" ? 1.2 :
    p.building === "shop" && p.terrain === "center" ? 1.6 : 1;
  return Math.round(BUILDINGS[p.building].rent * p.level * bonus * (1 + 0.05 * builtNear(plots, p.id)));
}

export function occupancy(plots: Plot[], p: Plot) {
  if (p.building === "farm") return 1;
  return Math.min(1, 0.4 + 0.12 * builtNear(plots, p.id) + (p.terrain === "center" ? 0.3 : 0));
}

export const titleOf = (worth: number) => [...TITLES].reverse().find((t) => worth >= t.min)?.name ?? "Dân thường";

export function vnd(n: number) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  if (a >= 1e6) return `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
  return `${Math.round(n).toLocaleString("vi-VN")} đ`;
}

// Game clock: hour of day 0-24 derived from real time, and a slowly changing weather.
export const gameHour = (now = Date.now()) => ((now / 1000) % DAY_SECONDS) / DAY_SECONDS * 24;
export type Weather = "sun" | "cloud" | "rain";
export const weatherAt = (now = Date.now()): Weather => {
  const day = Math.floor(now / 1000 / DAY_SECONDS);
  const r = Math.abs(Math.sin(day * 12.9898) * 43758.5453) % 1;
  return r < 0.55 ? "sun" : r < 0.8 ? "cloud" : "rain";
};

// Taxes paid to the state treasury (mirrors the SQL functions).
export const TAX = { landBuyFee: 0, landSell: 0, stockSell: 0, winnings: 0.09, vat: 0, dividend: 0.09, corporate: 0.09, wageWithhold: 0.09 };
export const winningsAfterTax = (stake: number, mult: number, dayIncome = 0, newcomer = false) => { const g = Math.round(stake * mult); return g - incrementalTax(dayIncome, g - stake, newcomer); };
export const ROUNDS = { taixiu: { len: 40, bet: 20 }, horse: { len: 90, bet: 60 }, baucua: { len: 40, bet: 20 } } as const;
// Bầu cua: 3 dice with 6 animals; each matching die pays 1x stake on top of the stake back.
export const BAUCUA = [
  { key: "bau", name: "Bầu", icon: "🎃" }, { key: "cua", name: "Cua", icon: "🦀" }, { key: "tom", name: "Tôm", icon: "🦐" },
  { key: "ca", name: "Cá", icon: "🐟" }, { key: "ga", name: "Gà", icon: "🐓" }, { key: "nai", name: "Nai", icon: "🦌" },
] as const;
export function baucuaGross(stake: number, pick: string, faces: readonly string[]) {
  const k = faces.filter((f) => f === pick).length;
  return k > 0 ? stake * (1 + k) : 0;
}
export function taixiuResult(dice: readonly number[]) {
  const s = dice.reduce((a, b) => a + b, 0);
  return dice.every((d) => d === dice[0]) ? "bo3" : s >= 11 ? "tai" : "xiu";
}
export function roundState(game: keyof typeof ROUNDS, now = Date.now()) {
  const { len, bet } = ROUNDS[game]; const e = now / 1000; const round = Math.floor(e / len); const t = e - round * len;
  return { round, betting: t < bet, left: Math.ceil(t < bet ? bet - t : len - t), phaseT: t - bet };
}

export const AUDIT_THRESHOLD = 10_000_000_000;
export const JAIL_GAME_DAYS = 3;
