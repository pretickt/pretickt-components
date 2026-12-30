import { describe, expect, it } from 'vitest';
import { rsi, smaLast, supportResistance } from '../indicators';
import { needKey } from '../api';
import { level } from '../ds/format';
import { getTypology } from './index';
import { demoSeries, technicalsDemo, TechnicalsPayload } from './technicals';
import { computeTechnicals, episodesOf, medianPath, ordinary, outcome, rankOfLast, summarize, TECH, TECH_CARDS, TECH_STATES } from './technicals-math';

const T = true, F = false;
const flat = (n: number, f: (i: number) => number) => {
  const dates = Array.from({ length: n }, (_, i) => new Date(Date.UTC(2020, 0, 1) + i * 86_400_000).toISOString().slice(0, 10));
  const closes = dates.map((_, i) => f(i));
  return { dates, closes, highs: closes.map(() => null) };
};

describe('technicals@1: a stock\'s technical cards and what happened the other times', () => {
  it('is registered, keyed by its ticker', () => {
    expect(getTypology('technicals@1')).toBeTruthy();
    expect(needKey({ t: 'technicals@1', params: { ticker: 'NVDA' } })).toBe('technicals@1|{"ticker":"NVDA"}');
  });

  it('the demo parses, every card once in order, each in one of its states', () => {
    const d = technicalsDemo({ ticker: 'NVDA' });
    expect(TechnicalsPayload.safeParse(d).success).toBe(true);
    expect(d.cards.map((c) => c.key)).toEqual([...TECH_CARDS]);
    for (const c of d.cards) expect(TECH_STATES[c.key] as readonly string[]).toContain(c.state);
    expect(TechnicalsPayload.safeParse({ ...d, cards: [] }).success).toBe(true);
  });

  it('an episode is the entry into a state after at least 10 sessions out', () => {
    expect(episodesOf([F, T, T, F, F, F, T, T], 0)).toEqual([1]);
    expect(episodesOf([F, T, ...Array(11).fill(F), T], 0)).toEqual([1, 13]);
    expect(episodesOf([T, T, F, T], 1)).toEqual([]); // in the state before the window: not a new entry
  });

  it('the outcome: the close 21 and 63 sessions later, SPY over the same dates; too recent is null', () => {
    const s = flat(100, (i) => (i < 21 ? 100 : 110));
    const spy = new Map(s.dates.map((d, i) => [d, i < 21 ? 400 : 408]));
    expect(outcome(s, spy, 0)).toEqual({ r: [0.1, 0.1], m: [0.02, 0.02] });
    expect(outcome(s, spy, 90)).toEqual({ r: [null, null], m: [null, null] });
    expect(outcome(s, null, 0).m).toEqual([null, null]);
  });

  it('the counts: higher, the median, the market and net; no market for SPY', () => {
    const e = (r: number, m: number) => ({ r: [r, r] as [number, number], m: [m, m] as [number, number] });
    expect(summarize([e(0.1, 0.02), e(-0.05, 0.01), e(0.2, 0.03)], 0, true)).toEqual({ n: 3, up: 2, med: 0.1, avg: 0.0833, mkt: 0.02, net: 0.08 });
    expect(summarize([e(0.1, 0.02)], 1, false)).toEqual({ n: 1, up: 1, med: 0.1, avg: 0.1, mkt: null, net: null });
  });

  it('today agrees with the hub\'s badges: RSI on 300 closes, the levels on 504, the averages', () => {
    const { s, spy } = demoSeries('NVDA');
    const r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!;
    const card = (k: string) => r.payload.cards.find((c) => c.key === k)!;
    expect(card('rsi').now['rsi']).toBeCloseTo(rsi(s.closes.slice(-300)).at(-1)!, 2);
    const sr = supportResistance(s.closes.slice(-504));
    expect(sr.resistances[0]).toBeTruthy();
    expect(card('resistance').now['level']).toBeCloseTo(sr.resistances[0]!.price, 1);
    expect(card('support').now['level'] ?? null).toBe(sr.supports[0] ? card('support').now['level'] : null);
    expect(card('support').state).toBe(sr.supports[0] ? (sr.supports[0].near ? 'near' : 'far') : 'none');
    expect(card('ma200').now['ma']).toBeCloseTo(smaLast(s.closes, 200)!, 1);
  });

  it('a distance is not rounded twice: 10.045% above the 200-day average prints 10.0%, as the page\'s answer does, not 10.1%', () => {
    const { s, spy } = demoSeries('NVDA'), closes = [...s.closes];
    // the last close that sits 10.045% above an average it is part of: x = 1.10045 * (rest + x) / 200
    const rest = closes.slice(-200, -1).reduce((a, x) => a + x, 0), k = 1.10045 / 200;
    closes[closes.length - 1] = (k * rest) / (1 - k);
    const r = computeTechnicals({ ...s, closes }, { asOf: s.dates.at(-1)!, spy })!;
    const now = (key: string) => r.payload.cards.find((c) => c.key === key)!.now, last = closes.at(-1)!;
    expect(level(now('ma200')['dist'])).toBe('10.0%');
    for (const [key, got, exact] of [['ma200', 'dist', last / smaLast(closes, 200)! - 1], ['mas', 'd20', last / smaLast(closes, 20)! - 1], ['mas', 'd50', last / smaLast(closes, 50)! - 1],
      ['mas', 'd100', last / smaLast(closes, 100)! - 1]] as const) expect(now(key)[got], `${key} ${got}`).toBeCloseTo(exact, 6);
    const sr = supportResistance(closes.slice(-504));
    if (sr.supports[0]) expect(now('support')['dist']).toBeCloseTo(sr.supports[0].distPct / 100, 6);
  });

  it('a level\'s turns by direction add up to its count (fact-check 2026-11-25: MSFT\'s 10 were 7 up and 3 down)', () => {
    const { s, spy } = demoSeries('NVDA');
    const r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!;
    for (const k of ['support', 'resistance']) {
      const n = r.payload.cards.find((c) => c.key === k)!.now;
      if (n['level'] == null) continue;
      expect(n['up']! + n['down']!, k).toBe(n['touches']);
      expect(n['made'], k).toBe(n['up']! > n['down']! ? 1 : n['down']! > n['up']! ? -1 : 0);
    }
  });

  it('the past levels are point in time: changing every later close leaves the earlier states alone', () => {
    const { s, spy } = demoSeries('KO');
    const k = s.closes.length - 300;
    const later = { ...s, closes: s.closes.map((c, i) => (i > k ? c * (1 + ((i * 7) % 13) / 20) : c)) };
    const before = (x: typeof s) => computeTechnicals(x, { asOf: x.dates.at(-1)!, spy })!.pool;
    const a = before(s), b = before(later), early = (eps: { t: string }[]) => eps.filter((e) => e.t <= s.dates[k - TECH.H[1]]!).map((e) => e.t);
    for (const key of ['support:near', 'resistance:near', 'rsi:below30']) expect(early(b[key]!)).toEqual(early(a[key]!));
  });

  it('a year and a half of closes: no 200-day episode before the average exists, no NaN', () => {
    const { s, spy } = demoSeries('NEW', 300);
    const r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!;
    expect(JSON.stringify(r.payload)).not.toContain('NaN');
    const ma200 = r.payload.cards.find((c) => c.key === 'ma200');
    for (const st of ma200?.states ?? []) for (const e of st.episodes) expect(s.dates.indexOf(e.t)).toBeGreaterThanOrEqual(199 + TECH.GAP);
    expect(TechnicalsPayload.safeParse({ ...r.payload, ticker: 'NEW', name: 'New', kind: 'stock', cards: r.payload.cards }).success).toBe(true);
  });

  it('a weekly chart marks every time on its week: each mark is a date of the chart (review: 79% were dropped)', () => {
    const { s, spy } = demoSeries('NVDA');
    const r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!;
    const weekly = new Set(r.payload.weekly.t);
    const marks = r.payload.cards.filter((c) => c.chart.range === 'weekly').flatMap((c) => c.chart.marks);
    expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) expect(weekly.has(m.t), m.t).toBe(true);
  });

  it('MACD: the sessions it has been on its side, today included', () => {
    const { s, spy } = demoSeries('NVDA');
    const c = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!.payload.cards.find((x) => x.key === 'macd')!;
    expect(c.now['ago']).toBeGreaterThanOrEqual(1);
  });

  it('`from`: the past times, the five years and the weekly chart start there; today\'s values read every close (a pinned fund, 2026-12-23)', () => {
    const { s, spy } = demoSeries('NVDA', 1764), asOf = s.dates.at(-1)!;
    const from = s.dates[1300]!, a = computeTechnicals(s, { asOf, spy })!, b = computeTechnicals(s, { asOf, spy, from })!;
    expect(b.payload).toMatchObject({ since: from, fullWindow: false, close: a.payload.close });
    expect(b.payload.cards.map((c) => [c.key, c.state, c.now.level ?? null, c.now.ma ?? null, c.now.rsi ?? null])).toEqual(a.payload.cards.map((c) => [c.key, c.state, c.now.level ?? null, c.now.ma ?? null, c.now.rsi ?? null]));
    for (const [k, eps] of Object.entries(b.pool)) { expect(eps.every((e) => e.t >= from), k).toBe(true); expect(eps.length).toBeLessThanOrEqual(a.pool[k]!.length); }
    expect(Object.values(b.pool).flat().length).toBeGreaterThan(0);
    expect(b.payload.weekly.t[0]! >= from).toBe(true);
    for (const c of b.payload.cards) if (c.chart.range === 'weekly') for (const m of c.chart.marks) expect(b.payload.weekly.t).toContain(m.t);
    expect(TechnicalsPayload.safeParse({ ...b.payload, ticker: 'X', name: 'N', kind: 'etf' }).success).toBe(true);
    // before the window: the window
    expect(computeTechnicals(s, { asOf, spy, from: '1990-01-01' })).toEqual(a);
  });
  it('under a year of closes: nothing', () => {
    const { s, spy } = demoSeries('NEW', 200);
    expect(computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })).toBeNull();
  });

  it('the pool carries each episode\'s path, every 3rd session to 63, for all companies\' median line', () => {
    const { s: x, spy } = demoSeries('NVDA');
    const pool = computeTechnicals(x, { asOf: x.dates.at(-1)!, spy })!.pool;
    const eps = Object.values(pool).flat();
    expect(eps.length).toBeGreaterThan(0);
    for (const e of eps) { expect(e.p).toHaveLength(22); expect(e.p[0]).toBe(0); if (e.r[0] != null) expect(e.p[7]).toBe(e.r[0]); }
    expect(medianPath([[0, 0.1, 0.2], [0, -0.1, null], [0, 0.3, 0.4]])).toEqual([0, 0.1, 0.3]);
  });

  it('a shown state\'s median path ends on the sentence\'s median, over every time (not the last 12 drawn)', () => {
    const d = technicalsDemo({ ticker: 'NVDA' });
    const shown = d.cards.flatMap((c) => c.states).filter((s) => s.paths && s.stock[0].n >= 3);
    expect(shown.length).toBeGreaterThan(0);
    for (const s of shown) { expect(s.medPath![7], s.key).toBe(s.stock[0].med); expect(s.medPath![21], s.key).toBe(s.stock[1].med); }
    expect(shown.some((s) => s.total > s.paths!.length)).toBe(true);
  });

  it('an ordinary day: every session of the window with a month after it, one stock\'s or several one after the other', () => {
    const { s, spy } = demoSeries('NVDA'), r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!, L = s.closes.length;
    const month = Array.from({ length: TECH.WINDOW - 21 }, (_, k) => { const i = L - TECH.WINDOW + k; return s.closes[i + 21]! / s.closes[i]! - 1; });
    expect(r.payload.base[0]).toMatchObject({ n: month.length, up: month.filter((v) => Math.round(v * 1e4) > 0).length, mkt: null, net: null });
    expect(r.payload.base[0].avg).toBeCloseTo(month.reduce((a, v) => a + v, 0) / month.length, 3);
    expect(r.payload.base[1].n).toBe(TECH.WINDOW - 63);
    expect(ordinary([[Float32Array.from([0.1, -0.1]), new Float32Array()], [Float32Array.from([0.3]), new Float32Array()]])).toEqual([{ n: 3, up: 2, med: 0.1, avg: 0.1, mkt: null, net: null }, { n: 0, up: 0, med: null, avg: null, mkt: null, net: null }]);
  });

  it('where today stands among the stock\'s own days: the share under it; nothing under a year of them or without a reading today', () => {
    const v = Array.from({ length: 300 }, (_, i) => i);
    expect(rankOfLast(v, 0)).toEqual({ v: 299, below: 0.9967 });
    expect(rankOfLast([...v.slice(0, -1), -1], 0)).toEqual({ v: -1, below: 0 });
    expect(rankOfLast(v, 100)).toBeNull();
    expect(rankOfLast([...v, null], 0)).toBeNull();
    const { s, spy } = demoSeries('NVDA'), o = { asOf: s.dates.at(-1)!, spy }, r = computeTechnicals(s, o)!;
    expect(Object.keys(r.payload.usual)).toEqual(['rsi', 'ma200', 'high', 'volume']);
    const w = s.volumes!.slice(-20) as number[];
    expect(r.payload.usual['volume']!.v).toBeCloseTo(w.at(-1)! / (w.reduce((a, x) => a + x, 0) / 20), 4);
    expect(computeTechnicals({ ...s, volumes: undefined }, o)!.payload.usual['volume']).toBeUndefined();
  });

  it('the last cross has its day, and a state of today the day its unbroken run began', () => {
    const { s, spy } = demoSeries('NVDA'), r = computeTechnicals(s, { asOf: s.dates.at(-1)!, spy })!.payload, c = r.cards.find((x) => x.key === 'cross')!;
    expect(r.crossed).toBe(s.dates[s.dates.length - 1 - c.now['ago']!]);
    for (const x of r.cards) for (const st of x.states) if (st.began && st.episodes.length) expect(st.began >= st.episodes.at(-1)!.t, `${x.key}:${st.key}`).toBe(true);
    const today = r.cards.flatMap((x) => x.states.filter((st) => st.key === x.state));
    expect(today.some((st) => st.began)).toBe(true);
    // above its 200-day average until yesterday's dip, back today: since today, though the time counted is the same one
    const flatS = flat(600, (i) => (i === 598 ? 90 : i < 300 ? 100 - i / 100 : 100 + i / 100)), a = computeTechnicals(flatS, { asOf: flatS.dates.at(-1)!, spy: null })!.payload.cards.find((x) => x.key === 'ma200')!;
    const above = a.states.find((st) => st.key === 'above')!;
    expect([a.state, above.began]).toEqual(['above', flatS.dates[599]]);
    expect(above.episodes.at(-1)!.t < above.began!).toBe(true);
    expect(r.cards.find((x) => x.key === 'ma200')!.states.find((st) => st.key !== r.cards.find((y) => y.key === 'ma200')!.state)!.began).toBeNull();
  });

  it('the earlier times leave out the one the ticker is in today, however old, and those without a month behind them', () => {
    // above its 200-day average: dips of a few sessions at the given days, each longer than ten sessions out of it
    const series = (dips: [number, number][], n = 900) => flat(n, (i) => (dips.some(([a, b]) => i >= a && i < b) ? 60 : 100 + i / 100));
    const above = (dips: [number, number][]) => { const f = series(dips); return computeTechnicals(f, { asOf: f.dates.at(-1)!, spy: null })!.payload.cards.find((c) => c.key === 'ma200')!.states.find((x) => x.key === 'above')!; };
    // COST: the run of today began long ago, so it has a month behind it and was counted among the earlier ones
    const old = above([[300, 315], [400, 415], [500, 515]]);
    expect([old.total, old.stock[0].n, old.earlier!.n]).toEqual([3, 3, 2]);
    // AAPL: one before today's began less than a month ago: it is an earlier time, but with no month behind it, so it is not in the number
    const late = above([[300, 315], [400, 415], [500, 515], [870, 881], [883, 895]]);
    expect([late.total, late.earlier!.n]).toEqual([5, 3]);
    const out = above([[300, 315], [400, 415], [500, 515], [890, 900]]);
    // not in it today: every time with a month behind it is an earlier one
    expect(out.earlier).toEqual(out.stock[0]);
  });
});
