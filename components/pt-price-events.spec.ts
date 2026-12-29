import { date } from '../src/ds/format';
import { addDays, demoFor, eventsDemo, priceSeriesDemo, type EventItem, type SectorBasket } from '../src/typologies';
import { isEvent, layout, PLOT_W, PtPriceEvents } from './pt-price-events';
import { basics, press, render, withData } from './_spec';

const series = priceSeriesDemo({ tickers: ['NVDA'], range: '1y', interval: '1d', rebase: false });
const events = eventsDemo({ scope: { by: 'ticker', ticker: 'NVDA', range: '1y', ahead: 90 }, kinds: ['earnings', 'dividend', 'split', 'analyst'] });
const html = async (s: unknown, e: unknown, range = '1y') => (await render(PtPriceEvents, { ticker: 'NVDA', range }, withData({ 'price-series@1': s, 'events@1': e }))).html();
const unq = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

describe('pt-price-events', () => {
  basics(PtPriceEvents, { ticker: 'NVDA', range: '1y' });
  const shown = (from: string) => events.items.filter((e) => e.date >= from && isEvent(e));
  const groups = (list: EventItem[]) => new Set(list.map((e) => `${e.date}|${e.kind}`)).size;

  it('draws one path and one marker per day and kind, skipping rating reiterations', async () => {
    const out = await html(series, events);
    expect(out.match(/<path class="pt-line"/g)).toHaveLength(1);
    expect(out.match(/class="pt-mk /g)).toHaveLength(groups(shown(series[0]!.points[0]!.t)));
  });
  it('marks events after the last bar as future', async () => {
    const out = await html(series, events);
    const future = shown(series[0]!.points[0]!.t).filter((e) => e.date > series[0]!.points.at(-1)!.t);
    expect((out.match(/pt-mk-future/g) ?? []).length).toBe(groups(future));
  });
  it('collapses many same-day analyst actions into one marker that counts them', async () => {
    const d = series[0]!.points.at(-5)!.t;
    const many = Array.from({ length: 12 }, (_, i) => ({ date: d, ticker: 'NVDA', name: 'NVIDIA', logo: null, mcap: null, kind: 'analyst' as const,
      meta: { firm: `Firm ${i}`, action: i % 2 ? 'upgrade' : 'downgrade', from: 'Hold', to: 'Buy' } }));
    const out = await html(series, { asOf: events.asOf, items: many });
    expect(out.match(/class="pt-mk /g)).toHaveLength(1);
    expect(out).toContain('12 analyst actions');
  });
  it('zooms: the viewport narrows time and stretches price (shared viewport)', () => {
    const pts = series[0]!.points;
    const full = layout(pts, [])!;
    expect(layout(pts, [], { start: 0.5, end: 1, yScale: 1, yShift: 0 })!.xTicks[0]!.label).not.toBe(full.xTicks[0]!.label);
    expect(layout(pts, [], { start: 0, end: 1, yScale: 2, yShift: 0 })!.yTicks.map((t) => t.v)).not.toEqual(full.yTicks.map((t) => t.v));
    expect(layout(pts, [], { start: 0, end: 1, yScale: 1, yShift: 0 })!.path).toBe(full.path);
  });
  it('is zoomable: grab strips and a clipped plot, no view controls at the full view', async () => {
    const out = await html(series, events);
    expect(out).toContain('data-zoom=');
    expect(out).toContain('clip-path=');
    expect(out).not.toContain('pt-vctl');
  });
  it('while another range loads, the toggle shows the choice and the caption still names the range on screen', async () => {
    let n = 0;
    const resolve = (t: string, p: unknown) => (n++ < 2 ? withData({ 'price-series@1': series, 'events@1': events })(t, p) : new Promise(() => {}));
    const r = await render(PtPriceEvents, { ticker: 'NVDA', range: '1y' }, resolve, { browser: true });
    (r.el.querySelector('.pt-toggles') as HTMLElement).querySelectorAll('button')[5]!.click();
    r.f.detectChanges();
    await Promise.resolve();
    r.f.detectChanges();
    expect(r.el.querySelector('.pt-toggles button[aria-pressed="true"]')!.textContent).toBe('5Y');
    expect(r.text()).toContain('over 1y');
    expect(r.text()).not.toContain('over 5y');
  });
  it('a range press asks for that range and the caption follows the data', async () => {
    const r = await render(PtPriceEvents, { ticker: 'NVDA', range: '1y' });
    await press(r.f, r.el, '3M');
    expect(r.text()).toContain('over 3m');
  });
  it('a series that starts after the range\'s first session names its own period: "since <its first date>", not "over 5y" (Sandisk, listed Feb 13, 2025)', async () => {
    const five = priceSeriesDemo({ tickers: ['NVDA'], range: '5y', interval: '1d', rebase: false });
    const young = [{ ticker: 'NVDA', points: five[0]!.points.slice(-460) }];
    const first = young[0]!.points[0]!.t;
    for (const range of ['5y', '2y'] as const) {
      const text = unq(await html(young, events, range));
      expect(text, range).toContain(`% since ${date(first)}, any dividends included ·`);
      expect(text, range).not.toContain(`over ${range}`);
    }
    // the series covers the range: as before
    const cover = unq(await html([{ ticker: 'NVDA', points: young[0]!.points.slice(-252) }], events, '1y'));
    expect(cover).toContain('% over 1y, any dividends included ·');
    expect(cover).not.toContain('since ');
  });
  it('a dividend missing from the adjusted closes inside the window: no word that dividends are in; before the window, the word stays (Rio Tinto, 2026-12-24)', async () => {
    const pts = series[0]!.points, first = pts[0]!.t, mid = pts[100]!.t;
    const at = async (dividendGap: string | null) => unq((await render(PtPriceEvents, { ticker: 'NVDA', range: '1y', dividendGap }, withData({ 'price-series@1': series, 'events@1': events }))).html());
    expect(await at(mid)).toContain('% over 1y · ');
    expect(await at(mid)).not.toContain('dividends included');
    // the first close is already after a dividend of its own day, so that one is not in the change
    for (const gap of [first, '2020-01-02', null]) expect(await at(gap), String(gap)).toContain('% over 1y, any dividends included · ');
  });
  it('renders the range toggles with the current one pressed', async () => {
    const out = await html(series, events, '6m');
    expect(out).toContain('aria-pressed="true">6M<');
    expect(out).toContain('aria-pressed="false">5Y<');
    const group = (await render(PtPriceEvents, { ticker: 'NVDA', range: '6m' })).el.querySelector('.pt-toggles')!;
    expect([group.getAttribute('role'), group.getAttribute('aria-label')]).toEqual(['group', 'Range']);
  });
  it('draws month labels on the time axis and price labels above the grab strip, with the legend', async () => {
    const out = await html(series, events);
    expect(out).toMatch(/text-anchor="(start|middle|end)">[A-Z][a-z]{2} \d{2}</);
    expect(out.indexOf('class="pt-axis-strip"')).toBeLessThan(out.search(/text-anchor="end"[^>]*>\$/));
    expect(out).toContain('E earnings · D dividend · S split · A analyst rating change');
  });
  it('shows a dividend as declared in its tooltip', async () => {
    const d = series[0]!.points.at(-10)!.t;
    const div = { date: d, ticker: 'NVDA', name: 'NVIDIA', logo: null, mcap: null, kind: 'dividend' as const, meta: { amount: 0.2625, payDate: null } };
    expect(unq(await html(series, { asOf: events.asOf, items: [div] }))).toContain(JSON.stringify({ Dividend: '$0.2625', 'Ex-date': date(d), 'Pay date': null }));
  });
  it('a report with its actual EPS happened: no "Estimated date" on it, whatever the provider\'s flag says (CrowdStrike, Nov 23, 2026); one ahead keeps it', async () => {
    const pts = series[0]!.points, past = pts.at(-12)!.t;
    const base = { ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, mcap: 1, kind: 'earnings' as const };
    const items = [{ ...base, date: past, meta: { time: 'amc' as const, confirmed: false, epsEst: 0.31, epsActual: 0.34 } },
      { ...base, date: addDays(pts.at(-1)!.t, 40), meta: { time: 'amc' as const, confirmed: false, epsEst: 0.36, epsActual: null } }];
    const tips = [...unq(await html(series, { asOf: events.asOf, items })).matchAll(/data-tip="(\{"Earnings[^}]*\})"/g)].map((m) => JSON.parse(m[1]!) as Record<string, unknown>);
    expect(tips).toHaveLength(2);
    expect(tips[0]).toMatchObject({ Earnings: date(past), Status: null, 'EPS actual': '0.34' });
    expect(tips[1]).toMatchObject({ Status: 'Estimated date' });
    // its EPS left out because it compares with nothing: it happened all the same, and the tooltip says so
    const left = { ...base, date: past, meta: { time: 'amc' as const, confirmed: false, epsEst: null, epsActual: null, withheld: true as const } };
    expect(unq(await html(series, { asOf: events.asOf, items: [left] }))).toMatch(/"Status":null,"EPS est\.":null,"EPS actual":"not comparable"/);
  });
  it('still draws the chart when events are missing', async () => {
    const out = await html(series, null);
    expect(out).toContain('pt-line');
    expect(out).toContain('Events not available');
  });
  it('shows the last close (the build verification reads it)', async () => {
    expect(await html(series, events)).toMatch(/Last close \$[\d,]+\.\d\d/);
  });
  it('renders not-available without points', async () => expect(await html([{ ticker: 'NVDA', points: [] }], events)).toContain('pt-na'));
  it('leaves room on the right: the furthest future marker and the last close stand clear of the price axis', () => {
    const pts = series[0]!.points;
    const ahead: EventItem = { date: addDays(pts.at(-1)!.t, 40), ticker: 'NVDA', name: 'NVIDIA', logo: null, mcap: null, kind: 'earnings',
      meta: { time: 'amc', epsEst: 1, epsActual: null, revEst: null, revActual: null } };
    const g = layout(pts, [ahead])!;
    expect(g.markers[0]!.cx).toBeLessThan(PLOT_W - 30); // 6% of the span after the event: ~38 px of a 668 px plot
    const lastX = (path: string) => Number(/L([\d.]+) [\d.]+$/.exec(path)![1]);
    expect(lastX(layout(pts, [])!.path)).toBeLessThan(PLOT_W - 30);
  });
  it('stacks same-day markers instead of overlapping them', () => {
    const e = events.items.find((x) => x.kind !== 'analyst' && x.date <= series[0]!.points.at(-1)!.t && x.date >= series[0]!.points[0]!.t)!;
    const twin: EventItem = { ...e, kind: 'analyst', meta: { firm: 'X', action: 'upgrade', from: null, to: 'Buy' } } as EventItem;
    const g = layout(series[0]!.points, [e, twin]);
    expect(g!.markers[0]!.cy).not.toBe(g!.markers[1]!.cy);
  });
  it('a split is never covered: drawn last and lifted clear of a marker a day away (NVDA, 10-for-1 on Jun 10 2024, dividend Jun 11)', () => {
    const pts = series[0]!.points, d = pts.at(-40)!.t, next = pts.at(-39)!.t;
    const split = { date: d, ticker: 'NVDA', name: 'NVIDIA', logo: null, mcap: null, kind: 'split', meta: { numerator: 10, denominator: 1 } } as EventItem;
    const div = { date: next, ticker: 'NVDA', name: 'NVIDIA', logo: null, mcap: null, kind: 'dividend', meta: {} } as unknown as EventItem;
    const g = layout(pts, [split, div])!; // a session apart: a few units at most, under one marker's width (12)
    const s = g.markers.at(-1)!, o = g.markers[0]!;
    expect(s.kind).toBe('split');
    expect(Math.hypot(s.cx - o.cx, s.cy - o.cy)).toBeGreaterThanOrEqual(12);
  });
  it('on a fund a report is a holding\'s: its tooltip names the company; on a company it does not', async () => {
    const series = [{ ticker: 'SMH', points: priceSeriesDemo({ tickers: ['SMH'], range: '1y', interval: '1d', rebase: false }).at(0)!.points }];
    const at = series[0]!.points.at(-10)!.t;
    const report = { date: at, ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, mcap: 1, kind: 'earnings', meta: { time: 'amc', confirmed: true, epsEst: 1, epsActual: 1.1 } };
    const tips = async (t: string) => (await render(PtPriceEvents, { ticker: t, range: '1y' }, withData({ 'price-series@1': series, 'events@1': { asOf: at, items: [report] } }))).html();
    expect(await tips('SMH')).toContain('Nvidia');
    expect(await tips('NVDA')).not.toContain('Nvidia');
  });
  it('on a fund\'s page: market events beside the reports and its own dividends and splits, no analyst actions, and the legend says so', async () => {
    const kinds: unknown[] = [];
    const series = [{ ticker: 'SMH', points: priceSeriesDemo({ tickers: ['SMH'], range: '1y', interval: '1d', rebase: false }).at(0)!.points }];
    const at = series[0]!.points.at(-10)!.t;
    const answer = async (t: string, p: unknown) => { if (t === 'events@1') { kinds.push((p as { kinds: unknown }).kinds); return { asOf: at, items: [{ date: at, kind: 'macro', meta: { label: 'Fed', event: 'FOMC', impact: 'High' } }] }; } return series; };
    const r = await render(PtPriceEvents, { ticker: 'SMH', range: '1y', fund: true }, answer);
    expect(kinds[0]).toEqual(['earnings', 'dividend', 'split', 'macro']);
    expect(r.el.querySelector('.pt-mk-macro')).not.toBeNull();
    expect(r.text()).toContain('market event');
    expect(r.text()).not.toContain('analyst');
    const co = await render(PtPriceEvents, { ticker: 'NVDA', range: '1y' }, withData({ 'price-series@1': series, 'events@1': { asOf: at, items: [] } }));
    expect(co.text()).toContain('analyst');
    expect(co.text()).not.toContain('market event');
  });
});

describe('pt-price-events, for a sector', () => {
  const sector = demoFor({ t: 'sector@1', params: { sector: 'Technology' } }) as SectorBasket;
  const ev = eventsDemo({ scope: { by: 'sector', sector: 'Technology', range: '1y', ahead: 90 }, kinds: ['earnings', 'macro'] });
  basics(PtPriceEvents, { sector: 'Technology' });
  it("a sector: the payload's line, no range toggles, earnings named by company", async () => {
    const asked: unknown[] = [];
    const r = await render(PtPriceEvents, { sector: 'Technology' }, async (t, p) => { asked.push([t, p]); return withData({ 'sector@1': sector, 'events@1': ev })(t, p); });
    expect(asked).toEqual([['sector@1', { sector: 'Technology' }], ['events@1', { scope: { by: 'sector', sector: 'Technology', range: '1y', ahead: 90 }, kinds: ['earnings', 'macro'] }]]);
    expect(r.el.querySelectorAll('path.pt-line')).toHaveLength(1);
    expect(r.el.querySelector('[ptToggles]')).toBeNull();
    const earnings = [...r.el.querySelectorAll('.pt-mk-earnings')].map((m) => unq(m.getAttribute('data-tip') ?? ''));
    expect(earnings.length).toBeGreaterThan(0);
    expect(earnings.every((t) => t.includes('Company'))).toBe(true);
  });
  it("the label says today's shares at each day's adjusted close; no index name; the axis in compact dollars", async () => {
    const r = await render(PtPriceEvents, { sector: 'Technology' }, withData({ 'sector@1': sector, 'events@1': ev }));
    // the companies' worth is said with its basis once, not as a return with dividends
    expect(r.text()).toContain("at each day's adjusted close, our own sum");
    expect(r.text()).toMatch(/% over 1y · E/);
    expect(r.text()).not.toContain('dividends included');
    const cap = r.el.querySelector('.pt-lede')!.textContent!;
    expect(cap).toMatch(/^What Technology's companies are worth: today's shares at each day's adjusted close/);
    expect(cap).not.toMatch(/index|\^/i);
    expect(r.el.textContent).not.toMatch(/\$\d{1,3}(,\d{3}){3,}/);
  });
});

it("a sector whose name ends in s takes an apostrophe alone: \"What Financial Services' companies are worth\"", async () => {
  const fin = demoFor({ t: 'sector@1', params: { sector: 'Financial Services' } }) as SectorBasket;
  const r = await render(PtPriceEvents, { sector: 'Financial Services' }, withData({ 'sector@1': fin, 'events@1': { asOf: fin.asOf, items: [] } }));
  expect(r.el.querySelector('.pt-lede')!.textContent).toMatch(/^What Financial Services' companies are worth/);
});
