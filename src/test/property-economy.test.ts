import { describe, expect, it } from 'vitest';
import { BUILDINGS, LAND_BASE_PRICE, landPrice, marketIndex, rentBase, setMarketBase, type Plot } from '@/lib/game';
import { PROVINCES } from '@/lib/provinces';

const plot = (overrides: Partial<Plot> = {}): Plot => ({
  id: 0,
  terrain: 'plain',
  owner_id: 'owner',
  building: null,
  level: 1,
  loan_id: null,
  ...overrides,
});

describe('Fivefold property economy', () => {
  it('sets the base land price to one billion before location and market modifiers', () => {
    setMarketBase(1);
    const p = plot();
    expect(LAND_BASE_PRICE).toBe(1_000_000_000);
    expect(landPrice([p], p)).toBe(Math.round(1_000_000_000 * marketIndex() * (PROVINCES[0]?.land ?? 1)));
  });

  it('multiplies every building daily rent by five', () => {
    expect(BUILDINGS.farm.rent).toBe(300_000);
    expect(BUILDINGS.house.rent).toBe(1_750_000);
    expect(BUILDINGS.shop.rent).toBe(3_500_000);
    expect(BUILDINGS.tower.rent).toBe(20_000_000);
    expect(rentBase([plot({ building: 'house' })], plot({ building: 'house' }))).toBe(1_750_000);
  });
});
