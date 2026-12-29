import { describe, expect, it } from 'vitest';
import { BASKET_MIN_COVERAGE, PortfolioBasket, type ClosesFile, type FactsCompany, type FactsFile } from '../../typologies';
import { closesNeeded, computePortfolio, yearLine } from './compute';
import type { StoredPortfolio } from './store';

const co = (ticker: string, o: Partial<FactsCompany> = {}): FactsCompany => ({
  ticker, name: `${ticker} Inc.`, logo: null, sector: 'Technology', close: 100, ret: 0, upside: 0.2, firms: 5,
  consensus: { strongBuy: 1, buy: 3, hold: 1, sell: 0, strongSell: 0 }, pe: 20, nextEarnings: null, sections: { demand: 'pos' }, headline: null, news: [], ...o,
});
const FACTS: FactsFile = {
  v: 1, asOf: '2026-11-06',
  companies: {
    AAA: co('AAA', { close: 100, ret: 0.1, nextEarnings: '2026-11-20', headline: { title: 'Aaa beats', url: 'https://example.com/aaa' } }),
    BBB: co('BBB', { close: 50, ret: -0.05, upside: 0.1, firms: 4 }),
    LATE: co('LATE', { close: 30 }),
    CUT: co('CUT', { close: 40 }),
  },
  funds: { VOO: { name: 'Demo 500 ETF', logo: null, close: 500, ret: 0.01, coverage: 0.9, weights: [['AAA', 0.5], ['BBB', 0.4]] } },
};
// a year of made-up sessions: Mon 2026-03-02 … ; LATE lists on 2026-04-01; CUT's series starts at its break on 2026-04-01
const DATES = ['2026-03-02', '2026-03-03', '2026-03-09', '2026-03-10', '2026-04-01', '2026-11-06'];
const ONE_YEAR: ClosesFile = { v: 1, from: DATES[0]!, to: DATES.at(-1)!, dates: DATES, closes: {
  AAA: [80, 82, 90, 91, 95, 100], BBB: [40, 40, 45, 46, 48, 50], VOO: [400, 401, 450, 455, 480, 500], LATE: [null, null, null, null, 25, 30], CUT: [null, null, null, null, 35, 40],
} };
const YEAR_2025: ClosesFile = { v: 1, from: '2025-01-02', to: '2025-12-31', dates: ['2025-06-02', '2025-12-31'], closes: { AAA: [50, 70] } };
const CLOSES = new Map([['1y', ONE_YEAR], ['2025', YEAR_2025]]);
const pf = (o: Partial<StoredPortfolio>): StoredPortfolio => ({ id: 'p', name: 'Mine', kind: 'portfolio', unit: 'shares', rows: [], ...o });
const r = (v: number, d = 6) => Math.round(v * 10 ** d) / 10 ** d;

describe('a portfolio computed on the page', () => {
  it('weights, value and coverage in each unit', () => {
    const shares = computePortfolio(pf({ rows: [{ t: 'AAA', n: 3, d: null }, { t: 'BBB', n: 4, d: null }] }), FACTS, CLOSES);
    expect(shares.value).toBe(500);
    expect(shares.holdings.map((h) => [h.ticker, h.weight])).toEqual([['AAA', 0.6], ['BBB', 0.4]]);
    expect(shares.coverage).toBe(1);
    expect(computePortfolio(pf({ unit: 'usd', rows: [{ t: 'AAA', n: 1000, d: null }, { t: 'BBB', n: 3000, d: null }] }), FACTS, CLOSES)).toMatchObject({ value: 4000, holdings: [{ ticker: 'BBB', weight: 0.75 }, { ticker: 'AAA', weight: 0.25 }] });
    expect(computePortfolio(pf({ unit: 'pct', rows: [{ t: 'AAA', n: 75, d: null }, { t: 'BBB', n: 25, d: null }] }), FACTS, CLOSES)).toMatchObject({ value: null, holdings: [{ weight: 0.75 }, { weight: 0.25 }] });
    expect(computePortfolio(pf({ unit: 'equal', rows: [{ t: 'AAA', n: null, d: null }, { t: 'BBB', n: null, d: null }] }), FACTS, CLOSES).holdings.map((h) => h.weight)).toEqual([0.5, 0.5]);
  });

  it('a fund is looked through; a company held directly and through a fund is summed; an unknown fund is not covered', () => {
    // AAA: 0.5 directly + 0.5 × 0.5 through VOO; BBB 0.5 × 0.4; VOO's uncovered 0.5 × 0.1
    const b = computePortfolio(pf({ unit: 'usd', rows: [{ t: 'VOO', n: 1000, d: null }, { t: 'AAA', n: 1000, d: null }] }), FACTS, CLOSES);
    expect(b.holdings.find((h) => h.ticker === 'VOO')).toMatchObject({ fund: true, name: 'Demo 500 ETF', weight: 0.5, ret: 0.01 });
    expect(b.coverage).toBe(0.95);
    expect(b.target!.share).toBe(0.95);
    expect(b.uncovered).toEqual([{ name: 'Demo 500 ETF, outside the companies we cover', weight: 0.05 }]);
    // a symbol no longer on the site is not covered, and named first (the largest)
    const g = computePortfolio(pf({ unit: 'usd', rows: [{ t: 'VOO', n: 1000, d: null }, { t: 'AAA', n: 1000, d: null }, { t: 'GONE', n: 500, d: null }] }), FACTS, CLOSES);
    expect(g.coverage).toBe(r(0.4 + 0.2 + 0.16, 4));
    expect(g.uncovered).toEqual([{ name: 'GONE', weight: 0.2 }, { name: 'Demo 500 ETF, outside the companies we cover', weight: r(0.04, 4) }]);
  });

  it("no logo file in the payload: a logo's file names its company, so fetching one would tell the server what the reader holds", () => {
    const logos: FactsFile = { ...FACTS,
      companies: Object.fromEntries(Object.entries(FACTS.companies).map(([t, c]) => [t, { ...c, logo: `/logos/${t.toLowerCase()}.1a2b3c4d.png` }])),
      funds: { VOO: { ...FACTS.funds.VOO!, logo: '/logos/voo.1a2b3c4d.png' } } };
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 5, d: '2026-03-02' }, { t: 'BBB', n: 3, d: null }, { t: 'VOO', n: 1, d: null }] }), logos, CLOSES);
    expect(b.holdings.length).toBe(3);
    expect(JSON.stringify(b)).not.toContain('/logos/');
  });

  it("the logos come from the one sheet every reader loads, cut out on the page: each line's own, never a company's file", () => {
    const named: FactsFile = { ...FACTS, companies: { ...FACTS.companies, AAA: { ...FACTS.companies.AAA!, logo: '/logos/aaa.1a2b3c4d.png' } } };
    const cut = new Map([['AAA', 'data:image/png;base64,QUFB'], ['VOO', 'data:image/png;base64,Vk9P']]);
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 5, d: null }, { t: 'BBB', n: 3, d: null }, { t: 'VOO', n: 1, d: null }] }), named, CLOSES, cut);
    expect(Object.fromEntries(b.holdings.map((h) => [h.ticker, h.logo]))).toEqual({ AAA: 'data:image/png;base64,QUFB', BBB: null, VOO: 'data:image/png;base64,Vk9P' });
    expect(JSON.stringify(b)).not.toContain('/logos/');
    // the same facts with more logos cut: the page shows them, the earlier result is not reused
    const more = computePortfolio(pf({ rows: [{ t: 'BBB', n: 3, d: null }] }), named, CLOSES, new Map([...cut, ['BBB', 'data:image/png;base64,QkJC']]));
    expect(more.holdings[0]!.logo).toBe('data:image/png;base64,QkJC');
  });

  it("a fund whose holdings list is out of date is not looked through, and says why: its old list is not tonight's companies", () => {
    const old: FactsFile = { ...FACTS, funds: { VOO: { ...FACTS.funds.VOO!, coverage: 0, weights: [], old: true } } };
    const b = computePortfolio(pf({ unit: 'usd', rows: [{ t: 'VOO', n: 1000, d: null }, { t: 'AAA', n: 1000, d: null }] }), old, CLOSES);
    expect(b.coverage).toBe(0.5);
    expect(b.uncovered).toEqual([{ name: 'Demo 500 ETF, its holdings list is out of date', weight: 0.5 }]);
    expect(b.holdings.find((h) => h.ticker === 'VOO')).toMatchObject({ fund: true, upside: null });
  });

  it('under 80% no figure, the uncovered named', () => {
    const b = computePortfolio(pf({ unit: 'usd', rows: [{ t: 'AAA', n: 1000, d: null }, { t: 'GONE', n: 1000, d: null }] }), FACTS, CLOSES);
    expect(b.coverage).toBeLessThan(BASKET_MIN_COVERAGE);
    expect(b).toMatchObject({ state: 'low', target: null, consensus: null, pe: null, questions: null, uncovered: [{ name: 'GONE', weight: 0.5 }] });
  });

  it("a line's return since its date; the whole since for dated shares", () => {
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 2, d: '2026-03-02' }, { t: 'AAA', n: 2, d: '2025-06-02' }, { t: 'BBB', n: 10, d: '2026-03-10' }] }), FACTS, CLOSES);
    const aaa = b.holdings.find((h) => h.ticker === 'AAA')!;
    expect(aaa).toMatchObject({ bought: '2025-06-02', noSince: false });
    expect(aaa.since).toBe(r((4 * 100) / (2 * 80 + 2 * 50) - 1, 4)); // the two lots at their own closes
    expect(b.holdings.find((h) => h.ticker === 'BBB')!.since).toBe(r(50 / 46 - 1, 4));
    expect(b.since).toEqual({ from: '2025-06-02', ret: r((4 * 100 + 10 * 50) / (2 * 80 + 2 * 50 + 10 * 46) - 1, 4) });
    expect(computePortfolio(pf({ rows: [{ t: 'AAA', n: 2, d: '2026-03-02' }, { t: 'BBB', n: 1, d: null }] }), FACTS, CLOSES).since).toBeNull();
  });

  it('a date on a holiday, before the first close or before a break', () => {
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 1, d: '2026-03-07' }, { t: 'LATE', n: 1, d: '2026-03-02' }, { t: 'CUT', n: 1, d: '2026-03-03' }] }), FACTS, CLOSES);
    expect(b.holdings.find((h) => h.ticker === 'AAA')!.since).toBe(r(100 / 90 - 1, 4)); // Saturday: Monday's close
    expect(b.holdings.find((h) => h.ticker === 'LATE')).toMatchObject({ since: null, noSince: true });
    expect(b.holdings.find((h) => h.ticker === 'CUT')).toMatchObject({ since: null, noSince: true });
    expect(b.since).toBeNull();
  });

  it('a watchlist: equal weights, no value, no since', () => {
    const b = computePortfolio(pf({ kind: 'watchlist', unit: 'equal', rows: [{ t: 'AAA', n: null, d: null }, { t: 'BBB', n: null, d: null }] }), FACTS, CLOSES);
    expect(b).toMatchObject({ kind: 'watchlist', value: null, since: null, holdings: [{ weight: 0.5, bought: null }, { weight: 0.5, bought: null }] });
  });

  it('the payload passes PortfolioBasket: moves, earnings and headlines included', () => {
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 3, d: '2026-03-02' }, { t: 'BBB', n: 4, d: null }, { t: 'VOO', n: 1, d: null }] }), FACTS, CLOSES);
    expect(PortfolioBasket.safeParse(b).success).toBe(true);
    expect(b.moves.up[0]!.ticker).toBe('AAA');
    expect(b.moves.down[0]!.ticker).toBe('BBB');
    expect(b.earnings).toEqual([{ ticker: 'AAA', name: 'AAA Inc.', logo: null, date: '2026-11-20' }]);
    expect(b.headlines).toEqual([{ ticker: 'AAA', name: 'AAA Inc.', title: 'Aaa beats', url: 'https://example.com/aaa' }]);
  });

  it('the files a portfolio needs: the year file for dates before the last year (and the next for a date at the year end)', () => {
    expect(closesNeeded(pf({ rows: [{ t: 'AAA', n: 1, d: '2025-06-02' }, { t: 'BBB', n: 1, d: '2026-03-10' }, { t: 'AAA', n: 1, d: '2023-12-29' }] }), '2025-11-07'))
      .toEqual(['2023', '2024', '2025']);
    expect(closesNeeded(pf({ kind: 'watchlist', rows: [{ t: 'AAA', n: null, d: null }] }), '2025-11-07')).toEqual([]);
  });
});

describe("the portfolio's year", () => {
  it("with shares, what today's holdings were worth each day (a company not listed yet at its first close); otherwise the weighted return since the first day", () => {
    const s = yearLine(pf({ rows: [{ t: 'AAA', n: 3, d: null }, { t: 'LATE', n: 2, d: null }] }), FACTS, ONE_YEAR)!;
    expect(s.unit).toBe('value');
    expect(s.points.map((p) => p.v)).toEqual([3 * 80 + 2 * 25, 3 * 82 + 2 * 25, 3 * 90 + 2 * 25, 3 * 91 + 2 * 25, 3 * 95 + 2 * 25, 3 * 100 + 2 * 30]);
    expect(s.points.map((p) => p.t)).toEqual(DATES);
    const w = yearLine(pf({ kind: 'watchlist', unit: 'equal', rows: [{ t: 'AAA', n: null, d: null }, { t: 'BBB', n: null, d: null }] }), FACTS, ONE_YEAR)!;
    expect(w.unit).toBe('return');
    expect(w.points[0]!.v).toBe(0);
    expect(w.points.at(-1)!.v).toBe(r(0.5 * (100 / 80 - 1) + 0.5 * (50 / 40 - 1), 4));
    expect(yearLine(pf({ rows: [] }), FACTS, ONE_YEAR)).toBeNull();
  });
});

describe('the target upside without a value', () => {
  it("is the weighted upside to the basis point, as a fund's: never cut to whole percents by a base of 1", () => {
    const b = computePortfolio(pf({ unit: 'pct', rows: [{ t: 'AAA', n: 75, d: null }, { t: 'BBB', n: 25, d: null }] }), FACTS, CLOSES);
    expect(b.target!.upside).toBeCloseTo(0.75 * 0.2 + 0.25 * 0.1, 4); // 0.175, not 0.18
    const f = computePortfolio(pf({ unit: 'pct', rows: [{ t: 'VOO', n: 100, d: null }] }), FACTS, CLOSES);
    expect(f.holdings[0]!.upside).toBe(r((0.5 * 0.2 + 0.4 * 0.1) / 0.9, 4)); // the fund line's own, 0.1556, not 0.16
  });
});

describe('what we do not cover always counts (the 80% floor)', () => {
  it('a holding not on pretickt counts in the total: 60% in a mutual fund leaves 40% covered, and no figure', () => {
    const b = computePortfolio(pf({ unit: 'pct', rows: [{ t: 'VTSAX', n: 60, d: null }, { t: 'AAA', n: 20, d: null }, { t: 'BBB', n: 20, d: null }] }), FACTS, CLOSES);
    expect(b).toMatchObject({ coverage: 0.4, state: 'low', target: null, uncovered: [{ name: 'VTSAX', weight: 0.6 }] });
  });
  it('shares with a holding we cannot price: its value is unknown, so is the coverage; no figure, the holding named', () => {
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 1, d: null }, { t: 'GONE', n: 1000, d: null }] }), FACTS, CLOSES);
    expect(b).toMatchObject({ state: 'low', target: null, consensus: null, uncovered: [{ name: 'GONE', weight: null }] });
  });
  it('percentages under 100: the rest of the portfolio is not covered', () => {
    const b = computePortfolio(pf({ unit: 'pct', rows: [{ t: 'AAA', n: 30, d: null }, { t: 'BBB', n: 30, d: null }] }), FACTS, CLOSES);
    expect(b).toMatchObject({ coverage: 0.6, state: 'low', uncovered: [{ name: 'The rest of your portfolio', weight: 0.4 }], holdings: [{ weight: 0.3 }, { weight: 0.3 }] });
  });
});

describe('the deferred cases of the review (2026-11-08)', () => {
  it('lots: "bought" is the earliest date that has a close, the one the return is read from', () => {
    const b = computePortfolio(pf({ rows: [{ t: 'LATE', n: 1, d: '2026-03-02' }, { t: 'LATE', n: 1, d: '2026-04-01' }] }), FACTS, CLOSES);
    expect(b.holdings[0]).toMatchObject({ bought: '2026-04-01', since: r(30 / 25 - 1, 4), noSince: false });
  });
  it("a date in the week before a company's corporate break has no return: the close after the break is on another basis", () => {
    const facts = { ...FACTS, breaks: { CUT: '2026-04-01' } };
    expect(computePortfolio(pf({ rows: [{ t: 'CUT', n: 1, d: '2026-03-30' }] }), facts, CLOSES).holdings[0]).toMatchObject({ since: null, noSince: true });
    expect(computePortfolio(pf({ rows: [{ t: 'CUT', n: 1, d: '2026-04-01' }] }), facts, CLOSES).holdings[0]!.since).toBe(r(40 / 35 - 1, 4));
  });
  it('purchases before and after a break: the return covers the later ones and the line says so; before a break only, the day is named; none before it, nothing', () => {
    const facts = { ...FACTS, breaks: { CUT: '2026-04-01' } }, of = (...ds: string[]) => computePortfolio(pf({ rows: ds.map((d) => ({ t: 'CUT', n: 1, d })) }), facts, CLOSES).holdings[0]!;
    expect(of('2026-03-03', '2026-04-01')).toMatchObject({ bought: '2026-04-01', since: r(40 / 35 - 1, 4), noSince: false, cut: '2026-04-01', partial: true });
    expect(of('2026-03-03')).toMatchObject({ since: null, noSince: true, cut: '2026-04-01' });
    for (const h of [of('2026-04-01'), of('2026-04-01', '2026-04-01')]) { expect(h.cut).toBeUndefined(); expect(h.partial).toBeUndefined(); }
    // before a first close, with no break: partial, no day of a break
    const late = computePortfolio(pf({ rows: [{ t: 'LATE', n: 1, d: '2026-03-02' }, { t: 'LATE', n: 1, d: '2026-04-01' }] }), FACTS, CLOSES).holdings[0]!;
    expect([late.partial, late.cut]).toEqual([true, undefined]);
  });
  it("a date whose year's file is not loaded yet is no missing close: no return yet, nothing said", () => {
    const b = computePortfolio(pf({ rows: [{ t: 'AAA', n: 1, d: '2024-05-01' }] }), FACTS, CLOSES);
    expect(b.holdings[0]).toMatchObject({ since: null, noSince: false, bought: '2024-05-01' });
  });
  it('earnings ahead: only the companies that weigh at least 1% of the portfolio', () => {
    const facts: FactsFile = { ...FACTS, companies: { ...FACTS.companies, TINY: co('TINY', { nextEarnings: '2026-11-10' }) },
      funds: { VOO: { ...FACTS.funds.VOO!, weights: [['AAA', 0.5], ['BBB', 0.395], ['TINY', 0.005]] } } };
    const b = computePortfolio(pf({ unit: 'pct', rows: [{ t: 'VOO', n: 100, d: null }] }), facts, CLOSES);
    expect(b.earnings.map((e) => e.ticker)).toEqual(['AAA']);
  });
});
