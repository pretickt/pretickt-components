import { demoFor, INSIDER_LIST, statsDemo, type Stats, type Analysts, type Basket, type Events, type Fundamentals, type Insider, type MetricItem, type Screen, type ScreenRow, type SectorBasket } from '../src/typologies';
import { plainName, PtAnswer } from './pt-answer';
import { PtCalendar } from './pt-calendar';
import { basics, render, withData } from './_spec';

const ASOF = '2026-10-16';
const analysts = (o: Partial<Analysts> = {}): Analysts => ({ asOf: ASOF, price: 182.16, summary: { low: 150, mean: 215.4, median: 210, high: 275, n: 41 },
  consensus: null, history: [], targets: [], accuracy: [], ...o });
const consensus = (text: string | null): MetricItem[] => [
  { key: 'pt_upside', label: 'Target upside', value: 0.182, text: null, unit: '%', delta: null, tone: 'pos', range: null, icon: null, hint: '', asOf: ASOF },
  { key: 'consensus', label: 'Consensus', value: 64, text, unit: '', delta: null, tone: 'pos', range: null, icon: null, hint: '', asOf: ASOF }];
const row = (ticker: string, name: string, o: Partial<ScreenRow> = {}): ScreenRow => ({ ticker, name, sector: 'Technology', logo: null, close: 100, chg1d: 0,
  offHigh: -0.1, pe: 20, ptUpside: 0.1, marketCap: 1e11, insiderNet: 0, volumeRatio: 1, spark: [], self: false, ...o });
const screen = (rows: ScreenRow[]): Screen => ({ asOf: ASOF, rows });
const text = async (inputs: Record<string, unknown>, answers: Record<string, unknown>) =>
  (await render(PtAnswer, inputs, withData(answers))).el.querySelector('.pt-answer')?.textContent ?? '';

describe('pt-answer', () => {
  basics(PtAnswer, { topic: 'price-target', ticker: 'NVDA' });
  basics(PtAnswer, { topic: 'list', list: 'biggest_gainers' });
  basics(PtAnswer, { topic: 'earnings', month: '2026-10' });
  basics(PtAnswer, { topic: 'earnings', start: '2026-10-19' });
  basics(PtAnswer, { topic: 'earnings-day', start: '2026-10-22' });
  basics(PtAnswer, { topic: 'earnings-date', ticker: 'NVDA' });
  basics(PtAnswer, { topic: 'dividend', ticker: 'NVDA' });
  basics(PtAnswer, { topic: 'history', ticker: 'NVDA' });
  basics(PtAnswer, { topic: 'stock-split', ticker: 'NVDA' });

  it('names companies as people search them', () => {
    expect(['NVIDIA Corporation', 'Eli Lilly and Company', 'The Coca-Cola Company', 'Merck & Co., Inc.', 'Alphabet Inc. Class A'].map(plainName))
      .toEqual(['Nvidia', 'Eli Lilly', 'Coca-Cola', 'Merck', 'Alphabet']);
  });
  it('forecast (the hub): the average 12-month target against the last close, its range, the rating consensus; the company by its common name', async () => {
    expect(await text({ topic: 'forecast', ticker: 'NVDA' }, { 'analysts@1': analysts(), 'metric@1': consensus('Buy') })).toBe(
      'The average 12-month analyst price target for Nvidia NVDA is $215.40, 18.2% above the last close of $182.16 on Oct 16, 2026; targets range from ' +
      '$150.00 to $275.00. Rating consensus: Buy.');
  });
  it('price target: how many firms, the average against the close, the range and the median; below the close when it is', async () => {
    expect(await text({ topic: 'price-target', ticker: 'NVDA' }, { 'analysts@1': analysts({ price: 230 }), 'metric@1': consensus(null) })).toBe(
      'The average price target of the 41 analyst firms that published one in the last 12 months is $215.40 for Nvidia NVDA, 6.3% below the last close of ' +
      '$230.00 on Oct 16, 2026. Targets range from $150.00 to $275.00, with a median of $210.00.');
  });
  it("technicals (the hub's Technicals, round 16: \"<ticker> 200 day moving average\" is searched): the close against its 200- and 50-day averages and its 52-week range", async () => {
    // 252 sessions: 200 at $100, 48 at $110, then $120; highs and lows a dollar either side, one high of $130
    const points = Array.from({ length: 252 }, (_, i) => {
      const c = i < 200 ? 100 : i < 250 ? 110 : 120;
      return { t: i === 251 ? '2026-10-16' : '2026-01-02', o: c, h: i === 100 ? 130 : c + 1, l: c - 1, c, v: 1e6 };
    });
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points }], 'metric@1': [] })).toBe(
      'Nvidia NVDA closed at $120.00 on Oct 16, 2026, 16.8% above its 200-day moving average of $102.70 and 8.7% above its 50-day moving average of ' +
      '$110.40. It is 7.7% below its 52-week high of $130.00; its 52-week low is $99.00.');
    // the 52-week range the company card shows beside it (traded highs and lows; the series' are adjusted for dividends)
    const card: MetricItem[] = [{ key: 'range_52w', label: '52w range', value: 120, text: null, unit: '$', delta: null, tone: 'flat',
      range: { lo: 98.5, hi: 131.25, marks: [] }, icon: null, hint: '', asOf: ASOF }];
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points }], 'metric@1': card })).toBe(
      'Nvidia NVDA closed at $120.00 on Oct 16, 2026, 16.8% above its 200-day moving average of $102.70 and 8.7% above its 50-day moving average of ' +
      '$110.40. It is 8.6% below its 52-week high of $131.25; its 52-week low is $98.50.');
    // the technicals page's figures beside them (2026-11-17): the RSI and how far the nearest support and resistance are, as the badges
    const m = (key: string, value: number): MetricItem => ({ key, label: key, value, text: null, unit: '%', delta: null, tone: 'flat', range: null, icon: null, hint: '', asOf: ASOF });
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points }], 'metric@1': [...card, m('rsi14', 23.4), m('support', -0.028), m('resistance', 0.163)] })).toBe(
      'Nvidia NVDA closed at $120.00 on Oct 16, 2026, 16.8% above its 200-day moving average of $102.70 and 8.7% above its 50-day moving average of ' +
      '$110.40. It is 8.6% below its 52-week high of $131.25; its 52-week low is $98.50. Its 14-day RSI is 23; its nearest support is 2.8% below the price and its nearest resistance 16.3% above.');
    // no support under the price: the resistance's own clause is whole (SK hynix on www, 2026-12-25: «its nearest resistance 9.3% above»)
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points }], 'metric@1': [...card, m('rsi14', 47), m('resistance', 0.093)] }))
      .toMatch(/ Its 14-day RSI is 47; its nearest resistance is 9\.3% above the price\.$/);
    // a young listing: the 50-day average and its range so far
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points: points.slice(-60) }], 'metric@1': [] })).toBe(
      'Nvidia NVDA closed at $120.00 on Oct 16, 2026, 8.7% above its 50-day moving average of $110.40. It is 0.8% below its high since ' +
      'Jan 2, 2026 of $121.00; its low since then is $99.00.');
    // too few sessions for an average: the answer says so, never «Data not available» (Corteva after its separation, www 2026-11-15)
    expect(await text({ topic: 'technicals', ticker: 'NVDA' }, { 'price-series@1': [{ ticker: 'NVDA', points: points.slice(-30) }], 'metric@1': [] })).toBe(
      'Nvidia NVDA closed at $120.00 on Oct 16, 2026. Its price history here has 30 sessions: too few for its moving averages, which need 50.');
  });

  it('the round-16 lists say who leads them with the number they rank by', async () => {
    const rows = [row('NVDA', 'NVIDIA Corporation', { rating: { dir: 'up', firm: 'Firm A', date: '2026-10-15' }, cross: '2026-10-14', pe: 8.2, fscore: 9,
      volumeRatio: 4.1 }), row('AMD', 'Advanced Micro Devices, Inc.', { rating: { dir: 'down', firm: 'Firm B', date: '2026-10-16' }, cross: '2026-10-09',
      pe: 9.5, fscore: 8, volumeRatio: 3.2 })];
    const said = (list: string) => text({ topic: 'list', list }, { 'screen@1': screen(rows) });
    expect(await said('upgrades_downgrades')).toBe('The latest analyst upgrades and downgrades in the week to Oct 16, 2026: Nvidia NVDA upgraded by Firm A ' +
      'and AMD downgraded by Firm B.');
    expect(await said('golden_cross')).toBe('Stocks whose 50-day average crossed above their 200-day lately (a golden cross), as of Oct 16, 2026: Nvidia NVDA ' +
      '(Oct 14, 2026) and AMD (Oct 9, 2026).');
    expect(await said('death_cross')).toContain('crossed below their 200-day lately (a death cross)');
    expect(await said('low_pe')).toBe('The profitable stocks with the lowest P/E ratios on Oct 16, 2026: Nvidia NVDA 8.2 and AMD 9.5.');
    expect(await said('piotroski')).toBe('The largest companies with a Piotroski F-score of 8 or 9 on Oct 16, 2026: Nvidia NVDA (9 of 9) and AMD (8 of 9).');
    expect(await said('unusual_volume')).toBe('The stocks trading furthest above their usual volume on Oct 16, 2026: Nvidia NVDA 4.1× and AMD 3.2×.');
  });

  it('a list with one stock on it speaks of one: Figma alone near its 52-week low, MP Materials alone at twice its volume (www, 2026-12-25)', async () => {
    const said = (list: string, more: Partial<ScreenRow> = {}) => text({ topic: 'list', list }, { 'screen@1': screen([row('FIG', 'Figma, Inc.', more)]) });
    expect(await said('52w_low')).toBe('Only one stock closed near its 52-week low on Oct 16, 2026: Figma FIG.');
    expect(await said('52w_high')).toBe('Only one stock closed near its 52-week high on Oct 16, 2026: Figma FIG.');
    expect(await said('unusual_volume', { volumeRatio: 2.04 })).toBe('Only one stock traded at least twice its usual volume on Oct 16, 2026: Figma FIG 2.0×.');
    expect(await said('golden_cross', { cross: '2026-10-14' })).toBe('Only one stock had a golden cross in the two weeks to Oct 16, 2026: Figma FIG (Oct 14, 2026).');
    expect(await said('death_cross', { cross: '2026-10-14' })).toBe('Only one stock had a death cross in the two weeks to Oct 16, 2026: Figma FIG (Oct 14, 2026).');
    expect(await text({ topic: 'list', list: '52w_low' }, { 'screen@1': screen([]) })).toBe('No stock is near its 52-week low on Oct 16, 2026.');
  });

  it('no target in a year is an answer too, not a missing page', async () => {
    expect(await text({ topic: 'price-target', ticker: 'XYZ' }, { 'analysts@1': analysts({ summary: null }), 'metric@1': consensus('Hold') }))
      .toBe('No analyst published a price target for XYZ Demo XYZ in the last 12 months. Rating consensus: Hold.');
  });
  it('peers: the closest of them, the company\'s rank by market cap and its P/E against the peers\' median', async () => {
    const rows = [row('AVGO', 'Broadcom Inc.', { marketCap: 1.6e12, pe: 30 }), row('NVDA', 'NVIDIA Corporation', { marketCap: 4.4e12, pe: 45.2, self: true }),
      row('AMD', 'Advanced Micro Devices, Inc.', { marketCap: 3e11, pe: 80 }), row('QCOM', 'QUALCOMM Incorporated', { marketCap: 1.8e11, pe: 15 }),
      row('INTC', 'Intel Corporation', { marketCap: 1e11, pe: null })].sort((a, b) => b.marketCap! - a.marketCap!);
    expect(await text({ topic: 'peers', ticker: 'NVDA' }, { 'screen@1': screen(rows) })).toBe(
      'The peers of Nvidia NVDA by industry and size include Broadcom AVGO, AMD and Qualcomm QCOM. Among these 5 companies Nvidia NVDA ranks ' +
      '1st by market cap ($4.4T); its P/E of 45.2 compares with a median of 30.0 for its peers.');
    // the closest are asked for apart (limit 4): the largest of the twelve can be the furthest (Uber named Accenture and Western Digital, not Lyft)
    const asked = async (t: string, p: unknown) => (t !== 'screen@1' ? null : screen((p as { limit: number }).limit === 4 ? rows.filter((r) => r.ticker !== 'AVGO') : rows));
    const both = await render(PtAnswer, { topic: 'peers', ticker: 'NVDA' }, asked);
    expect(both.el.textContent).toMatch(/include AMD, Qualcomm\s*QCOM and Intel\s*INTC\. Among these 5 companies/);
    // earnings near zero make a multiple in the thousands that says nothing (Ondas, www, 2026-12-22)
    for (const [pe, said] of [[185548304647664450, 'over 999'], [999.96, 'over 999'], [999.4, '999.4']] as const) {
      const near = rows.map((r) => (r.self ? { ...r, pe } : r));
      expect(await text({ topic: 'peers', ticker: 'NVDA' }, { 'screen@1': screen(near) })).toContain(`; its P/E of ${said} compares with a median of 30.0 for its peers.`);
    }
  });
  it('financials: the latest quarter\'s revenue and its growth over a year, then EPS, free cash flow and net margin', async () => {
    const q = (period: string, fiscal: string, revenue: number) => ({ period, fiscal, revenue, eps: 1.05, fcf: 13.45e9, grossMargin: 0.72, operatingMargin: 0.6,
      netMargin: 0.565, pe: 45, shares: 2.4e10 });
    const f: Fundamentals = { asOf: ASOF, periods: [q('2025-07-27', 'Q2 FY26', 30e9), q('2025-10-26', 'Q3 FY26', 35e9), q('2026-01-25', 'Q4 FY26', 39e9),
      q('2026-04-26', 'Q1 FY27', 44e9), q('2026-07-26', 'Q2 FY27', 46.8e9)] };
    expect(await text({ topic: 'financials', ticker: 'NVDA' }, { 'fundamentals@1': f })).toBe(
      'Nvidia NVDA reported revenue of $46.8B for the quarter ended Jul 26, 2026 (Q2 FY27), up 56.0% from a year earlier. It posted diluted GAAP EPS of $1.05, ' +
      'free cash flow of $13.45B and a net margin of 56.5%.');
    // a business sold between the two quarters (`seam`: the first one without it): the quarter's own figures, no change
    for (const seam of ['2026-07-26', '2025-10-26']) expect(await text({ topic: 'financials', ticker: 'NVDA', seam }, { 'fundamentals@1': f }), seam).toMatch(/^Nvidia NVDA reported revenue of \$46\.8B for the quarter ended Jul 26, 2026 \(Q2 FY27\)\. It posted/);
    for (const seam of ['2025-07-27', '2026-10-25', null]) expect(await text({ topic: 'financials', ticker: 'NVDA', seam }, { 'fundamentals@1': f }), String(seam)).toContain('up 56.0% from a year earlier');
  });
  it('financials of a company reporting half-years in euros: its currency, the half-year, growth over two reports', async () => {
    const h = (period: string, fiscal: string, revenue: number) => ({ period, fiscal, revenue, eps: 2.17, fcf: 1.1e9, grossMargin: 0.36, operatingMargin: 0.14,
      netMargin: 0.09, pe: 22, shares: 4.46e8 });
    const f: Fundamentals = { asOf: ASOF, currency: 'EUR', periodsPerYear: 2, periods: [h('2025-06-27', 'H1 FY2025', 10.27e9), h('2025-12-31', 'H2 FY2025', 10.63e9),
      h('2026-06-30', 'H1 FY2026', 10.72e9)] };
    const ccep = { ticker: 'CCEP', name: 'Coca-Cola Europacific Partners PLC', sector: 'Consumer Defensive', industry: 'Beverages', logo: null };
    expect(await text({ topic: 'financials', ticker: 'CCEP' }, { 'fundamentals@1': f, 'company@1': ccep })).toBe(
      'Coca-Cola Europacific Partners CCEP reported revenue of €10.72B for the half-year ended Jun 30, 2026 (H1 FY2026), up 4.4% from a year earlier. It posted diluted GAAP EPS of €2.17, ' +
      'free cash flow of €1.1B and a net margin of 9.0%.');
  });
  it('insiders: purchases and sales over the year, then the latest trade', async () => {
    const i = (date: string, name: string, title: string | null, type: 'buy' | 'sell' | 'other', shares: number, price: number) =>
      ({ date, filingDate: date, name, title, type, shares, price, value: shares * price });
    const ins: Insider = { asOf: ASOF, items: [i('2026-10-10', 'Huang Jen Hsun', 'CEO', 'sell', 75000, 180.1), i('2026-09-01', 'Kress Colette', 'CFO', 'other', 500, 0),
      i('2026-06-02', 'Huang Jen Hsun', 'CEO', 'sell', 100000, 140)] };
    expect(await text({ topic: 'insiders', ticker: 'NVDA' }, { 'insider@1': ins })).toBe(
      'In the last 12 months Nvidia NVDA insiders reported no purchases and 2 sales worth $27.51M on SEC Form 4. The latest: ' +
      'Huang Jen Hsun (CEO) sold 75,000 shares at $180.10 on Oct 10, 2026.');
    expect(await text({ topic: 'insiders', ticker: 'KO' }, { 'insider@1': { asOf: ASOF, items: [] } })).toBe(
      'No purchase or sale of Coca-Cola KO stock by its officers and directors was reported in the last 12 months.');
    // a list that stops at its longest: from its first day, never «12 months»
    const full = (type: 'buy' | 'other'): Insider => ({ asOf: ASOF, items: Array.from({ length: INSIDER_LIST }, (_, k) => i(k < 100 ? '2026-10-10' : '2026-03-02', 'Jane Doe', null, k ? 'other' : type, 100, 10)) });
    expect(await text({ topic: 'insiders', ticker: 'KO' }, { 'insider@1': full('buy') })).toBe(
      'Since Mar 2, 2026 Coca-Cola KO insiders reported 1 purchase worth $1K and no sales on SEC Form 4. The latest: Jane Doe bought 100 shares at $10.00 on Oct 10, 2026.');
    expect(await text({ topic: 'insiders', ticker: 'KO' }, { 'insider@1': full('other') })).toBe(
      'No purchase or sale of Coca-Cola KO stock by its officers and directors has been reported since Mar 2, 2026.');
    // no Form 4 on record at all is another fact than a quiet year (ASML, Shopify and five more on www, 2026-11-15)
    expect(await text({ topic: 'insiders', ticker: 'KO' }, { 'insider@1': { asOf: ASOF, items: [], filed: false } })).toBe(
      'No SEC Form 4 filing by the officers and directors of Coca-Cola KO is on record here, so their trades are not known.');
  });
  it('lists: the top three with the number the list ranks by, in the sector when the page has one; an empty list says so', async () => {
    const losers = screen([row('INTC', 'Intel Corporation', { chg1d: -0.081 }), row('MRNA', 'Moderna, Inc.', { chg1d: -0.06 }), row('F', 'Ford Motor Company', { chg1d: -0.052 })]);
    expect(await text({ topic: 'list', list: 'biggest_losers' }, { 'screen@1': losers })).toBe(
      'The biggest losers on Oct 16, 2026: Intel INTC -8.1%, Moderna MRNA -6.0% and Ford F -5.2%.');
    const largest = screen([row('AAPL', 'Apple Inc.', { marketCap: 3.9e12 }), row('MSFT', 'Microsoft Corporation', { marketCap: 3.4e12 })]);
    expect(await text({ topic: 'list', list: 'largest', sector: 'Technology' }, { 'screen@1': largest })).toBe(
      'The largest Technology companies by market capitalization on Oct 16, 2026: Apple AAPL $3.9T and Microsoft MSFT $3.4T.');
    expect(await text({ topic: 'list', list: '52w_high', sector: 'Energy' }, { 'screen@1': screen([]) })).toBe('No Energy stock is near its 52-week high on Oct 16, 2026.');
    const buying = screen([row('RTX', 'RTX Corporation', { insiderNet: 12.3e6 })]);
    expect(await text({ topic: 'list', list: 'insider_buying' }, { 'screen@1': buying })).toBe('The largest net insider buying over the last 90 days: RTX +$12.3M.');
  });
  it('calendars: how many companies, the busiest day and its largest names; for dividends the largest with amount and date', async () => {
    const e = (date: string, ticker: string, name: string, mcap: number, kind: 'earnings' | 'dividend' = 'earnings') => (kind === 'earnings'
      ? { date, ticker, name, logo: null, mcap, kind, meta: { time: null, epsEst: null, epsActual: null, revEst: null, revActual: null } }
      : { date, ticker, name, logo: null, mcap, kind, meta: { amount: 0.26, payDate: null } });
    const earnings: Events = { asOf: ASOF, items: [e('2026-10-28', 'MSFT', 'Microsoft Corporation', 3.4e12), e('2026-10-29', 'META', 'Meta Platforms, Inc.', 1.8e12),
      e('2026-10-29', 'GOOGL', 'Alphabet Inc. Class A', 2.1e12), e('2026-10-29', 'CMG', 'Chipotle Mexican Grill, Inc.', 7e10),
      e('2026-10-29', 'F', 'Ford Motor Company', 4e10), { date: '2026-10-29', kind: 'macro', meta: { label: 'Fed', event: 'FOMC', impact: 'High' } }] as Events['items'] };
    expect(await text({ topic: 'earnings', month: '2026-10' }, { 'events@1': earnings })).toBe(
      '5 companies report earnings in October 2026. The busiest day is Oct 29, 2026, with 4 reports, among them Alphabet GOOGL, Meta and Chipotle CMG.');
    const dividends: Events = { asOf: ASOF, items: [e('2026-11-10', 'AAPL', 'Apple Inc.', 3.9e12, 'dividend')] as Events['items'] };
    expect(await text({ topic: 'dividends', month: '2026-11' }, { 'events@1': dividends })).toBe(
      '1 company goes ex-dividend in November 2026. The largest: Apple AAPL $0.26 on Nov 10, 2026.');
    expect(await text({ topic: 'earnings', month: '2026-12' }, { 'events@1': { asOf: ASOF, items: [] } })).toBe('No earnings report is scheduled for December 2026 yet.');
  });
  it('names each company as a link with its logo (its card on hover): the page\'s own company and the ones its lists name', async () => {
    const company = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: '/logos/nvda-1.png' };
    const r = await render(PtAnswer, { topic: 'forecast', ticker: 'NVDA' }, withData({ 'analysts@1': analysts(), 'metric@1': consensus('Buy'), 'company@1': company }));
    const a = r.el.querySelector('.pt-answer a.pt-mention')!;
    expect(a.getAttribute('href')).toBe('/stocks/nvda/');
    expect(a.querySelector('img')!.getAttribute('src')).toBe('/logos/nvda-1.png');
    const losers = screen([row('INTC', 'Intel Corporation', { chg1d: -0.081, logo: '/logos/intc-1.png' }), row('F', 'Ford Motor Company', { chg1d: -0.05 })]);
    const l = await render(PtAnswer, { topic: 'list', list: 'biggest_losers' }, withData({ 'screen@1': losers }));
    expect([...l.el.querySelectorAll('.pt-answer a.pt-mention')].map((x) => x.getAttribute('href'))).toEqual(['/stocks/intc/', '/stocks/f/']);
    expect(l.el.querySelector('.pt-answer a.pt-mention img')!.getAttribute('src')).toBe('/logos/intc-1.png');
  });
  it('asks only for what its topic answers from (the page already asked for the same, so the build has it: the company card asks for the name)', async () => {
    const r = await render(PtAnswer, { topic: 'peers', ticker: 'NVDA' });
    expect(Object.keys(r.record).sort()).toEqual(['company@1|{"ticker":"NVDA"}', 'screen@1|{"limit":12,"scope":{"peersOf":"NVDA"}}', 'screen@1|{"limit":4,"scope":{"peersOf":"NVDA"}}']);
    const t = await render(PtAnswer, { topic: 'price-target', ticker: 'NVDA' });
    expect(Object.keys(t.record).map((k) => k.split('|')[0]).sort()).toEqual(['analysts@1', 'company@1', 'metric@1']);
    const l = await render(PtAnswer, { topic: 'list', list: 'biggest_gainers' });
    expect(Object.keys(l.record).map((k) => k.split('|')[0])).toEqual(['screen@1']);
  });
  it('a week of earnings (`start`): how many companies, the largest with their day and time, the busiest day', async () => {
    const e = (date: string, ticker: string, name: string, mcap: number, time: 'bmo' | 'amc' | null) =>
      ({ date, ticker, name, logo: null, mcap, kind: 'earnings', meta: { time, epsEst: null, epsActual: null, revEst: null, revActual: null } });
    const week: Events = { asOf: ASOF, items: [e('2026-10-20', 'NFLX', 'Netflix, Inc.', 5e11, 'amc'), e('2026-10-21', 'TSLA', 'Tesla, Inc.', 1.4e12, 'amc'),
      e('2026-10-22', 'INTC', 'Intel Corporation', 1e11, 'amc'), e('2026-10-22', 'T', 'AT&T Inc.', 1.8e11, 'bmo'), e('2026-10-22', 'DOW', 'Dow Inc.', 2e10, null),
      e('2026-10-27', 'MSFT', 'Microsoft Corporation', 3.4e12, 'amc'), { date: '2026-10-21', kind: 'macro', meta: { label: 'CPI', event: 'CPI', impact: 'High' } }] as Events['items'] };
    expect(await text({ topic: 'earnings', start: '2026-10-21' }, { 'events@1': week })).toBe(
      '5 companies report earnings the week of Oct 19, 2026. The largest: Tesla TSLA on Wednesday, Oct 21 after the close, Netflix NFLX on Tuesday, ' +
      'Oct 20 after the close and AT&T T on Thursday, Oct 22 before the open. The busiest day is Thursday, Oct 22, with 3 reports.');
    expect(await text({ topic: 'earnings', start: '2026-11-02' }, { 'events@1': { asOf: ASOF, items: [] } })).toBe('No earnings report is scheduled for the week of Nov 2, 2026 yet.');
  });
  it('a day of earnings (`earnings-day`): every report of the day by its time, largest first, the rest counted', async () => {
    const e = (ticker: string, mcap: number, time: 'bmo' | 'amc' | null, date = '2026-10-22') =>
      ({ date, ticker, name: `${ticker} Inc.`, logo: null, mcap, kind: 'earnings', meta: { time, epsEst: null, epsActual: null, revEst: null, revActual: null } });
    const many = Array.from({ length: 12 }, (_, i) => e(`B${String.fromCharCode(65 + i)}`, 1e11 - i * 1e9, 'bmo'));
    const day: Events = { asOf: ASOF, items: [...many, e('INTC', 1e11, 'amc'), e('DOW', 2e10, null), e('TSLA', 1.4e12, 'amc', '2026-10-21')] as Events['items'] };
    expect(await text({ topic: 'earnings-day', start: '2026-10-22' }, { 'events@1': day })).toBe(
      '14 companies report earnings on Thursday, Oct 22, 2026. Before the open: BA, BB, BC, BD, BE, BF, BG, BH, BI, BJ and 2 more. ' +
      'After the close: INTC. Time not announced: DOW.');
    expect(await text({ topic: 'earnings-day', start: '2026-10-23' }, { 'events@1': day })).toBe('No earnings report is scheduled for Friday, Oct 23, 2026.');
  });
  it('a week\'s or a day\'s answer asks what the week calendar under it asks: one payload on the page', async () => {
    const c = await render(PtCalendar, { month: '2026-10', kind: 'earnings', view: 'week', start: '2026-10-22' });
    expect(Object.keys((await render(PtAnswer, { topic: 'earnings', start: '2026-10-22' })).record)).toEqual(Object.keys(c.record));
    expect(Object.keys((await render(PtAnswer, { topic: 'earnings-day', start: '2026-10-22' })).record)).toEqual(Object.keys(c.record));
  });
  it('its page\'s own words (`text`) are printed as they are, and nothing is asked for', async () => {
    expect(await text({ text: 'Cisco CSCO last reported on Nov 12, 2026.', ticker: 'CSCO' }, {})).toBe('Cisco CSCO last reported on Nov 12, 2026.');
  });
  it('a company\'s earnings date (`earnings-date`): the next report with its time and whether it is confirmed, the estimates, its record, the usual move, the last report', async () => {
    const company = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: null };
    const r = (date: string, o: Record<string, unknown>) => ({ date, ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, mcap: 4e12, kind: 'earnings',
      meta: { time: 'amc', confirmed: true, epsEst: null, epsActual: null, revEst: null, revActual: null, ...o } });
    const past = [r('2025-11-20', { epsEst: 0.75, epsActual: 0.81, move: -0.032 }), r('2026-02-26', { epsEst: 0.85, epsActual: 0.89, move: 0.081 }),
      r('2026-05-28', { epsEst: 0.93, epsActual: 0.96, move: 0.032 }), r('2026-08-27', { epsEst: 1.01, epsActual: 1.05, revEst: 46.0e9, revActual: 46.7e9, move: -0.008 })];
    const next = r('2026-11-19', { epsEst: 1.25, revEst: 54.6e9 });
    const answers = (items: unknown[]) => ({ 'events@1': { asOf: ASOF, items }, 'company@1': company });
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([...past, next]))).toBe(
      'Nvidia NVDA reports its next earnings on Thursday, Nov 19, 2026, after the close, a date the company has confirmed. Analysts expect EPS of ' +
      '$1.25 on revenue of $54.6B. Nvidia beat the EPS estimate by more than 2% in 4 of its last 4 reports, and the stock moved ±3.8% on average the session after. ' +
      'The last report, on Aug 27, 2026: EPS of $1.05 against $1.01 expected and revenue of $46.7B against $46B; the stock fell 0.8% the next session.');
    // an estimated date, no estimates yet, a miss: said as they are
    const guess = r('2026-11-19', { time: null, confirmed: false });
    const missed = [...past.slice(0, 3), r('2026-08-27', { epsEst: 1.01, epsActual: 0.9, move: null })];
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([...missed, guess]))).toBe(
      'Nvidia NVDA reports its next earnings on Thursday, Nov 19, 2026, an estimated date the company has not confirmed yet. Nvidia beat the EPS ' +
      'estimate by more than 2% in 3 of its last 4 reports. The last report, on Aug 27, 2026: EPS of $0.90 against $1.01 expected.');
    // no date ahead
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers(past))).toBe(
      'Nvidia NVDA has not scheduled its next earnings report yet. Nvidia beat the EPS estimate by more than 2% in 4 of its last 4 reports, and the stock moved ±3.8% ' +
      'on average the session after. The last report, on Aug 27, 2026: EPS of $1.05 against $1.01 expected and revenue of $46.7B against $46B; ' +
      'the stock fell 0.8% the next session.');
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([]))).toBe('No earnings report of Nvidia NVDA is on record yet.');
    // a report before the open moved that session, not the next (ADI, Nov 24, 2026: «fell 17.4% the next session» — it fell that day)
    const bmo = [...past.slice(0, 3), r('2026-08-27', { time: 'bmo', epsEst: 1.01, epsActual: 1.05, move: -0.174 })];
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers(bmo))).toContain('; the stock fell 17.4% that session.');
    // dated on a Saturday (Berkshire, Nov 7, 2026): the session after it, whatever its hour
    const saturday = [...past.slice(0, 3), r('2026-08-29', { time: 'bmo', epsActual: 1.05, move: 0.008 })];
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers(saturday))).toContain('rose 0.8% the next session.');
    // an estimated date has an hour only when the last reports had it (TSMC's said after the close, and it reports before the open)
    const estimated = (time: string) => r('2026-11-19', { time, confirmed: false });
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([...past, estimated('amc')]))).toContain('Nov 19, 2026, after the close, an estimated date');
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([...past, estimated('bmo')]))).toContain('Nov 19, 2026, an estimated date');
    // exactly 2% above is in line, whatever the division leaves in the last digit (2.04 against 2.00 is 0.02000000000000002; State Street, the review of 2026-12-22)
    const exact = [...past.slice(0, 3), r('2026-08-27', { epsEst: 2, epsActual: 2.04 })];
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers(exact))).toContain('by more than 2% in 3 of its last 4 reports');
    // an EPS on record and left out (`withheld`, events 1.5) is a report that happened: counted among the last ones, never the next, never «not reported»
    const left = [...past.slice(0, 3), r('2026-08-27', { withheld: true, revActual: 46.7e9, move: -0.008 })];
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers(left))).toBe(
      'Nvidia NVDA has not scheduled its next earnings report yet. Nvidia beat the EPS estimate by more than 2% in 3 of its last 3 reports with comparable figures, and the stock moved ±3.8% ' +
      'on average the session after. The last report, on Aug 27, 2026: revenue of $46.7B; the stock fell 0.8% the next session.');
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([...past.slice(0, 3), r(ASOF, { withheld: true, revActual: 46.7e9 })]))).toContain('has not scheduled its next earnings report yet');
    // the latest session's own report, its numbers not in yet: still the next one
    expect(await text({ topic: 'earnings-date', ticker: 'NVDA' }, answers([r(ASOF, { confirmed: true })]))).toBe(
      'Nvidia NVDA reports its next earnings on Friday, Oct 16, 2026, after the close, a date the company has confirmed.');
  });
  it('a company\'s earnings date asks for two years of its reports and the next 120 days, and its name (the card above asks the same)', async () => {
    const r = await render(PtAnswer, { topic: 'earnings-date', ticker: 'NVDA' });
    expect(Object.keys(r.record).sort()).toEqual(['company@1|{"ticker":"NVDA"}',
      'events@1|{"kinds":["earnings"],"scope":{"ahead":120,"by":"ticker","range":"2y","ticker":"NVDA"}}']);
  });
  it('a company\'s dividend (`dividend`): whether it pays, the latest payment, the next one, the last 12 months with the yield, the change from a year earlier', async () => {
    const company = { ticker: 'AAPL', name: 'Apple Inc.', sector: 'Technology', industry: 'Consumer Electronics', logo: null };
    const d = (date: string, amount: number, payDate: string | null = null) => ({ date, ticker: 'AAPL', name: 'Apple Inc.', logo: null, mcap: 5e12, kind: 'dividend', meta: { amount, payDate } });
    const series = [{ ticker: 'AAPL', points: [{ t: '2026-10-15', o: 266, h: 268, l: 265, c: 267, v: 1 }, { t: ASOF, o: 268, h: 270, l: 267, c: 268.47, v: 1 }] }];
    const answers = (items: unknown[]) => ({ 'events@1': { asOf: ASOF, items }, 'company@1': company, 'price-series@1': series });
    const paid = [d('2025-08-11', 0.26, '2025-08-14'), d('2025-11-10', 0.26, '2025-11-13'), d('2026-02-09', 0.26, '2026-02-12'), d('2026-05-11', 0.27, '2026-05-14'), d('2026-08-10', 0.27, '2026-08-13')];
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([...paid, d('2026-11-12', 0.27, '2026-11-16')]))).toBe(
      'Apple AAPL pays a dividend: $0.27 a share at its latest payment, with ex-dividend date Aug 10, 2026 and payment on Aug 13, 2026, up 3.8% from $0.26 a year earlier. ' +
      'The next is $0.27 a share: ex-dividend on Thursday, Nov 12, 2026, paid Nov 16, 2026; shares bought before the ex-dividend date receive it. ' +
      'Over the last 12 months it paid $1.06 a share in 4 payments, a yield of 0.4% on the last close of $268.47.');
    // no next date announced, the same amount as a year before, no close on the page
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, { ...answers([d('2025-08-11', 0.27), ...paid.slice(1, 5)]), 'price-series@1': null })).toBe(
      'Apple AAPL pays a dividend: $0.27 a share at its latest payment, with ex-dividend date Aug 10, 2026 and payment on Aug 13, 2026, the same as a year earlier. ' +
      'Over the last 12 months it paid $1.06 a share in 4 payments.');
    // a year is the company's usual number of payments: the one of a year ago, a day past a 365-day window, still counts (Apple, 2026-11-10)
    const edge = [d('2025-08-11', 0.26), d('2025-10-15', 0.26), d('2026-01-14', 0.26), d('2026-04-15', 0.27), d('2026-07-15', 0.27)];
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(edge))).toContain('Over the last 12 months it paid $1.06 a share in 4 payments, a yield of 0.4%');
    // a quarterly payer whose quarters are uneven (Pfizer: 77 and 105 days apart) still pays four a year (the median gap read three: 4.6% for 6.1%
    // on 2026-11-18); Pfizer's ex-dates a month earlier, so the last is the one after a long gap, as it was that day
    const pfe = ['2023-10-10', '2023-12-26', '2024-04-09', '2024-06-26', '2024-10-09', '2024-12-25', '2025-04-09', '2025-06-25', '2025-10-08', '2025-12-24', '2026-04-08', '2026-06-24', '2026-10-07']
      .map((x) => d(x, 0.43));
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(pfe))).toContain('Over the last 12 months it paid $1.72 a share in 4 payments');
    // a yearly special beside four regular payments: five a year, the special in the sum (PACCAR)
    const pcar = [['2023-11-14', 0.27], ['2023-12-15', 3.2], ['2024-02-13', 0.27], ['2024-05-15', 0.3], ['2024-08-15', 0.3], ['2024-11-13', 0.3], ['2024-12-17', 1.4],
      ['2025-02-12', 0.33], ['2025-05-14', 0.33], ['2025-08-14', 0.33], ['2025-11-12', 0.33], ['2025-12-19', 1.4], ['2026-02-11', 0.33], ['2026-05-13', 0.35], ['2026-08-12', 0.35]] as const;
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(pcar.map(([x, a]) => d(x, a))))).toContain('Over the last 12 months it paid $2.76 a share in 5 payments');
    // one payment the source dated twice, a week apart, counts once (Bio-Techne, Aug 2026)
    const twice = [d('2025-11-14', 0.26), d('2026-02-09', 0.26), d('2026-05-11', 0.27), d('2026-08-10', 0.27), d('2026-08-17', 0.27)];
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(twice))).toContain('Over the last 12 months it paid $1.06 a share in 4 payments');
    // silent since spring: the payment a year back, just past the window, is not counted for one still to come (Skyworks, 2026-11-18)
    const silent = [d('2025-02-14', 0.7), d('2025-05-15', 0.7), d('2025-08-14', 0.71), d('2025-10-16', 0.71), d('2026-01-15', 0.71), d('2026-04-16', 0.71)];
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(silent))).toContain('Over the last 12 months it paid $1.42 a share in 2 payments');
    // no regular times: a payment just past the window is not counted for one to come (Vale, on 2026-12-28: $1.07 for $0.39); uneven quarters, four a year, are regular (Carrier)
    const vale = [['2023-07-01', 0.388], ['2023-10-09', 0.474], ['2024-01-28', 0.5436], ['2024-06-22', 0.3713], ['2024-10-10', 0.0905], ['2025-01-06', 0.3726], ['2025-06-11', 0.3475], ['2025-10-10', 0.6783], ['2026-06-11', 0.3914]] as const;
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(vale.map(([x, a]) => d(x, a))))).toContain('Over the last 12 months it paid $0.39 a share in 1 payment,');
    const carr = ['2024-07-20', '2024-10-25', '2024-12-20', '2025-05-02', '2025-07-21', '2025-10-29', '2026-01-20', '2026-05-02', '2026-07-21'].map((x) => d(x, 0.24));
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers(carr))).toContain('Over the last 12 months it paid $0.96 a share in 4 payments');
    // a payment that at least doubled reads by its amounts
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([d('2025-08-11', 0.01), ...paid.slice(1)]))).toContain('at its latest payment, with ex-dividend date Aug 10, 2026 and payment on Aug 13, 2026, up from $0.01 a year earlier.');
    // silent past 1.6 of its usual gaps, nothing declared (UWM, Skyworks): no yield as if it went on; a payment declared ahead is a payer's
    const quiet = (days: string[], ahead: string[] = []) => text({ topic: 'dividend', ticker: 'AAPL' }, answers([...days, ...ahead].map((x) => d(x, 0.1))));
    const kept = ['2025-02-10', '2025-05-12', '2025-08-11', '2025-11-10', '2026-02-09', '2026-05-04'];
    expect(await quiet(kept)).toBe('Apple AAPL paid its latest dividend, $0.10 a share, with ex-dividend date May 4, 2026. It has had no ex-dividend date since. Over the last 12 months it paid $0.30 a share in 3 payments.');
    expect(await quiet(kept, ['2026-11-09'])).toContain('Apple AAPL pays a dividend');
    expect(await quiet([...kept, '2026-08-10'])).toContain('Apple AAPL pays a dividend');
    // the payment of the same place a year before, 43 days off the same day, is told by its date (Ferguson)
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([['2025-03-21', 0.83], ['2025-06-20', 0.83], ['2025-08-10', 0.83], ['2025-11-10', 0.89], ['2026-01-20', 0.89], ['2026-04-01', 0.89], ['2026-07-01', 0.89], ['2026-09-28', 0.89]].map(([x, a]) => d(x as string, a as number))))).toContain('the same as on Nov 10, 2025.');
    // like with like (growth loop, 2026-12-30): a payment a quarter became one a month (UDR, on Apple's days): no «down 66.3%», the rhythm and the two years' sums
    const say = (l: readonly (readonly [string, number])[]) => text({ topic: 'dividend', ticker: 'AAPL' }, { ...answers(l.map(([x, a]) => d(x, a))), 'price-series@1': null });
    const udr = [['2024-05-05', 0.425], ['2024-08-05', 0.425], ['2024-11-05', 0.425], ['2025-02-05', 0.43], ['2025-05-05', 0.43], ['2025-08-04', 0.43], ['2025-11-07', 0.43], ['2026-02-10', 0.435], ['2026-05-12', 0.145]] as const;
    const months = [['2026-06-12', 0.145], ['2026-07-11', 0.145], ['2026-08-14', 0.145], ['2026-09-11', 0.145], ['2026-10-10', 0.145]] as const;
    expect(await say([...udr, ...months])).toBe('Apple AAPL pays a dividend: $0.145 a share at its latest payment, with ex-dividend date Oct 10, 2026. It now pays every month; a year earlier it paid every quarter. ' +
      'Over the last 12 months it paid $1.74 a share in 8 payments. In the 12 months before, it paid $1.71 in 4 payments.');
    // the first of them, a third of the quarter's: a cut or a month's part, the record does not say yet
    expect(await say([...udr, ['2026-12-10', 0.145]])).toContain('with ex-dividend date May 12, 2026. The next is $0.145 a share');
    // a real cut in half at the same rhythm stays (Wendy's, Conagra)
    expect(await say([...udr.slice(0, 8), ['2026-05-12', 0.215], ['2026-08-10', 0.215]])).toContain('Aug 10, 2026, down 50.0% from $0.43 a year earlier.');
    // a special next to the regular payment: the regular one is compared, not the special (Costco: «up from $1.30»)
    expect(await say([['2025-01-16', 1.16], ['2025-04-17', 1.3], ['2025-07-17', 1.3], ['2025-10-05', 1.3], ['2026-01-15', 1.3], ['2026-04-16', 1.47], ['2026-07-09', 1.47], ['2026-10-08', 1.47], ['2026-10-11', 30]])).toContain(
      '$30.00 a share at its latest payment, with ex-dividend date Oct 11, 2026. It came apart from its regular dividend: $1.47 with ex-dividend date Oct 8, 2026, up 13.1% from $1.30 a year earlier.');
    // no regular times: a year against the year before it (ZIM: «up from $0.31»)
    expect(await say([['2023-09-17', 0.23], ['2024-03-20', 0.23], ['2024-06-14', 0.93], ['2024-09-17', 3.65], ['2025-01-09', 3.17], ['2025-03-18', 0.74], ['2025-06-17', 0.06], ['2025-09-16', 0.31], ['2026-01-05', 0.88], ['2026-09-15', 2.01]])).toMatch(
      /Sep 15, 2026\. Over the last 12 months it paid \$2\.89 a share in 2 payments\. In the 12 months before, it paid \$[\d.]+ in \d payments\.$/);
    // stopped: the last one long ago
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([d('2023-02-09', 0.5), d('2023-05-11', 0.5, '2023-05-14')]))).toBe(
      'Apple AAPL paid its last dividend, $0.50 a share, with ex-dividend date May 11, 2023; it has paid none since.');
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([]))).toBe('Apple AAPL has paid no dividend in the last five years.');
    // its first one, still to come
    expect(await text({ topic: 'dividend', ticker: 'AAPL' }, answers([d('2026-11-12', 0.1, null)]))).toBe(
      'Apple AAPL has declared a dividend. The next is $0.10 a share: ex-dividend on Thursday, Nov 12, 2026; shares bought before the ex-dividend date receive it.');
  });
  it('a company\'s history (`history`): how often it closed a month higher, where it stands against its high, its deepest fall and whether it was made back', async () => {
    const company = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: null };
    const months = Array.from({ length: 59 }, (_, i) => ({ month: `20${22 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, change: i < 28 ? 0.01 : -0.01 }));
    const base: Stats = { ...statsDemo({ ticker: 'NVDA' }), months, high: { close: 490.12, date: '2025-12-16', allTime: false },
      path: [{ t: '2021-11-05', c: 407.36 }, { t: '2026-11-12', c: 397.45 }], deepestFall: { size: -0.73463, from: '2021-11-05', to: '2023-01-03', back: '2024-12-11' } };
    const say = (st: Stats) => text({ topic: 'history', ticker: 'NVDA' }, { 'stats@1': st, 'company@1': company });
    expect(await say(base)).toBe('Nvidia NVDA closed a month higher 28 times out of 59 in the last five years. It is 18.9% below its 5-year high close of $490.12 (Dec 16, 2025). ' +
      'Its deepest fall from a high was -73.5% (Nov 2021 → Jan 2023), made back by Dec 2024.');
    expect(await say({ ...base, fullWindow: false, since: '2023-06-01' })).toBe('Nvidia NVDA closed a month higher 28 times out of 59 since Jun 1, 2023. It is 18.9% below its highest close since then, $490.12 (Dec 16, 2025). ' +
      'Its deepest fall from a high was -73.5% (Nov 2021 → Jan 2023), made back by Dec 2024.');
    expect(await say({ ...base, path: [{ t: '2026-11-12', c: 490.12 }], deepestFall: { ...base.deepestFall, back: null } })).toBe(
      'Nvidia NVDA closed a month higher 28 times out of 59 in the last five years. It is at its 5-year high close of $490.12 (Dec 16, 2025). ' +
      'Its deepest fall from a high was -73.5% (Nov 2021 → Jan 2023), not made back yet.');
    // 1,260 closes that reach back further than five years (gaps in the stored prices: BitMine BMNR to Aug 20, 2020) say since when
    expect(await say({ ...base, since: '2020-08-20' })).toBe('Nvidia NVDA closed a month higher 28 times out of 59 since Aug 20, 2020. It is 18.9% below its highest close since then, $490.12 (Dec 16, 2025). ' +
      'Its deepest fall from a high was -73.5% (Nov 2021 → Jan 2023), made back by Dec 2024.');
    expect(await say({ ...base, since: '2020-08-20', deepestFall: { ...base.deepestFall, opening: true, before: { size: -0.8, from: '2020-06-01', to: '2023-01-03', back: null } } })).toContain(
      'Its deepest fall, counted from Aug 20, 2020, was -73.5% (Nov 2021 → Jan 2023), made back by Dec 2024. From its high close of Jun 1, 2020, before Aug 20, 2020, it was -80.0%.');
    // a few days past the five years is still the last five years
    expect(await say({ ...base, since: '2021-09-20' })).toContain('28 times out of 59 in the last five years. It is 18.9% below its 5-year high close');
    expect(await text({ topic: 'history', ticker: 'NVDA' }, { 'stats@1': null, 'company@1': company })).toBe('');
  });
  it('a company\'s history (`history`): a deepest fall whose start is only the five years\' opening is not «from a high» — counted from their start, with the fall from a higher close before them when the statistics carry it', async () => {
    const company = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: null };
    const months = Array.from({ length: 59 }, (_, i) => ({ month: `20${22 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, change: i < 37 ? 0.01 : -0.01 }));
    // www's NVDA of 2026-12-11: the window opens on Dec 6, 2021, already falling from Nov 29; the deepest fall's «high» is its second close
    const base: Stats = { ...statsDemo({ ticker: 'NVDA' }), months, since: '2021-12-06', fullWindow: true, high: { close: 238.86, date: '2026-10-06', allTime: false },
      path: [{ t: '2021-12-06', c: 29.86 }, { t: '2026-12-11', c: 127.53 }], deepestFall: { size: -0.65354, from: '2021-12-07', to: '2022-10-14', back: '2023-05-25' } };
    const say = (st: Stats) => text({ topic: 'history', ticker: 'NVDA' }, { 'stats@1': st, 'company@1': company });
    const lead = 'Nvidia NVDA closed a month higher 37 times out of 59 in the last five years. It is 46.6% below its 5-year high close of $238.86 (Oct 6, 2026). ';
    // statistics stored before the nightly knows: as before
    expect(await say(base)).toBe(`${lead}Its deepest fall from a high was -65.4% (Dec 2021 → Oct 2022), made back by May 2023.`);
    const opening = { ...base, deepestFall: { ...base.deepestFall, opening: true } };
    expect(await say(opening)).toBe(`${lead}Its deepest fall, counted from the start of the five years, was -65.4% (Dec 2021 → Oct 2022), made back by May 2023.`);
    // the nightly's rows before the window hold the higher close of Nov 29, 2021: its fall, a second figure
    expect(await say({ ...opening, deepestFall: { ...opening.deepestFall, before: { size: -0.66305, from: '2021-11-29', to: '2022-10-14', back: '2023-05-25' } } })).toBe(
      `${lead}Its deepest fall, counted from the start of the five years, was -65.4% (Dec 2021 → Oct 2022), made back by May 2023. ` +
      'From its high close of Nov 29, 2021, before the five years, it was -66.3%.');
    expect(await say({ ...opening, deepestFall: { ...opening.deepestFall, before: { size: -0.7, from: '2021-11-29', to: '2022-11-03', back: null } } })).toContain(
      'From its high close of Nov 29, 2021, before the five years, it was -70.0% (to Nov 2022).');
    // a fall inside one month reads once
    expect(await say({ ...base, deepestFall: { size: -0.3, from: '2026-11-03', to: '2026-11-20', back: null } })).toContain('Its deepest fall from a high was -30.0% (in Nov 2026), not made back yet.');
  });
  it('a company\'s stock splits (`stock-split`): the last one first and then that none is upcoming, with the data\'s date; one on record ahead comes first; then every one and what one share became', async () => {
    const nvda = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: null };
    const sp = (date: string, numerator: number, denominator: number, c = nvda) => ({ date, ticker: c.ticker, name: c.name, logo: null, mcap: 4e12, kind: 'split', meta: { numerator, denominator } });
    const answers = (items: unknown[], company = nvda) => ({ 'events@1': { asOf: ASOF, items }, 'company@1': company });
    const said = (items: unknown[]) => text({ topic: 'stock-split', ticker: 'NVDA' }, answers(items)), d = 'Oct 16, 2026';
    // none ahead: the last one, then that none is upcoming
    expect(await said([sp('2000-06-27', 2, 1), sp('2006-04-07', 3, 2), sp('2021-07-20', 4, 1), sp('2024-06-10', 10, 1)])).toBe(
      `Nvidia NVDA last split its stock 10-for-1 on Jun 10, 2024. No upcoming stock split is on record as of ${d}. In the last split every share became 10. ` +
      'It has split 4 times since 2000: 10-for-1 on Jun 10, 2024, 4-for-1 on Jul 20, 2021, 3-for-2 on Apr 7, 2006 and 2-for-1 on Jun 27, 2000. One share held before the first of them is 120 shares today.');
    // shares handed out with a split, or exchanged after it: the splits are told, what one share became is not
    const parted = [sp('1999-10-22', 2, 1), { ...sp('2007-07-02', 1, 4), meta: { numerator: 1, denominator: 4, apart: true } }, sp('2024-06-10', 10, 1)];
    for (const o of [{}, { brief: true }]) { const s = await text({ topic: 'stock-split', ticker: 'NVDA', ...o }, answers(parted)); expect(s).toContain('It has split 3 times since 1999'); expect(s).not.toMatch(/share held/); }
    // one on record ahead, after a split and as the first
    expect(await said([sp('2024-06-10', 10, 1), sp('2026-12-01', 5, 1)])).toBe(
      `Nvidia NVDA has a 5-for-1 stock split on record for Dec 1, 2026; every share becomes 5. The record is as of ${d}. It last split 10-for-1 on Jun 10, 2024; every share became 10.`);
    expect(await said([sp('2026-12-01', 8, 1)])).toBe(
      `Nvidia NVDA has an 8-for-1 stock split on record for Dec 1, 2026; every share becomes 8. The record is as of ${d}. It is its first split on record.`);
    // two ahead: the nearest; a reverse one says so
    expect(await said([sp('2026-12-01', 1, 10), sp('2027-03-01', 2, 1)])).toMatch(/^Nvidia NVDA has a 1-for-10 reverse split on record for Dec 1, 2026; every 10 shares become 1\. The record is as of Oct 16, 2026\./);
    // just done: on its first session a split is the last one, no longer ahead
    expect(await said([sp(ASOF, 4, 1)])).toBe(`Nvidia NVDA last split its stock 4-for-1 on ${d}. No upcoming stock split is on record as of ${d}. In the last split every share became 4.`);
    // a reverse split, an odd ratio
    expect(await said([sp('2020-03-02', 1, 8)])).toBe(
      `Nvidia NVDA last split its stock 1-for-8 on Mar 2, 2020, a reverse split. No upcoming stock split is on record as of ${d}. In the last split every 8 shares became 1.`);
    expect(await said([sp('2014-04-03', 999, 500)])).toContain('In the last split every 500 shares became 999.');
    // never
    expect(await said([])).toBe(`No stock split of Nvidia NVDA is on record, past or upcoming, as of ${d}.`);
    // one of two classes: the page's own share, by its ticker
    const googl = { ...nvda, ticker: 'GOOGL', name: 'Alphabet Inc.' };
    expect(await text({ topic: 'stock-split', ticker: 'GOOGL' }, answers([sp('2022-07-18', 20, 1, googl)], googl))).toBe(
      `Alphabet GOOGL last split its stock 20-for-1 on Jul 18, 2022. No upcoming stock split is on record as of ${d}. In the last split every share became 20.`);
  });
  it('on a page that says more (`told`, `brief`): what its opening said and its badges show is left out, and the answer alone never is empty', async () => {
    const c = { ticker: 'NVDA', name: 'NVIDIA Corporation', sector: 'Technology', industry: 'Semiconductors', logo: null }, of = (kind: string) => (date: string, meta: Record<string, unknown>) => ({ date, ticker: 'NVDA', name: c.name, logo: null, mcap: 4e12, kind, meta });
    const answers = (items: unknown[]) => ({ 'events@1': { asOf: ASOF, items }, 'company@1': c }), said = (topic: string, items: unknown[], o: Record<string, unknown>) => text({ topic, ticker: 'NVDA', ...o }, answers(items));
    const r = (date: string, o: Record<string, unknown>) => of('earnings')(date, { time: 'amc', confirmed: true, epsEst: null, epsActual: null, revEst: null, revActual: null, ...o });
    const past = [r('2026-08-27', { epsEst: 1.01, epsActual: 1.05, move: -0.008 })], next = r('2026-11-05', { epsEst: 1.25, revEst: 54.6e9 }), beat = 'Nvidia beat the EPS estimate by more than 2% in 1 of its last 1 report.';
    const last = 'The last report, on Aug 27, 2026: EPS of $1.05 against $1.01 expected; the stock fell 0.8% the next session.', ahead = 'For the next report of Nvidia NVDA, analysts expect EPS of $1.25 on revenue of $54.6B.';
    expect(await said('earnings-date', [...past, next], { told: ['report'] })).toBe(`Nvidia NVDA reports its next earnings on Thursday, Nov 5, 2026, after the close, a date the company has confirmed. Analysts expect EPS of $1.25 on revenue of $54.6B. ${beat}`);
    expect(await said('earnings-date', [...past, next], { told: ['next'] })).toBe(`${ahead} ${beat} ${last}`);
    expect(await said('earnings-date', [...past, next], { told: ['next', 'report', 'move'] })).toBe(`${ahead} ${beat}`);
    expect(await said('earnings-date', [...past, r('2026-11-05', {})], { told: ['next', 'report'] })).toBe(beat);
    expect(await said('earnings-date', [r('2026-11-05', {})], { told: ['next'] })).toBe('Nvidia NVDA reports its next earnings on Thursday, Nov 5, 2026, after the close, a date the company has confirmed.');
    const d = of('dividend'), paid = [d('2026-03-10', { amount: 0.01, payDate: null }), d('2026-09-10', { amount: 0.02, payDate: null })];
    expect(await said('dividend', paid, { told: ['dividend'] })).toMatch(/^Over the last 12 months Nvidia NVDA paid \$0\.03 a share in 2 payments, a yield of [^.]+\.\d% on the last close of \$[\d.]+\.$/);
    const sp = (date: string, numerator: number, denominator = 1) => of('split')(date, { numerator, denominator }), all = [sp('2006-04-07', 3, 2), sp('2021-07-20', 4), sp('2024-06-10', 10)];
    const count = 'It has split 3 times since 2006; one share held before the first of them is 60 shares today.';
    expect(await said('stock-split', all, { brief: true })).toBe(`Nvidia NVDA last split its stock 10-for-1 on Jun 10, 2024. No upcoming stock split is on record as of Oct 16, 2026. ${count}`);
    expect(await said('stock-split', all, { brief: true, told: ['split'] })).toBe(`Before that Nvidia NVDA split its stock 4-for-1 on Jul 20, 2021. ${count}`);
    expect(await said('stock-split', [...all, sp('2026-12-01', 5)], { brief: true, told: ['split'] })).toBe(`Before that Nvidia NVDA split its stock 10-for-1 on Jun 10, 2024. ${count}`);
    expect(await said('stock-split', all.slice(-1), { brief: true, told: ['split'] })).toBe('No other split of Nvidia NVDA is on record as of Oct 16, 2026.');
    const points = Array.from({ length: 252 }, (_, i) => ({ t: new Date(Date.UTC(2025, 9, 16 + i)).toISOString().slice(0, 10), o: 100, h: 100, l: 100, c: 100, v: 1 }));
    expect(await text({ topic: 'technicals', ticker: 'NVDA', brief: true }, { 'price-series@1': [{ ticker: 'NVDA', points }], 'company@1': c,
      'metric@1': [{ key: 'rsi14', value: 47 }, { key: 'support', value: -0.02 }] })).toMatch(/^Nvidia NVDA closed at \$100\.00 on [^.]+ 200-day moving average of \$100\.00 and [^.]+ 50-day moving average of \$100\.00\.$/);
  });
  it('the dividend answer asks for five years of its dividends, the next 120 days and the header\'s own price call; the split answer for every split on record', async () => {
    const d = await render(PtAnswer, { topic: 'dividend', ticker: 'NVDA' });
    expect(Object.keys(d.record).sort()).toEqual(['company@1|{"ticker":"NVDA"}',
      'events@1|{"kinds":["dividend"],"scope":{"ahead":120,"by":"ticker","range":"5y","ticker":"NVDA"}}', 'price-series@1|{"range":"3m","tickers":["NVDA"]}']);
    const s = await render(PtAnswer, { topic: 'stock-split', ticker: 'NVDA' });
    expect(Object.keys(s.record).sort()).toEqual(['company@1|{"ticker":"NVDA"}', 'events@1|{"kinds":["split"],"scope":{"by":"splits","ticker":"NVDA"}}']);
  });
  it('a calendar\'s answer asks what the calendar under it asks (its kind with the market dates): the page carries one month, not two', async () => {
    const e = await render(PtAnswer, { topic: 'earnings', month: '2026-10' });
    const c = await render(PtCalendar, { month: '2026-10', kind: 'earnings' });
    expect(Object.keys(e.record)).toEqual(Object.keys(c.record));
    const d = await render(PtAnswer, { topic: 'dividends', month: '2026-11' });
    const dc = await render(PtCalendar, { month: '2026-11', kind: 'dividend' });
    expect(Object.keys(d.record)).toEqual(Object.keys(dc.record));
  });
});

describe('a fund', () => {
  const fund = demoFor({ t: 'basket@1', params: { ticker: 'SMH' } }) as Basket;
  const SMH: Basket = { ...fund, group: 'Semiconductors', fund: { ...fund.fund, holdings: 27 }, target: { ...fund.target!, upside: 0.481, price: 747, share: 0.99 }, holdings: [{ ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, weight: 0.205, ret: null, upside: null, label: null }] };
  const said = async (b: Basket) => (await render(PtAnswer, { topic: 'basket', ticker: b.ticker }, withData({ 'basket@1': b }))).text().replace(/\s+/g, ' ').trim();
  it('what it holds, what the targets on its covered share say, and that pretickt does not say whether to buy', async () => {
    const t = await said(SMH);
    expect(t).toContain('SMH holds 27 stocks; the largest is Nvidia');
    expect(t).toContain('at 20.5%.');
    expect(t).toContain("Analysts' targets on the 99% of the fund we cover average +48.1%, which would put it at $747.00.");
    expect(t).toContain('pretickt does not say whether to buy or sell.');
  });
  it('the market\'s funds name what they track', async () => {
    expect(await said({ ...SMH, ticker: 'SPY', group: 'Market', tracks: 'tracks the S&P 500' })).toContain('SPY, which tracks the S&P 500, holds 27 stocks');
  });
  it('under 80%: no figure, the coverage in words', async () => {
    const t = await said({ ...SMH, state: 'low', coverage: 0.72, target: null, consensus: null, pe: null, questions: null });
    expect(t).toContain('We cover 72% of this fund');
    expect(t).not.toMatch(/\$\d|average/);
    expect(t).toContain('pretickt does not say whether to buy or sell.');
  });
  it('no target to speak of: the holdings alone', async () => {
    const t = await said({ ...SMH, target: null });
    expect(t).toContain('SMH holds 27 stocks');
    expect(t).not.toContain('average');
  });
  it('not available', async () => {
    expect((await render(PtAnswer, { topic: 'basket', ticker: 'SMH' }, withData({ 'basket@1': null }))).text()).not.toContain('holds');
  });
});


describe('pt-answer, a sector', () => {
  const base = demoFor({ t: 'sector@1', params: { sector: 'Technology' } }) as SectorBasket;
  const TECH: SectorBasket = { ...base, companies: 116, value: 22.4e12, holdings: [{ ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, weight: 0.213, ret: null, upside: null, label: null, close: 180 }], top: [{ ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, weight: 0.213 }],
    target: { ...base.target!, upside: 0.142 } };
  const said = async (b: SectorBasket) => (await render(PtAnswer, { topic: 'sector', sector: b.sector }, withData({ 'sector@1': b }))).text().replace(/\s+/g, ' ').trim();
  basics(PtAnswer, { topic: 'sector', sector: 'Technology' });
  it('how many companies, what they are worth, the largest, what the targets on them average, and that pretickt does not say whether to buy', async () => {
    expect(await said(TECH)).toBe("Technology on pretickt: 116 companies worth $22.4 trillion; the largest is Nvidia NVDA at 21.3%. Analysts' targets on them average +14.2%. pretickt does not say whether to buy or sell.");
  });
  it('a smaller sector in billions; no target, no average', async () => {
    const t = await said({ ...TECH, value: 640e9, target: null });
    expect(t).toContain('116 companies worth $640 billion');
    expect(t).not.toContain('average');
  });
  it('not available', async () => {
    expect((await render(PtAnswer, { topic: 'sector', sector: 'Technology' }, withData({ 'sector@1': null }))).text()).not.toContain('companies');
  });
});

it("a sector's largest is one company, its share classes merged: Alphabet at 54.4%, not GOOG at 27.2%", async () => {
  const base = demoFor({ t: 'sector@1', params: { sector: 'Communication Services' } }) as SectorBasket;
  const al = (ticker: string) => ({ ticker, name: 'Alphabet Inc.', logo: null, weight: 0.272, ret: null, upside: null, label: null, close: 300 });
  const b: SectorBasket = { ...base, companies: 18, value: 6.389e12, holdings: [al('GOOG'), al('GOOGL')], top: [{ ticker: 'GOOGL', name: 'Alphabet Inc.', logo: null, weight: 0.544 }] };
  const t = (await render(PtAnswer, { topic: 'sector', sector: 'Communication Services' }, withData({ 'sector@1': b }))).text().replace(/\s+/g, ' ');
  expect(t).toContain('18 companies worth $6.4 trillion; the largest is Alphabet GOOGL at 54.4%.');
});
