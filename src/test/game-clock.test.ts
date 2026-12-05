import { describe, expect, it } from 'vitest';
import { DAY_SECONDS, gameHour, SCHOOL_DAY_SECONDS, weatherAt } from '@/lib/game';

describe('One-minute game day', () => {
  it('completes a game day in exactly 60 real seconds', () => {
    expect(DAY_SECONDS).toBe(60);
    expect(gameHour(59_000)).toBeCloseTo(23.6);
    expect(gameHour(60_000)).toBe(0);
    expect(gameHour(62_500)).toBe(1);
  });
  it('keeps weather constant within the same one-minute day', () => {
    expect(weatherAt(0)).toBe('sun');
    expect(weatherAt(59_999)).toBe('sun');
    expect(weatherAt(60_000)).toBe('rain');
  });
  it('keeps school days at twenty real minutes', () => {
    expect(SCHOOL_DAY_SECONDS).toBe(1200);
  });
});
