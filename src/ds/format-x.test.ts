import { describe, expect, it } from 'vitest';
import { badgeValue, multiple } from './format';

describe('a multiple in the thousands', () => {
  it('reads «>999x»: earnings near zero make a P/E of 6,456 that says nothing (CrowdStrike on www, 2026-11-15)', () => {
    const b = (value: number) => badgeValue({ key: 'pe', label: 'P/E', value, text: null, unit: 'x', delta: null, tone: 'flat', range: null, icon: null, hint: '', asOf: '2026-11-13' } as never);
    expect(b(6456.1)).toBe('>999x');
    expect(b(732.4)).toBe('732.4x');
    expect(b(39.7)).toBe('39.7x');
  });
  it('and its distance from the sector reads «>999%»: Ondas\' P/E of 185,548,304,647,664,448 was «+581,510,808,438,781,312.0%» (www, 2026-12-22)', () => {
    const p = (value: number) => badgeValue({ value, text: null, unit: '%' });
    expect([p(5815108084387.813), p(10), p(9.994), p(0.35), p(-0.35)]).toEqual(['>999%', '>999%', '+999.4%', '+35.0%', '-35.0%']);
    expect([multiple(185548304647664450), multiple(1000), multiple(999.4), multiple(45.13)]).toEqual(['>999', '>999', '999.4', '45.1']);
  });
});
