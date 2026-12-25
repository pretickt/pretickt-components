import { cash, pct } from '../src/ds/format';
import { fundamentalsDemo, INSIDER_LIST, insiderDemo, type MetricItem } from '../src/typologies';
import { PtFinancials } from './pt-financials';
import { PtInsiders } from './pt-insiders';
import { PtMetric } from './pt-metric';
import { PtScreen } from './pt-screen';
import { basics, column, press, render, withData } from './_spec';

const money = (s: string) => { const n = Number(s.replace(/[$,]|[KMBT]$/g, '').replace('−', '-')); return s.endsWith('B') ? n * 1e9 : s.endsWith('M') ? n * 1e6 : s.endsWith('K') ? n * 1e3 : n; };

describe('pt-metric (formats)', () => {
  const item = (o: Partial<MetricItem>): MetricItem => ({ key: 'pe', label: 'P/E', value: 29.17, text: null, unit: 'x', delta: null,
    tone: 'flat', range: null, icon: null, hint: 'h', asOf: '2026-10-02', ...o });
  const html = async (metrics: MetricItem[]) => (await render(PtMetric, { ticker: 'NVDA', metrics: ['pe'] }, withData({ 'metric@1': metrics }))).html();
  it('formats each unit', async () => {
    const out = await html([item({}), item({ key: 'pt_upside', label: 'Target upside', value: 0.4007, unit: '%', tone: 'pos' }),
      item({ key: 'earnings_in', label: 'Earnings in', value: 46, unit: 'd' }), item({ key: 'trend_ma', label: 'Trend', value: 3, text: '3 of 4 above', unit: '' })]);
    expect(out).toContain('29.2x'); expect(out).toContain('+40.1%'); expect(out).toContain('46d'); expect(out).toContain('3 of 4 above'); expect(out).toContain('pt-tone-pos');
  });
  it('escapes hostile provider strings', async () => {
    const r = await render(PtMetric, { ticker: 'NVDA', metrics: ['pe'] }, withData({ 'metric@1': [item({ label: '<img src=x onerror=alert(1)>', hint: '"><script>x</script>' })] }));
    expect(r.el.querySelector('img, script')).toBeNull();
    expect(r.el.querySelector('.pt-badge-k')!.textContent).toBe('<img src=x onerror=alert(1)>');
  });
  it('places the 52-week dot proportionally and clamps it', async () => {
    expect(await html([item({ key: 'range_52w', unit: '$', value: 150, range: { lo: 100, hi: 200, marks: [] } })])).toContain('left: 50.0%');
    expect(await html([item({ key: 'range_52w', unit: '$', value: 500, range: { lo: 100, hi: 200, marks: [] } })])).toContain('left: 100.0%');
  });
});

describe('pt-insiders', () => {
  basics(PtInsiders, { ticker: 'NVDA', days: 365 });
  it('summarises the reported purchases and sales and lists transactions', async () => {
    const d = { asOf: '2026-10-02', items: [
      { date: '2026-09-20', filingDate: '2026-09-22', name: 'A <x>', title: 'CEO', type: 'sell' as const, shares: 100, price: 10, value: 1000 },
      { date: '2026-08-01', filingDate: null, name: 'B', title: null, type: 'buy' as const, shares: 10, price: 20, value: 200 },
      { date: '2026-07-01', filingDate: null, name: 'C', title: null, type: 'other' as const, shares: 5, price: null, value: null }] };
    const r = await render(PtInsiders, { ticker: 'NVDA', days: 365 }, withData({ 'insider@1': d }));
    const out = r.html();
    // codes P and S cover offerings and private deals too (Intel's $10M at its own offering's price; www, 2026-12-23): never «open-market»; «1 purchase», not «1 buys»
    expect(out).toContain('Reported purchases $200 · sales $1K over the last 365 days (1 purchase, 1 sale).');
    expect(out).toContain('"Other" covers awards, option exercises, gifts and shares kept back for taxes. Purchases and sales can include offerings and private deals.');
    expect(r.el.querySelectorAll('tr.pt-ins-row')).toHaveLength(3);
    expect(r.el.querySelectorAll('tr.pt-ins-sell, tr.pt-ins-buy, tr.pt-ins-other')).toHaveLength(3);
    expect(out).toContain('A &lt;x&gt;');
    expect(out).toContain('<div class="pt-meta">CEO</div>');
  });
  it('explains no transactions (default 365 days)', async () => {
    expect((await render(PtInsiders, { ticker: 'NVDA' }, withData({ 'insider@1': { asOf: '2026-10-02', items: [] } }))).html()).toContain('No insider transactions in the last 365 days');
  });
  it('a list that stops at its longest says from which day, not a year (Verizon, Walmart, Snowflake on www, 2026-12-23)', async () => {
    const items = Array.from({ length: INSIDER_LIST }, (_, i) => ({ date: new Date(Date.parse('2026-10-01T00:00:00Z') - Math.floor(i / 2) * 864e5).toISOString().slice(0, 10), filingDate: null, name: 'A', title: null,
      type: i === 0 ? 'buy' as const : 'other' as const, shares: 1, price: 10, value: 10 }));
    const lede = async (n: number) => (await render(PtInsiders, { ticker: 'VZ' }, withData({ 'insider@1': { asOf: '2026-10-02', items: items.slice(0, n) } }))).el.querySelector('.pt-lede')!.textContent;
    expect(await lede(INSIDER_LIST)).toBe('Reported purchases $10 · sales $0 since Jun 24, 2026, the latest 200 transactions (1 purchase, 0 sales).');
    expect(await lede(INSIDER_LIST - 1)).toContain('over the last 365 days');
  });
  it('sorts by value, high to low', async () => {
    const r = await render(PtInsiders, { ticker: 'NVDA', days: 365 }, withData({ 'insider@1': insiderDemo({ ticker: 'NVDA', days: 365 }) }));
    await press(r.f, r.el, 'Value↕');
    const v = column(r.el, 6).filter((x) => x !== '—').map(money);
    expect(v).toEqual([...v].sort((a, b) => b - a));
  });
  it('a buy and a sell by one insider on one day are two rows, sorted any way', async () => {
    const same = { date: '2026-09-01', filingDate: '2026-09-02', name: 'Jane Doe', title: 'CFO', shares: 100, price: 10, value: 1000 };
    const items = [{ ...same, type: 'buy' }, { ...same, type: 'sell' }, { ...same, name: 'John Roe', type: 'buy' }];
    const r = await render(PtInsiders, { ticker: 'NVDA', days: 365 }, withData({ 'insider@1': { asOf: '2026-09-30', items } }));
    for (const h of ['Value', 'Type', 'Insider', 'Insider', 'Insider']) {
      const b = [...r.el.querySelectorAll('thead th button')].find((x) => x.textContent!.startsWith(h)) as HTMLButtonElement;
      b.click();
      r.f.detectChanges();
      expect(r.el.querySelectorAll('tbody tr'), h).toHaveLength(3);
    }
  });
});

describe('pt-insiders: "Show 20 more"', () => {
  const trades = (n: number) => ({ asOf: '2026-10-02', items: Array.from({ length: n }, (_, i) => ({ date: `2026-0${1 + (i % 9)}-1${i % 10}`, filingDate: null,
    name: `Insider ${i}`, title: null, type: 'buy' as const, shares: 10, price: 10, value: 1000 + i })) });
  it('shows 20 trades, then 20 more per press, sorted over all of them', async () => {
    const r = await render(PtInsiders, { ticker: 'NVDA', days: 365 }, withData({ 'insider@1': trades(45) }));
    expect(r.el.querySelectorAll('tr.pt-ins-row')).toHaveLength(20);
    await press(r.f, r.el, 'Value↕');
    expect(column(r.el, 6)[0]).toBe('$1.04K'); // the largest of the 45, not of the 20 shown
    await press(r.f, r.el, 'Show 20 more');
    expect(r.el.querySelectorAll('tr.pt-ins-row')).toHaveLength(40);
    await press(r.f, r.el, 'Show 20 more');
    expect(r.el.querySelectorAll('tr.pt-ins-row')).toHaveLength(45);
    expect(r.el.querySelector('pt-more')).toBeNull();
  });
  it('no button for 20 trades or fewer', async () => {
    expect((await render(PtInsiders, { ticker: 'NVDA', days: 365 }, withData({ 'insider@1': trades(20) }))).el.querySelector('pt-more')).toBeNull();
  });
});

describe('a header over figures', () => {
  // read on the page: right over a right-aligned column, left over the others (ds.css .pt-num-th; growth loop, 2026-12-25)
  const heads = async (c: Parameters<typeof render>[0], inputs: Record<string, unknown>) => {
    const { el } = await render(c as never, inputs as never), cells = [...el.querySelectorAll('tbody tr:first-child td')];
    return [...el.querySelectorAll('thead th')].map((th, i) => [th.classList.contains('pt-num-th'), cells[i]!.classList.contains('pt-num')]);
  };
  it('sits on their side in the quarterly results, the insiders\' trades and the lists', async () => {
    for (const [c, inputs, n] of [[PtFinancials, { ticker: 'NVDA' }, 6], [PtInsiders, { ticker: 'NVDA' }, 3], [PtScreen, { list: 'undervalued' }, 5]] as const) {
      const h = await heads(c as never, inputs);
      expect(h.map(([th]) => th)).toEqual(h.map(([, td]) => td));
      expect(h.filter(([th]) => th).length).toBeGreaterThanOrEqual(n);
    }
  });
});

describe('pt-financials', () => {
  basics(PtFinancials, { ticker: 'NVDA', periods: 8 });
  const f = fundamentalsDemo({ ticker: 'NVDA', periods: 8 });
  const html = async (fin: unknown) => (await render(PtFinancials, { ticker: 'NVDA' }, withData({ 'fundamentals@1': fin }))).html();
  it('draws revenue and FCF bars per quarter and a table', async () => {
    const { el, html: out } = await render(PtFinancials, { ticker: 'NVDA' }, withData({ 'fundamentals@1': f }));
    expect(el.querySelectorAll('rect.pt-fin-rev')).toHaveLength(8);
    expect(el.querySelectorAll('tr.pt-fin-q')).toHaveLength(8);
    expect(out()).toContain(f.periods.at(-1)!.fiscal);
    expect(el.querySelector('svg.pt-chart-svg.pt-fin-chart')).not.toBeNull();
  });
  it('states year-over-year revenue growth when four quarters back exist', async () => {
    expect(await html(f)).toContain(`Revenue ${pct(f.periods.at(-1)!.revenue! / f.periods.at(-5)!.revenue! - 1)} year over year`);
  });
  it('renders not-available without quarters', async () => expect(await html({ asOf: '2026-10-02', periods: [] })).toContain('pt-na'));
  it('a company reporting in another currency: amounts in its symbol, and the currency named', async () => {
    const out = await html({ ...f, currency: 'CNY' });
    expect(out).toContain('Figures in Chinese Yuan (CNY), as reported');
    expect(out).toContain(cash(f.periods.at(-1)!.revenue, 'CNY', { compact: true }));
    expect(cash(f.periods.at(-1)!.revenue, 'CNY', { compact: true })).toMatch(/^CN¥/);
    expect(out).not.toMatch(/\$\d/);
  });
  it('a company reporting half-years compares with two reports back for its growth over a year', async () => {
    const h = { ...f, periodsPerYear: 2 };
    expect(await html(h)).toContain(`Revenue ${pct(f.periods.at(-1)!.revenue! / f.periods.at(-3)!.revenue! - 1)} year over year`);
    expect(await html(h)).toContain('>Half<');
  });
  it('the quarters under the bars never touch nor leave the chart: the year in two digits when twelve share it, one in two or more past that; the table keeps them whole (every company on www, 2026-12-25)', async () => {
    const at = async (periods: number) => {
      const d = fundamentalsDemo({ ticker: 'NVDA', periods }); // the demo's labels say «FY26», the platform's «FY2026»
      const { el } = await render(PtFinancials, { ticker: 'NVDA', periods }, withData({ 'fundamentals@1': { ...d, periods: d.periods.map((p) => ({ ...p, fiscal: p.fiscal.replace(/FY(?=\d\d$)/, 'FY20') })) } }));
      return { bars: el.querySelectorAll('rect.pt-fin-rev').length, first: column(el, 1)[0]!, labels: [...el.querySelectorAll('.pt-fin-chart text')].map((t) => ({ t: t.textContent!, x: Number(t.getAttribute('x')) })) };
    };
    for (const n of [4, 8, 12, 20, 24, 40]) {
      const { bars, labels, first } = await at(n), half = (l: { t: string }) => l.t.length * 5.9 / 2;
      expect(bars, String(n)).toBe(n);
      for (const [i, l] of labels.entries()) {
        expect(l.x - half(l), `${n} ${l.t}`).toBeGreaterThanOrEqual(0); expect(l.x + half(l), `${n} ${l.t}`).toBeLessThanOrEqual(600);
        if (i) expect(l.x - half(l) - labels[i - 1]!.x - half(labels[i - 1]!), `${n} ${l.t}`).toBeGreaterThan(2);
      }
      // the latest quarter always has its label
      expect(labels.at(-1)!.t, String(n)).toBe(n <= 8 ? first : first.replace('FY20', 'FY'));
    }
    expect((await at(12)).labels).toHaveLength(12);
  });
  it('lists 20 quarters, newest first, then the rest on "Show 20 more"; no button at 20 or fewer', async () => {
    const long = fundamentalsDemo({ ticker: 'NVDA', periods: 24 });
    const r = await render(PtFinancials, { ticker: 'NVDA', periods: 24 }, withData({ 'fundamentals@1': long }));
    expect(r.el.querySelectorAll('tr.pt-fin-q')).toHaveLength(20);
    expect(column(r.el, 1)[0]).toBe(long.periods.at(-1)!.fiscal);
    await press(r.f, r.el, 'Show 20 more');
    expect(r.el.querySelectorAll('tr.pt-fin-q')).toHaveLength(24);
    expect(r.el.querySelector('pt-more')).toBeNull();
    expect((await render(PtFinancials, { ticker: 'NVDA' }, withData({ 'fundamentals@1': f }))).el.querySelector('pt-more')).toBeNull();
  });
  it('without periods asks for 8 quarters (the default); sorts by revenue', async () => {
    const asked: unknown[] = [];
    const r = await render(PtFinancials, { ticker: 'NVDA' }, async (t, p) => { asked.push(p); return withData({})(t, p); });
    expect(asked).toEqual([{ ticker: 'NVDA', periods: 8 }]);
    await press(r.f, r.el, 'Revenue↕');
    const v = column(r.el, 3).filter((x) => x !== '—').map(money);
    expect(v).toEqual([...v].sort((a, b) => b - a));
  });
});
