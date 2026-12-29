import { statsDemo, type Stats, type StatsSwing } from '../src/typologies';
import { pct } from '../src/ds/format';
import { PtStats, swingChart, LAB_FS } from './pt-stats';
import { basics, render, withData } from './_spec';

const base = (o: Partial<Stats> = {}): Stats => ({ ...statsDemo({ ticker: 'NVDA' }), ...o });
const view = async (s: Stats) => {
  const r = await render(PtStats, { ticker: 'NVDA' }, withData({ 'stats@1': s }));
  return { ...r, words: r.el.textContent!.replace(/\s+/g, ' ') };
};

describe('pt-stats', () => {
  basics(PtStats, { ticker: 'NVDA' });

  it('four rows, each a question people search, with the company\'s common name', async () => {
    const { el } = await view(base());
    expect([...el.querySelectorAll('h2')].map((h) => h.textContent!.trim())).toEqual([
      'How much does Nvidia stock move?', 'Nvidia stock performance by year', 'Falls and rises of 30% or more', 'Will Nvidia stock go up?']);
    // under the page's h1 with no level skipped: the two columns are the third row's own (h1 → h3 until 2026-12-29)
    expect([...el.querySelectorAll('h1, h2, h3, h4')].map((h) => h.tagName)).toEqual(['H2', 'H2', 'H2', 'H3', 'H3', 'H2']);
  });

  it('how much it moves: a typical day beside SPY\'s, big days a year, beta, a typical month', async () => {
    const { words } = await view(base());
    expect(words).toContain('±2.1%');
    expect(words).toContain('S&P 500 ±0.6%');
    expect(words).toContain('38');
    expect(words).toContain('2.2×');
    expect(words).toContain('±20%');
  });

  it('beta without two years beside the market: a dash and why', async () => {
    const { words } = await view(base({ beta: null }));
    expect(words).toContain('—');
    expect(words).toContain('under two years of prices');
  });

  it('a dividend missing from the adjusted closes since the first one: no word that dividends are in, on the line and on the chart; an older one changes nothing', async () => {
    const s = base(), at = async (dividendGap: string | null) => (await render(PtStats, { ticker: 'NVDA', dividendGap }, withData({ 'stats@1': s }))).el;
    const gap = await at(s.asOf.slice(0, 4) + '-03-06');
    expect(gap.textContent!.replace(/\s+/g, ' ')).toMatch(/In the last five years: Nvidia [-+][\d.]+%, S&P 500 \+73\.0%\. /);
    expect(gap.innerHTML).not.toContain('dividends included');
    expect(gap.querySelector('svg[aria-label$="change by calendar year"]')).not.toBeNull();
    for (const g of [s.since, '2019-01-02', null]) expect((await at(g)).textContent, String(g)).toContain('any dividends included');
  });
  it('a company with two listed classes is named with its ticker: GOOG\'s history is not GOOGL\'s', async () => {
    const r = await render(PtStats, { ticker: 'GOOG' }, withData({ 'stats@1': { ...base(), ticker: 'GOOG', name: 'Alphabet Inc.' } }));
    const words = r.el.textContent!.replace(/\s+/g, ' ');
    expect(words).toContain('In the last five years: Alphabet GOOG ');
    expect(words).not.toMatch(/Alphabet(?! GOOG)/);
  });
  it('a path that starts in the last days of December: its first January is whole inside the chart, at a phone\'s size too', () => {
    const path = ['2021-12-27', '2022-06-30', '2023-06-30', '2024-06-28', '2025-06-30', '2026-12-23'].map((t, i) => ({ t, c: 100 + i }));
    const s = base(), { years, gx2 } = swingChart({ ...s, path, swings: [] })!;
    expect(years.map((y) => y.label)).toEqual(['2022', '2023', '2024', '2025', '2026']);
    expect(Number(years[0]!.x) - 2 * 0.6 * LAB_FS.phone).toBeGreaterThanOrEqual(0);
    expect(Number(years[1]!.x)).toBeCloseTo(4 + ((Date.parse('2023-01-01') - Date.parse(path[0]!.t)) / (Date.parse(path.at(-1)!.t) - Date.parse(path[0]!.t))) * (Number(gx2) - 4), 0);
  });
  it('year by year: one bar per year, the last "so far", the totals in a sentence', async () => {
    const s = base(), { el, words } = await view(s);
    expect(el.querySelectorAll('.pt-stats-ybar')).toHaveLength(s.years.length);
    expect(el.querySelectorAll('.pt-stats-ytick')).toHaveLength(s.years.length);
    expect(words).toContain(`${s.years.at(-1)!.year} so far`);
    expect(words).toMatch(/In the last five years: Nvidia [+−-][\d.]+%, S&P 500 \+73\.0%, any dividends included\./);
    expect(el.querySelector('svg[aria-label$="any dividends included"]')!.getAttribute('aria-label')).toBe('Nvidia and the S&P 500, change by calendar year, any dividends included');
  });

  it('falls and rises side by side: both cards with their counts, the threshold in the legend', async () => {
    const { el, words } = await view(base());
    const cards = [...el.querySelectorAll('.pt-stats-twin > div')];
    expect(cards.map((c) => c.querySelector('h3')!.textContent!.trim())).toEqual(['Falls of 30% or more', 'Rises of 30% or more']);
    expect(cards.map((c) => c.querySelector('dd')!.textContent!.trim())).toEqual(['3', '3']);
    expect(words).toContain('3 falls of 30% or more in the last five years, and 3 rises of 30% or more.');
    expect(el.querySelectorAll('.pt-stats-fall')).toHaveLength(3);
    expect(el.querySelectorAll('.pt-stats-rise')).toHaveLength(3);
  });

  it('a deepest fall or largest rise whose start is only the five years\' opening says so, not «from a high» / «from a low»; a higher close before them, a second figure', async () => {
    const s = base(), card = (v: Awaited<ReturnType<typeof view>>, k: 0 | 1) => {
      const d = v.el.querySelectorAll('.pt-stats-twin > div')[k]!;
      return [...d.querySelectorAll('dt')].map((x, i) => `${x.textContent!.trim()}: ${d.querySelectorAll('dd')[i]!.textContent!.replace(/\s+/g, ' ').trim()}`)[2];
    };
    // statistics stored before the nightly knows (no `opening`): as before
    const old = await view(s);
    expect(card(old, 0)).toBe('Deepest from a high: -36.0%Dec 2021 → Jul 2022, back by Feb 2023');
    expect(card(old, 1)).toBe('Largest from a low: +115.1%Nov 2023 → Jul 2026');
    const opening = await view(base({ deepestFall: { ...s.deepestFall, opening: true } }));
    expect(card(opening, 0)).toBe('Deepest: -36.0%Dec 2021 → Jul 2022, counted from the start of the five years, back by Feb 2023');
    expect(opening.words).not.toContain('Deepest from a high');
    const before = await view(base({ deepestFall: { ...s.deepestFall, opening: true, before: { size: -0.412, from: '2021-11-22', to: s.deepestFall.to, back: null } } }));
    expect(card(before, 0)).toBe('Deepest: -36.0%Dec 2021 → Jul 2022, counted from the start of the five years, back by Feb 2023; from the high of Nov 22, 2021: -41.2%');
    const up = await view(base({ largestRise: { ...s.largestRise, opening: true } }));
    expect(card(up, 1)).toBe('Largest: +115.1%Nov 2023 → Jul 2026, counted from the start of the five years');
  });

  it('a swing that starts and ends in one month reads once: «in Sep 2026», never «Sep 2026 → Sep 2026»', async () => {
    const s = base(), last = s.swings.at(-1)!;
    const quick = { ...last, from: '2026-09-21', to: '2026-09-24', sessions: 3, open: true };
    const v = await view(base({ swings: [...s.swings.slice(0, -1), { ...last, open: false }, { ...s.swings.at(-2)!, from: last.to, to: '2026-09-21', open: false }, quick] }));
    const rises = v.el.querySelectorAll('.pt-stats-twin > div')[1]!;
    expect(rises.querySelectorAll('dd')[3]!.textContent!.replace(/\s+/g, ' ').trim()).toBe(`${pct(quick.size)}in Sep 2026, so far`);
    expect(v.words).not.toMatch(/(\w{3} \d{4}) → \1/);
  });

  it('the chart\'s labels never touch: all of them at the wide size, the main ones at the phone\'s; only the latest swing\'s may go, its figure in the table', () => {
    // the text's own box as Chrome measures it (Geist Mono, 2026-12-22, 10 and 17 units alike): 0.98 em above the baseline, 0.31 em below
    // made up: the largest rise to 142, a fall of 40% weeks later and a rise back to 135 — the two rises' labels on top of each other before 2026-12-12
    const s = base(), path = [...s.path.filter((p) => p.t <= '2026-07-09'), { t: '2026-07-31', c: 110 }, { t: '2026-08-20', c: 85.2 }, { t: '2026-08-25', c: 135 }, { t: '2026-09-30', c: 128 }];
    const sw = (kind: 'fall' | 'rise', from: string, to: string, fromClose: number, toClose: number, open = false): StatsSwing =>
      ({ kind, from, to, fromClose, toClose, size: toClose / fromClose - 1, sessions: 20, back: null, first: false, open });
    const swings = [...s.swings.slice(0, -1), { ...s.swings.at(-1)!, to: '2026-07-09', toClose: 142, open: false },
      sw('fall', '2026-07-09', '2026-08-20', 142, 85.2), sw('rise', '2026-08-20', '2026-08-25', 85.2, 135, true)];
    const box = (text: string, x: number, y: number, fs: number) => { const w = text.length * 0.6 * fs; return { x1: x - w / 2, x2: x + w / 2, y1: y - 0.98 * fs, y2: y + 0.31 * fs }; };
    const touch = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
    const pairs = (c: NonNullable<ReturnType<typeof swingChart>>, mainOnly: boolean, fs: number) => {
      const ls = c.swings.filter((w) => w.ly !== null && (!mainOnly || w.main)).map((w) => ({ w, b: box(pct(w.size, 0), Number(w.lx), Number(w.ly), fs) }));
      return ls.flatMap((a, i) => ls.slice(i + 1).filter((b) => touch(a.b, b.b)).map((b) => `${pct(a.w.size, 0)} / ${pct(b.w.size, 0)}`));
    };
    // Wendy's (www, data of Dec 21, 2026): eight turns in ten months, «+45%» and «+30%» one into the other
    const turns: [string, number][] = [['2021-12-14', 17.34], ['2022-05-11', 12.7], ['2023-05-15', 19.41], ['2024-07-08', 13.76], ['2024-10-28', 18], ['2026-02-17', 6.64], ['2026-02-19', 7.89],
      ['2026-05-04', 6.32], ['2026-05-13', 7.91], ['2026-06-22', 6.07], ['2026-07-01', 8.8], ['2026-07-24', 6.88], ['2026-08-25', 8.97], ['2026-10-05', 6.05], ['2026-12-04', 9.71], ['2026-12-21', 9.7]];
    const wendys = { path: turns.map(([t, c]) => ({ t, c })), swings: turns.slice(1, -1).map(([to, toClose], i) =>
      sw(toClose < turns[i]![1] ? 'fall' : 'rise', turns[i]![0], to, turns[i]![1], toClose, i === turns.length - 3)) };
    for (const p of [{ swings, path }, { swings, path: path.slice(0, -1) }, s, wendys]) {   // the crowded end inside the chart, at its right edge, the demo
      const c = swingChart({ ...s, ...p })!;
      expect(pairs(c, false, LAB_FS.wide)).toEqual([]);
      expect(pairs(c, true, LAB_FS.phone)).toEqual([]);
      expect(c.swings.slice(0, -1).every((w) => w.ly !== null)).toBe(true);
    }
    // a label that has room stays where it always was: above a rise's turn, below a fall's
    const demo = swingChart(s)!;
    expect(demo.swings.map((w) => Math.round(Number(w.ly) - Number(w.cy)))).toEqual(s.swings.map((w) => (w.kind === 'rise' ? -8 : 15)));
  });

  it('a short history: its first, partial year says from when, beside the S&P 500 over the same days', async () => {
    const s = base(), since = '2025-02-13';
    const short = base({ fullWindow: false, since, years: [{ year: 2025, change: 4.5, soFar: false, from: since }, { year: 2026, change: 1.885, soFar: true }],
      spy: { ...s.spy!, years: [{ year: 2025, change: 0.12, soFar: false, from: since }, { year: 2026, change: 0.18, soFar: true }] } });
    const v = await view(short);
    const cellsOf = (el: Element) => [...el.querySelectorAll('.pt-stats-years > div')].map((d) => [...d.children].map((c) => c.textContent!.trim()).join(' '));
    expect(cellsOf(v.el)).toEqual(['2025, from Feb 13 +450.0% S&P +12.0%', '2026 so far +188.5% S&P +18.0%']);
    expect(v.el.querySelectorAll('.pt-stats-ybar-part')).toHaveLength(2);
    // statistics stored before 2026-12-12 (no `from`): as before
    const old = await view(base({ fullWindow: false, since, years: [{ year: 2026, change: 1.885, soFar: true }] }));
    expect(cellsOf(old.el)).toEqual(['2026 so far +188.5% S&P +12.0%']);
  });

  it('no fall (or rise) beyond the threshold while there was one below it: the count and the card say how deep it went, so no reader is told there was none', async () => {
    // Sandisk on www (2026-12-11): an 85% threshold, one rise from its first close, a deepest fall of -74.8%
    const s = base(), rise = { ...s.swings.at(-1)!, from: '2025-02-13', to: '2026-06-25', fromClose: 4.5, toClose: 291.88, size: 63.8622, first: true, open: true };
    const sndk = base({ fullWindow: false, since: '2025-02-13', threshold: 0.85, swings: [rise],
      deepestFall: { size: -0.7478, from: '2026-06-25', to: '2026-11-25', back: null }, largestRise: { size: 77.8865, from: '2025-04-22', to: '2026-06-25', back: null } });
    const none = (x: Awaited<ReturnType<typeof view>>, k: 0 | 1) => x.el.querySelectorAll('.pt-stats-twin > div')[k]!.querySelector('p')!.textContent!.replace(/\s+/g, ' ').trim();
    const v = await view(sndk), falls = none(v, 0);
    expect(v.words).toContain('0 falls of 85% or more since Feb 13, 2025 (its deepest fall was -74.8%, Jun 2026 → Nov 2026), and 1 rise of 85% or more.');
    expect(falls).toBe('No fall of 85% or more since Feb 13, 2025: its deepest was -74.8% (Jun 2026 → Nov 2026).');
    expect(v.words).toContain('1.5 times Nvidia\'s typical month, rounded to 5%, never under 10%.');
    // the mirror: no rise beyond the threshold, a largest rise below it
    const fall = { ...rise, kind: 'fall' as const, from: '2025-02-13', to: '2026-06-25', fromClose: 100, toClose: 10, size: -0.9, first: true, open: true };
    const down = await view(base({ threshold: 0.85, swings: [fall], largestRise: { size: 0.42, from: '2026-07-01', to: '2026-08-03', back: null } }));
    expect(down.words).toContain('1 fall of 85% or more in the last five years, and 0 rises of 85% or more (its largest rise was +42.0%, Jul 2026 → Aug 2026).');
    expect(none(down, 1)).toBe('No rise of 85% or more in the last five years: its largest was +42.0% (Jul 2026 → Aug 2026).');
  });

  it('no swing beyond the threshold: both cards say none, never one side alone', async () => {
    const { el, words } = await view(base({ swings: [] }));
    expect(el.querySelectorAll('.pt-stats-twin > div')).toHaveLength(2);
    expect(words).toContain('No fall of 30% or more');
    expect(words).toContain('No rise of 30% or more');
    expect(words).toContain('No fall or rise of 30% or more in the last five years: its deepest fall was -36.0% (Dec 2021 → Jul 2022), its largest rise +115.1% (Nov 2023 → Jul 2026).');
  });

  it('a shorter history says since when, not "the last five years", and its highest close since then', async () => {
    const { words, el } = await view(base({ fullWindow: false, since: '2023-06-01' }));
    expect(words).not.toContain('last five years');
    expect(words).not.toContain('5-year high');
    expect(words).toContain('Since Jun 1, 2023');
    expect(words).toContain('its highest close since Jun 1, 2023');
    expect(el.querySelector('.pt-stats-swing')!.getAttribute('aria-label')).toBe('Nvidia since Jun 1, 2023, with each fall and rise of 30% or more');
  });

  it('1,260 closes that reach back further than five years (gaps in the stored prices) say since when, and the S&P 500 beside them its own five years', async () => {
    // BitMine BMNR on www (data of Dec 18, 2026): 1,260 closes back to Aug 20, 2020, printed as «the last five years» and «its 5-year high close»
    const long = await view(base({ since: '2020-08-20' }));
    expect(long.words).not.toMatch(/In the last five years|moves, in the last five years|or more in the last five years|5-year high|in the same years|start of the five years/);
    expect(long.words).toContain('Since Aug 20, 2020 Nvidia closed a month higher');
    expect(long.words).toContain('its highest close since Aug 20, 2020,');
    expect(long.words).toMatch(/Since Aug 20, 2020: Nvidia [-+][\d.]+%, S&P 500 [-+][\d.]+% in the last five years, any dividends included\./);
    expect(long.words).toContain('For scale, the S&P 500\'s deepest fall in the last five years:');
    expect(long.el.querySelector('.pt-stats-swing')!.getAttribute('aria-label')).toBe('Nvidia since Aug 20, 2020, with each fall and rise of 30% or more');
    // every S&P 500 figure beside the longer window says it is the S&P 500's own five years: the tiles and the months row (review 119 L1)
    const metas = [...long.el.querySelectorAll('.pt-stats-tile .pt-meta')].map((m) => m.textContent!.replace(/\s+/g, ' ').trim()).filter((t) => t.startsWith('S&P 500'));
    expect(metas).toHaveLength(4);
    for (const m of metas) expect(m).toMatch(/ in the last five years$/);
    // the months row's visible label in short (its column is 5.5rem wide), its aria-label in full
    expect(long.el.querySelector('.pt-stats-urow-ref')!.firstElementChild!.textContent!.replace(/\s+/g, ' ').trim()).toBe('S&P 500, 5 years');
    expect(long.el.querySelector('.pt-stats-urow-ref .pt-stats-units')!.getAttribute('aria-label')).toMatch(/^S&P 500 in the last five years: \d+ of \d+ months up$/);
    // a five-year window: the S&P 500 side as before
    const plain = await view(base());
    const plainMetas = [...plain.el.querySelectorAll('.pt-stats-tile .pt-meta')].map((m) => m.textContent!.replace(/\s+/g, ' ').trim()).filter((t) => t.startsWith('S&P 500'));
    expect(plainMetas).toHaveLength(4);
    for (const m of plainMetas) expect(m).not.toContain('five years');
    expect(plain.el.querySelector('.pt-stats-urow-ref')!.firstElementChild!.textContent!.trim()).toBe('S&P 500');
    // an extreme at the window's opening is counted from that day
    const s = base({ since: '2020-08-20' }), opening = await view({ ...s, deepestFall: { ...s.deepestFall, opening: true } });
    expect(opening.words).toContain(', counted from Aug 20, 2020');
    // a few days past the five years (holidays, a missing session) is still the last five years; the demo's window is too
    const near = await view(base({ since: '2021-09-20' }));
    expect(near.words).toContain('In the last five years Nvidia closed a month higher');
    expect(near.words).toContain('in the same years');
  });

  it('copy that holds as a fact: beta on average, a calm stock\'s big days "fewer than 1", the typical month without a made-up frequency', async () => {
    const { words, el } = await view(base({ bigDaysPerYear: 0.4 }));
    expect(words).toContain('Nvidia moved 2.2% on average');
    expect(el.querySelectorAll('.pt-stats-tile')[1]!.querySelector('.pt-stats-k')!.textContent!.trim()).toBe('fewer than 1');
    // «fewer than 1 day a year», never «1 days» (54 pages on www, 2026-11-15); a beta that rounds to zero has no minus sign (7 pages: «moved -0.0%»)
    const label = (v: Awaited<ReturnType<typeof view>>) => v.el.querySelectorAll('.pt-stats-tile')[1]!.querySelectorAll('span')[1]!.textContent!.trim();
    expect(label(await view(base({ bigDaysPerYear: 0.4 })))).toBe('day a year it moved more than 5%');
    expect(label(await view(base({ bigDaysPerYear: 3.4 })))).toBe('days a year it moved more than 5%');
    // a beta that rounds to 0.0 says it with the digits that make it true (growth loop, 2026-12-12: «0.0×», «AT&T moved 0.0%» on 19 pages, AT&T -0.029)
    const tile = async (beta: number) => { const v = await view(base({ beta })); return [...v.el.querySelectorAll('.pt-stats-tile')[2]!.children].map((c) => c.textContent!.trim()).join(' '); };
    expect(await tile(-0.0292)).toBe('-0.03× the market\'s daily moves (beta) When the S&P 500 moved 1%, Nvidia moved -0.03% on average, over two years');
    expect(await tile(0.0391)).toBe('0.04× the market\'s daily moves (beta) When the S&P 500 moved 1%, Nvidia moved 0.04% on average, over two years');
    expect(await tile(-0.004)).toBe('~0× the market\'s daily moves (beta): almost none When the S&P 500 moved 1%, Nvidia moved less than 0.01% either way on average, over two years');
    // one decimal for every beta that does not round to 0.0, as before; never a minus before a zero
    expect(await tile(-0.0458)).toContain('-0.05×');
    expect(await tile(0.05)).toContain('0.1×');
    expect(await tile(-0.06)).toContain('-0.1×');
    expect(await tile(1.47)).toContain('1.5×');
    for (const b of [-0.0292, -0.004, 0.0391]) expect(await tile(b)).not.toMatch(/-0\.0(?![1-9])|\b0\.0×|moved 0\.0%/);
    expect(words).not.toContain('8 months in 10');
    expect(words).toContain('Half the spread of its middle 80% of one-month moves');
    expect(el.querySelector('.pt-stats-swing')!.getAttribute('aria-label')).toBe('Nvidia in the last five years, with each fall and rise of 30% or more');
    expect(words).toContain('never under 10%');
  });

  it('how often it goes up: a square a month for the stock and SPY, the count in a sentence, no forecast', async () => {
    const s = base(), { el, words } = await view(s);
    const up = s.months.filter((m) => m.change > 0).length;
    expect(el.querySelectorAll('.pt-stats-units')[0]!.querySelectorAll('i')).toHaveLength(s.months.length);
    expect(el.querySelectorAll('.pt-stats-units')[1]!.querySelectorAll('i')).toHaveLength(s.spy!.months.length);
    expect(words).toContain(`closed a month higher ${up} times out of ${s.months.length}`);
    expect(words).toContain('pretickt does not forecast its direction');
  });

  it('without SPY\'s figures the comparisons go, the rows stay', async () => {
    const { el, words } = await view(base({ spy: null }));
    expect(el.querySelectorAll('h2')).toHaveLength(4);
    expect(words).not.toContain('S&P 500 ±');
    expect(el.querySelectorAll('.pt-stats-ytick')).toHaveLength(0);
  });

  it('tones only through classes: no colour written in a style', async () => {
    const { html } = await view(base());
    expect(html()).not.toMatch(/style="[^"]*(color|fill|stroke)/);
  });
  it('the price labels stay inside the chart at a phone\'s size, whatever the price (COST\'s and LLY\'s «$1,000» 9 px out at 390 px, www, 2026-12-25)', () => {
    const s = statsDemo({ ticker: 'NVDA' });
    for (const k of [0.01, 1, 10, 100]) {
      const c = swingChart({ ...s, path: s.path.map((p) => ({ ...p, c: p.c * k })), swings: s.swings.map((w) => ({ ...w, fromClose: w.fromClose * k, toClose: w.toClose * k })) })!;
      // measured in Chrome at 17 units: «$1,000» 54.7, «$400» 43.7
      const wide = (t: string) => [...t].reduce((n, ch) => n + (/[.,]/.test(ch) ? 0.3 : 0.62), 0) * LAB_FS.phone;
      for (const l of c.levels) expect(Number(c.lx) + wide(l.label), l.label).toBeLessThanOrEqual(600);
      expect(Number(c.gx2)).toBeLessThan(Number(c.lx));
      expect(Number(c.now.cx)).toBeCloseTo(Number(c.gx2), 0);
    }
  });
});
