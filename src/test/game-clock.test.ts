import { describe, expect, it } from 'vitest';
import { DAY_SECONDS, gameHour, SCHOOL_DAY_SECONDS, weatherAt } from '@/lib/game';

describe('Five-minute game day', () => {
  it('completes a game day in exactly 300 real seconds', () => {
    expect(DAY_SECONDS).toBe(300);
    expect(gameHour(299_000)).toBeCloseTo(23.92);
    expect(gameHour(300_000)).toBe(0);
    expect(gameHour(312_500)).toBe(1);
  });
  it('keeps weather constant within the same five-minute day', () => {
    expect(weatherAt(0)).toBe('sun');
    expect(weatherAt(299_999)).toBe('sun');
    expect(weatherAt(300_000)).toBe('rain');
  });
  it('keeps school days at twenty real minutes', () => {
    expect(SCHOOL_DAY_SECONDS).toBe(1200);
  });
});