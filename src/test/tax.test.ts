import { describe, it, expect } from 'vitest';
import { progressiveTax, incrementalTax } from '@/lib/tax';
describe('Vietnam real-day profit taxes', () => {
  it('under ten million exempt', () => expect(progressiveTax(9999999)).toBe(0));
  it('first ten million exempt', () => expect(progressiveTax(10000000)).toBe(0));
  it('10 to 50 million marginal 2.5 percent', () => expect(progressiveTax(50000000)).toBe(1000000));
  it('50 to 200 million marginal 5 percent', () => expect(progressiveTax(200000000)).toBe(8500000));
  it('above 200 million marginal 9 percent', () => expect(progressiveTax(210000000)).toBe(9400000));
  it('losses never incur tax', () => expect(incrementalTax(200000000,-1000000)).toBe(0));
  it('newcomers exempt', () => expect(incrementalTax(50000000,10000000,true)).toBe(0));
  it('only realized profit taxed across brackets', () => expect(incrementalTax(9000000,2000000)).toBe(25000));
  it('tax is invariant to splitting a profit into actions', () => expect(incrementalTax(0,15000000)+incrementalTax(15000000,35000000)).toBe(progressiveTax(50000000)));
  it('AI relief cannot increase statutory taxes', () => expect(incrementalTax(50000000,1000000,false,0.8)).toBe(40000));
});