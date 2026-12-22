import { pct, plainName, tone, usd } from '../src/ds/format';
import { screenDemo } from '../src/typologies';
import { PtScreen } from './pt-screen';
import { askOf, basics, column, press, render, withData } from './_spec';

describe('pt-screen', () => {
  basics(PtScreen, { list: 'biggest_losers', limit: 10 });
  it('renders one linked row per company with a sparkline', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 10 });
    const { el, html } = await render(PtScreen, { list: 'biggest_losers', limit: 10 }, withData({ 'screen@1': data }));
    const out = html();
    expect(el.querySelectorAll('tr.pt-scr-row')).toHaveLength(data.rows.length);
    expect(out).toContain('href="/stocks/brk.b/"');
    expect(out.match(/<polyline/g)).toHaveLength(data.rows.length);
  });
  it('a space between the ticker and the name: «NBIS Nebius», never «NBISNebius» — one long word that wrapped under its logo on a phone (www, 2026-11-15)', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 10 });
    const { el } = await render(PtScreen, { list: 'biggest_losers', limit: 10 }, withData({ 'screen@1': data }));
    const named = [...el.querySelectorAll('.pt-scr-co')].filter((a) => a.querySelector(':scope > span:not(.pt-sr)'));
    expect(named.length).toBeGreaterThan(0);
    for (const a of named) expect(a.querySelector('strong')!.nextSibling!.textContent).toBe(' ');
  });
  it('links each row to the page the list asks for, its card still opening on the ticker (internal links, 2026-11-14)', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 10 });
    const linked = await render(PtScreen, { list: 'biggest_losers', limit: 10, link: 'why-moving' }, withData({ 'screen@1': data }));
    const cos = [...linked.el.querySelectorAll('.pt-scr-co')];
    expect(cos).toHaveLength(data.rows.length);
    for (const a of cos) {
      const t = a.querySelector('strong')!.textContent!;
      expect([a.getAttribute('href'), a.getAttribute('data-card'), a.querySelector('.pt-sr')?.textContent]).toEqual([`/stocks/${t.toLowerCase()}/why-moving/`, t, ': why it moved']);
    }
    expect(linked.html()).toContain('href="/stocks/brk.b/why-moving/" data-card="BRK.B"');
    for (const [link, sr] of [['price-target', ': price targets'], ['insiders', ': insider trades'], ['value', ': is it a good buy'], ['financials', ': financials']]) {
      const a = (await render(PtScreen, { list: 'biggest_losers', limit: 10, link }, withData({ 'screen@1': data }))).el.querySelector('.pt-scr-co')!;
      expect([a.getAttribute('href')!.split('/').at(-2), a.querySelector('.pt-sr')!.textContent]).toEqual([link, sr]);
    }
    // the default and the peers table: the company's page, no card attribute, nothing for screen readers
    for (const inputs of [{ list: 'biggest_losers', limit: 10 }, { peersOf: 'NVDA', limit: 5 }, { list: 'biggest_losers', limit: 10, link: undefined }]) {
      const a = (await render(PtScreen, inputs)).el.querySelector('.pt-scr-co')!;
      expect([/^\/stocks\/[a-z.]+\/$/.test(a.getAttribute('href')!), a.hasAttribute('data-card'), a.querySelector('.pt-sr')]).toEqual([true, false, null]);
    }
  });
  it('names each company as people search it, its ticker beside it', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 3 });
    data.rows[0] = { ...data.rows[0]!, ticker: 'NVDA', name: 'NVIDIA Corporation' };
    data.rows[1] = { ...data.rows[1]!, ticker: 'META', name: 'Meta Platforms, Inc.' };
    data.rows[2] = { ...data.rows[2]!, ticker: 'AMD', name: 'Advanced Micro Devices, Inc.' };
    const { el } = await render(PtScreen, { list: 'biggest_losers', limit: 3 }, withData({ 'screen@1': data }));
    // the name beside the ticker, never the ticker twice ("AMD", not "AMD AMD")
    expect([...el.querySelectorAll('.pt-scr-co')].map((a) => [a.querySelector('strong')!.textContent, a.querySelector(':scope > span')?.textContent ?? null]))
      .toEqual([['NVDA', 'Nvidia'], ['META', 'Meta'], ['AMD', null]]);
  });
  it('shows each company\'s logo from the site (initials when there is none)', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 3 });
    data.rows[0]!.logo = `/logos/${data.rows[0]!.ticker.toLowerCase()}`;
    const out = (await render(PtScreen, { list: 'biggest_losers', limit: 3 }, withData({ 'screen@1': data }))).html();
    expect(out).toContain(`src="/logos/${data.rows[0]!.ticker.toLowerCase()}"`);
    expect(out.match(/pt-logo-initials/g)).toHaveLength(2);
  });
  it('sorts by a column header: 1D high to low, then low to high; the rank stays the list\'s own', async () => {
    const r = await render(PtScreen, { list: 'biggest_losers', limit: 10 });
    const before = column(r.el, 2);
    await press(r.f, r.el, '1D↕');
    const pctOf = (s: string) => Number(s.replace('%', '').replace('−', '-'));
    const down = column(r.el, 4).map(pctOf);
    expect(down).toEqual([...down].sort((a, b) => b - a));
    expect(r.el.querySelector('th[aria-sort="descending"]')!.textContent).toMatch(/^1D/);
    expect(column(r.el, 1).map(Number).map((n) => before[n - 1])).toEqual(column(r.el, 2));
    await press(r.f, r.el, '1D↓');
    expect(column(r.el, 4).map(pctOf)).toEqual([...down].reverse());
  });
  it('highlights the subject of a peer list', async () => {
    const data = screenDemo({ scope: { peersOf: 'NVDA' }, limit: 5 });
    expect((await render(PtScreen, { peersOf: 'NVDA', limit: 5 }, withData({ 'screen@1': data }))).el.querySelectorAll('tr.pt-scr-row.pt-scr-self')).toHaveLength(1);
  });
  it('shows the list-specific column, sortable', async () => {
    const data = screenDemo({ scope: { list: 'insider_buying' }, limit: 5 });
    const r = await render(PtScreen, { list: 'insider_buying', limit: 5 }, withData({ 'screen@1': data }));
    expect(r.html()).toContain('Insiders 90d');
    const row = data.rows[0]!;
    expect(r.html()).toContain(`<span class="pt-t-${tone(row.insiderNet)}">${usd(row.insiderNet, { compact: true, signed: true })}</span>`);
    await press(r.f, r.el, 'Insiders 90d↕');
    expect(r.el.querySelector('th[aria-sort]')!.textContent).toMatch(/^Insiders 90d/);
  });
  it("the round-16 lists show what they rank by: the rating change, the cross's date, P/E against the sector, the F-score, the volume", async () => {
    const cols = { upgrades_downgrades: ['Rating change', 'Upgrade · Firm A'], golden_cross: ['Crossed', 'Oct 28, 2026'],
      death_cross: ['Crossed', 'Oct 28, 2026'], low_pe: ['P/E vs sector', pct(-0.35)], piotroski: ['F-score', '9/9'],
      unusual_volume: ['Volume vs 20d', '3.4×'] } as const;
    for (const [list, [label, cell]] of Object.entries(cols)) {
      const data = screenDemo({ scope: { list: list as keyof typeof cols }, limit: 3 });
      data.rows[0] = { ...data.rows[0]!, rating: { dir: 'up', firm: 'Firm A', date: '2026-10-29' }, cross: '2026-10-28', peVsSector: -0.35,
        fscore: 9, volumeRatio: 3.4 };
      const r = await render(PtScreen, { list }, withData({ 'screen@1': data }));
      expect(r.html(), list).toContain(label);
      expect(column(r.el, 5)[0], list).toBe(cell);   // rank, company, price, 1D, then the list's own
    }
  });
  it('earnings near zero: a P/E and its distance from the sector in the thousands read «>999» and «>999%», the sorting still on the values (Ondas, www, 2026-12-22)', async () => {
    const data = screenDemo({ scope: { list: 'low_pe' }, limit: 3 });
    data.rows = data.rows.map((r, i) => ({ ...r, pe: [185548304647664450, 2000, 30][i]!, peVsSector: [5815108084387.813, 60, 0.1][i]! }));
    const r = await render(PtScreen, { list: 'low_pe' }, withData({ 'screen@1': data }));
    expect([column(r.el, 5), column(r.el, 6)]).toEqual([['>999%', '>999%', '+10.0%'], ['>999', '>999', '30.0']]);
    await press(r.f, r.el, 'P/E↕'); // a P/E sorts low to high first
    expect([column(r.el, 1), column(r.el, 6)]).toEqual([['3', '2', '1'], ['30.0', '>999', '>999']]);
    await press(r.f, r.el, 'P/E↑');
    expect(column(r.el, 1)).toEqual(['1', '2', '3']);
  });
  it('explains an empty list; without a limit asks for 25 (the default)', async () => {
    expect((await render(PtScreen, { list: '52w_low' }, withData({ 'screen@1': { asOf: '2026-10-02', rows: [] } }))).html()).toContain('No companies match');
    const asked: unknown[] = [];
    await render(PtScreen, { list: '52w_low' }, async (t, p) => { asked.push(p); return withData({})(t, p); });
    expect(asked).toEqual([{ scope: { list: '52w_low' }, limit: 25 }]);
  });
});

describe('pt-screen: "Show 20 more"', () => {
  const template = screenDemo({ scope: { list: 'largest' }, limit: 1 }).rows[0]!;
  /** A list of `total` companies: every call answers the first `limit` of them, and is recorded. */
  const listOf = (total: number, asked: number[] = []) => async (_t: string, p: unknown) => {
    const { limit } = p as { limit: number };
    asked.push(limit);
    return { asOf: '2026-10-02', rows: Array.from({ length: Math.min(limit, total) }, (_, i) => ({ ...template, ticker: `T${i}`, name: `Company ${i}`, marketCap: 1e12 - i })) };
  };
  const rows = (el: HTMLElement) => el.querySelectorAll('tr.pt-scr-row').length;
  const more = (el: HTMLElement) => el.querySelector('pt-more button');

  it('starts at its limit and asks 20 more rows per press, until a call answers fewer rows than asked', async () => {
    const asked: number[] = [];
    const r = await render(PtScreen, { list: 'largest', limit: 20 }, listOf(45, asked));
    expect(rows(r.el)).toBe(20);
    await press(r.f, r.el, 'Show 20 more');
    expect([rows(r.el), asked]).toEqual([40, [20, 40]]);
    await press(r.f, r.el, 'Show 20 more');
    expect([rows(r.el), asked]).toEqual([45, [20, 40, 60]]);
    expect(more(r.el)).toBeNull();
  });
  it('a list whose length is a multiple of 20 ends after one press that finds nothing new; no request follows by itself', async () => {
    const asked: number[] = [];
    const r = await render(PtScreen, { list: 'largest', limit: 20 }, listOf(40, asked));
    await press(r.f, r.el, 'Show 20 more');
    expect(more(r.el)).not.toBeNull();
    await press(r.f, r.el, 'Show 20 more');
    expect(more(r.el)).toBeNull();
    await new Promise((ok) => setTimeout(ok, 20));
    expect(asked).toEqual([20, 40, 60]);
  });
  it('goes past 600 rows: a list of 650 companies shows every one of them', async () => {
    const r = await render(PtScreen, { list: 'most_active', limit: 600 }, listOf(650));
    expect(rows(r.el)).toBe(600);
    expect(more(r.el)).not.toBeNull();
    await press(r.f, r.el, 'Show 20 more');
    await press(r.f, r.el, 'Show 20 more');
    await press(r.f, r.el, 'Show 20 more');
    expect(rows(r.el)).toBe(650);
    expect(more(r.el)).toBeNull();
  });
  it('stops at the whole universe (800, the universe\'s ceiling)', async () => {
    const r = await render(PtScreen, { list: 'largest', limit: 790 }, listOf(900));
    await press(r.f, r.el, 'Show 20 more');
    expect(rows(r.el)).toBe(800);
    expect(more(r.el)).toBeNull();
  });
  it('keeps the rows on screen while the next ones load', async () => {
    let release!: () => void;
    const gate = new Promise<void>((ok) => { release = ok; });
    const base = listOf(100);
    const r = await render(PtScreen, { list: 'largest', limit: 20 }, async (t, p) => ((p as { limit: number }).limit > 20 ? gate.then(() => base(t, p)) : base(t, p)), { browser: true });
    (more(r.el) as HTMLButtonElement).click();
    r.f.detectChanges();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    r.f.detectChanges();
    expect(rows(r.el)).toBe(20);
    expect(r.el.querySelector('.pt-table-wrap.pt-busy')).not.toBeNull();
    release();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    r.f.detectChanges();
    expect(rows(r.el)).toBe(40);
  });
  it('passes its sector into the list scope', async () => {
    const asked: unknown[] = [];
    await render(PtScreen, { list: 'largest', sector: 'Energy', limit: 5 }, async (t, p) => { asked.push(p); return withData({})(t, p); });
    expect(asked).toEqual([{ scope: { list: 'largest', sector: 'Energy' }, limit: 5 }]);
  });
});

describe('pt-screen: the click\'s ask (2026-11-16)', () => {
  /** The list as the page places it: a section with its title and, off its own page, its "See all". */
  const placed = (el: HTMLElement, id: string, title: string, more: string | null) => {
    const s = document.createElement('section');
    s.id = id;
    s.innerHTML = `<div class="pt-section-head"><h2 class="pt-section-title">${title}</h2>${more ? `<a class="pt-section-more" href="${more}">See all →</a>` : ''}</div>`;
    s.append(el);
    document.body.append(s);
  };
  const cell = (label: string, v: number | null) => ({ label, text: pct(v), tone: `pt-t-${tone(v)}` });
  afterEach(() => { document.body.innerHTML = ''; });

  it('a list row: the list as the page titles it and its full page, the row\'s rank among the rows shown, its columns as printed', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 10 });
    const r = await render(PtScreen, { list: 'biggest_losers', limit: 10, link: 'why-moving' }, withData({ 'screen@1': data }));
    placed(r.el, 'biggest-losers', 'Biggest stock losers today', '/markets/biggest-losers/');
    const third = data.rows[2]!;
    expect(askOf(r.el.querySelectorAll('a.pt-scr-co')[2]!)).toEqual({ kind: 'list', d: { title: 'Biggest stock losers today', href: '/markets/biggest-losers/',
      rank: 3, of: data.rows.length, cols: [cell('Today', third.chg1d), cell('Off 52w high', third.offHigh)] } });
  });
  it('on the list\'s own page (no "See all"): the section\'s anchor', async () => {
    const data = screenDemo({ scope: { list: 'biggest_losers' }, limit: 10 });
    const r = await render(PtScreen, { list: 'biggest_losers', limit: 10 }, withData({ 'screen@1': data }));
    placed(r.el, 'list', 'Biggest stock losers today', null);
    expect(askOf(r.el.querySelector('a.pt-scr-co'))).toMatchObject({ kind: 'list', d: { href: '#list', rank: 1 } });
  });
  it('peers: the company they are peers of, its section, the row\'s columns', async () => {
    const data = screenDemo({ scope: { peersOf: 'NVDA' }, limit: 5 });
    const r = await render(PtScreen, { peersOf: 'NVDA', limit: 5 }, withData({ 'screen@1': data }));
    placed(r.el, 'peers', 'Peers', null);
    const self = data.rows.find((x) => x.self)!, i = data.rows.findIndex((x) => !x.self), peer = data.rows[i]!;
    const link = [...r.el.querySelectorAll('a.pt-scr-co')].find((a) => a.getAttribute('href') === `/stocks/${peer.ticker.toLowerCase()}/`)!;
    expect(askOf(link)).toEqual({ kind: 'peers', d: { of: { ticker: self.ticker, name: plainName(self.name) }, href: '#peers',
      cols: [cell('Today', peer.chg1d), cell('Off 52w high', peer.offHigh), cell('Target upside', peer.ptUpside)] } });
  });
});
