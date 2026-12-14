import type { Plot } from './game';

export type WorldZone = 'plaza' | 'home' | 'lake';
export const WORLD_ZONES: { id: WorldZone; name: string; icon: string }[] = [
  { id: 'plaza', name: 'Quảng trường', icon: '⛲' },
  { id: 'home', name: 'Khu dân cư', icon: '🏘️' },
  { id: 'lake', name: 'Bờ hồ & cắm trại', icon: '🎣' },
];
export const zoneName = (zone: string | undefined) => WORLD_ZONES.find(z => z.id === zone)?.name ?? 'Quảng trường';
export function worldZone(zone: unknown): WorldZone {
  return zone === 'home' || zone === 'lake' ? zone : 'plaza';
}
export function homeLayout(plots: readonly Plot[]) {
  // Economic ids remain unchanged. Only display positions are compacted.
  return plots.filter(p => p.owner_id !== null).slice().sort((a,b) =>
    (a.owner_id ?? '').localeCompare(b.owner_id ?? '') || a.id - b.id
  ).map((plot, index) => ({ plot, x: (index % 8 - 3.5) * 3.6, z: 6 + Math.floor(index / 8) * 3.6 }));
}
export function nearbyHomes<T extends { x: number; z: number }>(homes: readonly T[], x: number, z: number) {
  return homes.filter(p => Math.hypot(p.x-x,p.z-z) < 14)
    .sort((a,b) => Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,24);
}
export const PORTALS: Record<WorldZone, { to: WorldZone; x: number; z: number }[]> = {
  plaza: [{ to: 'home', x: 10, z: 4 }, { to: 'lake', x: -10, z: 4 }],
  home: [{ to: 'plaza', x: 0, z: -4 }],
  lake: [{ to: 'plaza', x: -5, z: -4 }],
};
export function portalAt(zone: WorldZone, x: number, z: number) {
  return PORTALS[zone].find(p => Math.hypot(p.x-x,p.z-z) < 1)?.to ?? null;
}

export type PlazaFeature = 'arcade' | 'farm' | 'bank' | 'social' | 'wardrobe';
export const PLAZA_ENTRANCES: { feature: PlazaFeature; x: number; z: number }[] = [
  { feature: 'arcade', x: 0, z: 8.8 },
  { feature: 'farm', x: -5.6, z: 7 },
  { feature: 'bank', x: -7.5, z: -4.1 },
  { feature: 'social', x: 7.5, z: -4.1 },
  { feature: 'wardrobe', x: 0, z: -6.8 },
];
export function plazaFeatureAt(x: number, z: number) {
  return PLAZA_ENTRANCES.find(p => Math.hypot(p.x-x,p.z-z) < 0.85)?.feature ?? null;
}
