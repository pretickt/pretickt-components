import { technicalsDemo, type TechCard, type Technicals, type TechCardKey, type TechState, type TechSum } from '../src/typologies';
import { levelChart, middle, PtTechnicals, rowsOf } from './pt-technicals';
import { basics, render, withData } from './_spec';

const demo = technicalsDemo({ ticker: 'NVDA' });
const view = async (d: Technicals | null) => {
  const r = await render(PtTechnicals, { ticker: d?.ticker ?? 'NVDA' }, withData({ 'technicals@1': d }));
  const faq = [...r.el.querySelectorAll('[data-faq]')].map((e) => [e.querySelector('[data-faq-q]')!.textContent!.trim(), e.querySelector('[data-faq-a]')!.textContent!.trim()] as const);
  return { ...r, words: r.el.textContent!.replace(/\s+/g, ' '), today: faq[0]?.[1] ?? '', faq };
};
const sum = (n: number, up: number, med = 0.01, avg = 0.011): TechSum => ({ n, up, med, avg, mkt: null, net: null });
type Part = { state?: string; now?: Record<string, number | null>; states?: Record<string, Partial<TechState>> };
/** The demo with today's figures set, a part an aspect; the states not named keep the demo's, with no time in the last month. */
const make = (parts: Partial<Record<TechCardKey, Part>>, o: Partial<Technicals> = {}): Technicals => ({ ...demo, ...o,
  cards: demo.cards.map((c): TechCard => ({ ...c, state: parts[c.key]?.state ?? c.state, now: { ...c.now, ...parts[c.key]?.now },
    states: c.states.map((s) => ({ ...s, episodes: s.episodes.filter((e) => e.t < '2026-08-01'), began: '2026-05-04', ...parts[c.key]?.states?.[s.key] })) })) });
const calm = { rsi: { v: 53.9, below: 0.6 }, ma200: { v: 0.048, below: 0.5 }, high: { v: -0.106, below: 0.5 }, volume: { v: 0.52, below: 0.1 } };
const EOG = make({
  support: { state: 'near', now: { level: 145.32, dist: -0.021, touches: 7, up: 3, down: 4, flipped: 1 }, states: { near: { held: 4, stock: [sum(8, 4), sum(8, 4)] } } },
  resistance: { state: 'near', now: { level: 152.72, dist: 0.029, touches: 3, up: 0, down: 3, flipped: 0 }, states: { near: { held: 6, stock: [sum(13, 8), sum(13, 8)] } } },
  mas: { state: 'mixed', now: { d50: -0.017, ma50: 150.96 } }, ma200: { state: 'above', now: { dist: 0.048, ma: 141.66 } }, cross: { state: 'golden', now: { ago: 205 } },
  rsi: { state: 'between', now: { rsi: 53.9, was: 42 } }, bollinger: { state: 'inside' }, high: { state: 'off10', now: { high: 165.93, dist: -0.106 } }, macd: { state: 'pos' },
}, { ticker: 'EOG', name: 'EOG Resources, Inc.', close: 148.39, crossed: '2026-03-05', usual: calm, base: [sum(1239, 719, 0.014, 0.016), sum(1197, 700)] });

describe('pt-technicals: what the technicals say today', () => {
  basics(PtTechnicals, { ticker: 'NVDA' });

  it('one paragraph: the levels with their distances, the averages and the last cross with its date, the RSI, the high, the volume', async () => {
    const { today } = await view(EOG);
    expect(today).toContain('EOG Resources EOG closed at $148.39 on Sep 30, 2026, between support at $145.32 (2.1% below) and resistance at $152.72 (2.9% above).');
    expect(today).toContain('It is 1.7% below its 50-day average of $150.96 and 4.8% above its 200-day average of $141.66; the 50-day has been above the 200-day since the golden cross of Mar 5, 2026.');
    expect(today).toContain('Its 14-day RSI is 53.9, neither overbought nor oversold; the price is 10.6% below its 52-week high of $165.93.');
    expect(today).toContain('Volume was 0.5 times its 20-day average.');
    expect(today).toContain('Nothing is unusual for EOG: its RSI, its volume and its distance from the 200-day average are within the range of 95 in 100 of its days in the last five years.');
  });

  it('what is unusual is unusual for this stock, against its own days: the edge of 95 in 100, both ends', async () => {
    const odd = async (u: Partial<typeof calm>, o: Partial<Technicals> = {}) => (await view({ ...EOG, ...o, usual: { ...calm, ...u } })).today;
    expect(await odd({ rsi: { v: 81, below: 0.985 } })).toContain('Unusual for EOG in the last five years: its RSI is higher than on 98% of its days.');
    expect(await odd({ ma200: { v: -0.3, below: 0.01 }, volume: { v: 3.1, below: 0.999 } })).toContain('it is further below its 200-day average than on 99% of its days and its volume is heavier than on 99% of its days.');
    expect(await odd({ rsi: { v: 70, below: 0.97 } })).toContain('Nothing is unusual');
    // near its high is where a rising stock usually is: never called unusual
    expect(await odd({ high: { v: 0, below: 0.999 } })).toContain('Nothing is unusual');
    // thin trading at the end of the year is everyone's
    expect(await odd({ volume: { v: 0.4, below: 0.004 } }, { asOf: '2026-12-29' })).toContain('its volume is lighter than on 99% of its days, in the last days of the year, when trading is usually thin.');
    expect(await odd({ volume: { v: 0.4, below: 0.004 } })).toContain('its volume is lighter than on 99% of its days.');
  });

  it('no level on a side, at the high, and a history too short for the 200-day average', async () => {
    const top = make({ resistance: { state: 'none', now: { level: null, dist: null } }, support: { state: 'far', now: { level: 90, dist: -0.1, touches: 3, up: 3, down: 0, flipped: 0 } }, high: { state: 'near', now: { high: 100, dist: 0 } } }, { close: 100 });
    const t = (await view(top)).today;
    expect(t).toContain('over every price it turned at in the last two years: no resistance above, the nearest support at $90.00 (10.0% below).');
    expect(t).toContain('the price is at its 52-week high of $100.00');
    const young = await view({ ...EOG, fullWindow: false, since: '2025-08-01', crossed: null, cards: EOG.cards.filter((c) => c.key !== 'ma200' && c.key !== 'cross') });
    expect(young.today).toContain('It is 1.7% below its 50-day average of $150.96.');
    expect(young.words).toContain('since Aug 1, 2025');
    expect(young.words).not.toContain('last five years');
    expect(young.words).not.toMatch(/null|undefined|NaN/);
  });

  it('a row stored before 1.3 (no ranks, no ordinary day, no cross date): the paragraph without them, the cross from its sessions', async () => {
    const strip = (s: TechSum): TechSum => { const { avg: _a, ...rest } = s; return rest; };
    const { usual: _u, base: _b, allBase: _ab, crossed: _c, ...rest } = EOG;
    const old = { ...rest, cards: EOG.cards.map((c) => ({ ...c, states: c.states.map((s) => { const { began: _g, ...x } = s; return { ...x, stock: [strip(s.stock[0]), strip(s.stock[1])] as [TechSum, TechSum] }; }) })) } as Technicals;
    const { today, words } = await view(old);
    expect(today).toContain(`since the golden cross of`);
    expect(today).not.toContain('nusual');
    expect(today).not.toContain('Volume');
    expect(words).not.toContain('ordinary day');
    expect(words).not.toMatch(/null|undefined|NaN/);
  });

  it('the states of today, and those that began within a month and are over; one an aspect, never the others', async () => {
    expect(rowsOf(EOG).map((r) => r.key)).toEqual(['support:near', 'resistance:near', 'ma200:above', 'cross:golden', 'macd:pos', 'high:off10']);
    const e = { t: demo.daily.t.at(-10)!, r: [null, null] as [null, null], m: [null, null] as [null, null], held: null };
    const lately = make({ rsi: { state: 'between', states: { below30: { episodes: [e] } } } });
    expect(rowsOf(lately)[0]).toMatchObject({ key: 'rsi:below30', when: expect.stringMatching(/^on .*, over now$/) });
    const old = make({ rsi: { state: 'between', states: { below30: { episodes: [{ ...e, t: demo.daily.t.at(-30)! }] } } } });
    expect(rowsOf(old).map((r) => r.key)).not.toContain('rsi:below30');
  });

  it('under ten times of its own: too few to say, no share; the ordinary day and all the companies beside it', async () => {
    const { el } = await view(EOG), cells = [...el.querySelectorAll('tbody tr')].map((r) => [...r.children].map((c) => c.textContent!.trim()));
    expect(cells[0]).toEqual(['Any ordinary day', '58% highermiddle +1.4%', '55% highermiddle +1.1%']);
    expect(cells[1]![1]).toBe('8 times before: too few to say');
    expect(cells[2]![1]).toBe('8 of 13 highermiddle +1.0%');
    expect(cells[2]![2]).toMatch(/^\d+% highermiddle/);
  });

  it('the middle and the average, both when they disagree', () => {
    expect(middle(sum(20, 9, -0.004, 0.012))).toBe('middle -0.4%, average +1.2%');
    expect(middle(sum(20, 9, 0.004, 0.012))).toBe('middle +0.4%, average +1.2%');
    expect(middle(sum(20, 9, 0.01, 0.012))).toBe('middle +1.0%');
    expect(middle({ ...sum(20, 9), avg: undefined })).toBe('middle +1.0%');
  });

  it('the sentence over the table: nothing apart, one apart with what chance does, or too few', async () => {
    const with13 = (up: number, others: TechSum = sum(4, 2)) => ({ ...EOG, cards: EOG.cards.map((c) => ({ ...c, states: c.states.map((s) => ({ ...s, stock: [c.key === 'resistance' ? sum(13, up) : others, others] as [TechSum, TechSum] })) })) });
    expect((await view(with13(8))).words).toContain('EOG was higher a month after an ordinary day 58% of the time. The one state below with 10 earlier times or more is no further from that than chance explains.');
    expect((await view(with13(2))).words).toContain('The 13 times it came within 5% under a resistance, EOG was higher a month later 2 times (15%), against 58% after an ordinary day. Chance alone gives a gap this wide about once in 20 tries, and this table makes 1.');
    const few = make({}, { base: EOG.base });
    expect((await view({ ...few, cards: few.cards.map((c) => ({ ...c, states: c.states.map((s) => ({ ...s, stock: [sum(3, 3), sum(3, 3)] as [TechSum, TechSum] })) })) })).words).toContain('too few to say anything from its own past');
  });

  it('the questions: only this stock\'s answers, each once', async () => {
    const { faq } = await view({ ...EOG, cards: EOG.cards.map((c) => (c.key !== 'rsi' ? c : { ...c, states: c.states.map((s) => ({ ...s, total: s.key === 'below30' ? 1 : 12, episodes: [{ ...s.episodes[0]!, t: s.key === 'below30' ? '2025-04-08' : '2026-03-02' }] })) })) });
    expect(faq.map((f) => f[0])).toEqual(['What do EOG\'s technicals say today?', 'Is EOG overbought or oversold?', 'How strong are EOG\'s support and resistance?']);
    expect(faq[1]![1]).toBe('Neither, with an RSI of 53.9: in the last five years it last went over 70 on Mar 2, 2026 (12 times in all) and last went under 30 on Apr 8, 2025 (1 time in all).');
    expect(faq[2]![1]).toBe('At $145.32, the support, the price turned 7 times (3 up, 4 down) in the last two years; it was a resistance until the price rose through it. At $152.72, the resistance, the price turned down 3 times in the last two years. ' +
      'A resistance held for a month 6 of the 13 times EOG came within 5% of it in the last five years, counting as broken a close more than 3% beyond it.');
  });

  it('the chart: both levels on it, their labels apart, the closes they are made of', () => {
    const g = levelChart(demo)!, n = demo.cards.filter((c) => (c.key === 'support' || c.key === 'resistance') && c.chart.levels.length).length;
    expect(g.levels).toHaveLength(n);
    const near = levelChart({ ...demo, cards: demo.cards.map((c) => (c.key !== 'support' && c.key !== 'resistance' ? c : { ...c, chart: { ...c.chart, levels: [{ k: c.key, v: c.key === 'support' ? 50 : 50.5 }] } })) })!;
    expect(Number(near.labs[1]!.y) - Number(near.labs[0]!.y)).toBeGreaterThanOrEqual(16.9);
    for (const e of near.ends) for (const l of near.labs) expect(Math.abs(Number(e.y) - Number(l.y))).toBeGreaterThanOrEqual(16.9);
    expect(near.lines).toHaveLength(2);
  });

  it('a company with two listed classes is named with its ticker; never a word of advice or a forecast', async () => {
    expect((await view({ ...EOG, ticker: 'FOX', name: 'Fox Corporation' })).today).toMatch(/^Fox FOX closed/);
    for (const d of [EOG, demo]) expect((await view(d)).words.toLowerCase()).not.toMatch(/buy|sell|bullish|bearish|forecast|predict|signal(?! line)/);
  });
});
