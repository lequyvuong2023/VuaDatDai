import { describe, expect, it } from 'vitest';
import { homeLayout, nearbyHomes, plazaFeatureAt, portalAt, WORLD_ZONES } from '@/lib/world';
import type { Plot } from '@/lib/game';

describe('Shared three-zone world', () => {
  const plots: Plot[] = Array.from({length:3400},(_,id) => ({id,owner_id:id<402?`owner-${id%12}`:null,terrain:'plain',building:id<388?'house':null,level:3,loan_id:id===5?'mortgage':null}));
  it('contains exactly the three approved zones', () => {
    expect(WORLD_ZONES.map(z=>z.id)).toEqual(['plaza','home','lake']);
  });
  it('keeps all 402 owned assets and hides unowned land without mutating it', () => {
    const before = structuredClone(plots);
    const layout = homeLayout(plots);
    expect(layout).toHaveLength(402);
    expect(layout.map(h=>h.plot.id).sort((a,b)=>a-b)).toEqual(Array.from({length:402},(_,id)=>id));
    expect(layout.filter(h=>h.plot.building)).toHaveLength(388);
    expect(layout.find(h=>h.plot.id===5)?.plot.loan_id).toBe('mortgage');
    expect(plots).toEqual(before);
  });
  it('uses unique addresses and only draws nearby homes', () => {
    const layout = homeLayout(plots);
    expect(new Set(layout.map(h=>`${h.x},${h.z}`)).size).toBe(402);
    expect(nearbyHomes(layout,0,6).length).toBeLessThanOrEqual(24);
    expect(nearbyHomes(layout,0,6).every(h=>Math.hypot(h.x,h.z-6)<14)).toBe(true);
  });
  it('walks through the same portals in both directions', () => {
    expect(portalAt('plaza',10,4)).toBe('home');
    expect(portalAt('plaza',-10,4)).toBe('lake');
    expect(portalAt('home',0,-4)).toBe('plaza');
    expect(portalAt('lake',-5,-4)).toBe('plaza');
    expect(portalAt('plaza',0,3)).toBeNull();
  });
  it('connects real venue doorsteps to their existing features', () => {
    expect(plazaFeatureAt(0,8.8)).toBe('arcade');
    expect(plazaFeatureAt(-5.6,7)).toBe('farm');
    expect(plazaFeatureAt(-7.5,-4.1)).toBe('bank');
    expect(plazaFeatureAt(7.5,-4.1)).toBe('social');
    expect(plazaFeatureAt(0,-6.8)).toBe('wardrobe');
    expect(plazaFeatureAt(0,0)).toBeNull();
  });
});