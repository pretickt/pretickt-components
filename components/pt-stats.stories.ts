/** pt-stats: the demo, a deepest fall at the five years' opening with a higher close before them, a crowded end (labels that would touch, a rise inside one month), a short history without beta, a short and wild one (its first year from its listing, no fall beyond its threshold but a deep one below it), 1,260 closes reaching back more than five years (gaps), a calm stock with no swing, betas that round to 0.0, www's TSLA, KO and NVDA, not available. */
import type { Stats, StatsSwing } from '@pretickt/components/typologies';
import { demo as demoOf, story } from '../src/stories/story';
import { PtStats } from './pt-stats';

const demo = demoOf<Stats>('stats@1', { ticker: 'NVDA' });
const short: Stats = { ...demo, fullWindow: false, since: '2024-03-01', sessions: 680, beta: null, years: demo.years.slice(-3), months: demo.months.slice(-31),
  path: demo.path.filter((p) => p.t >= '2024-03-01'), swings: demo.swings.filter((w) => w.from >= '2024-03-01').map((w, i) => ({ ...w, first: i === 0 })) };
// the deepest fall starts at the five years' opening and the rows read before them hold a higher close: the fall from it, a second figure
const before: Stats = { ...demo, deepestFall: { ...demo.deepestFall, opening: true, before: { size: -0.43, from: '2021-11-22', to: demo.deepestFall.to, back: null } } };
// the largest rise to 142, a fall of 40% weeks later and a rise back to 135 inside one month, at the right edge: the labels move apart
const sw = (kind: 'fall' | 'rise', from: string, to: string, fromClose: number, toClose: number, open = false): StatsSwing =>
  ({ kind, from, to, fromClose, toClose, size: toClose / fromClose - 1, sessions: 15, back: null, first: false, open });
const crowded: Stats = { ...demo, path: [...demo.path.filter((p) => p.t <= '2026-07-09'), { t: '2026-08-07', c: 110 }, { t: '2026-09-04', c: 85.2 }, { t: '2026-09-28', c: 135 }],
  swings: [...demo.swings.slice(0, -1), { ...demo.swings.at(-1)!, to: '2026-07-09', toClose: 142, open: false }, sw('fall', '2026-07-09', '2026-09-04', 142, 85.2), sw('rise', '2026-09-04', '2026-09-28', 85.2, 135, true)], last: null };
// listed mid-February: its first year from its first close beside the S&P 500 over the same days; its 85% threshold beyond its deepest fall, said beside
const wild: Stats = { ...short, since: '2025-02-13', years: [{ year: 2025, change: 4.5, soFar: false, from: '2025-02-13' }, { year: 2026, change: 1.885, soFar: true }],
  threshold: 0.85, month80: 0.574, swings: short.swings.filter((w) => w.kind === 'rise').slice(-1), deepestFall: { size: -0.7478, from: short.deepestFall.from, to: short.deepestFall.to, back: null },
  spy: { ...demo.spy!, years: [{ year: 2025, change: 0.12, soFar: false, from: '2025-02-13' }, { year: 2026, change: 0.18, soFar: true }] } };
const calm: Stats = { ...demo, threshold: 0.1, swings: [], last: null };
// 1,260 closes that reach back further than five years (gaps in the stored prices, as BitMine BMNR's to Aug 20, 2020): said from its first close, the S&P 500 its own five years
const gaps: Stats = { ...demo, since: '2020-08-20' };

export const stories = [
  story(PtStats, { name: 'Demo: three falls and three rises', inputs: { ticker: 'NVDA' } }),
  story(PtStats, { name: 'Deepest fall at the opening, a higher close before', inputs: { ticker: 'NVDA' }, data: { 'stats@1': before } }),
  story(PtStats, { name: 'A crowded end: labels apart, a rise inside one month', inputs: { ticker: 'NVDA' }, data: { 'stats@1': crowded } }),
  story(PtStats, { name: 'A short history: since its listing, no beta', inputs: { ticker: 'NVDA' }, data: { 'stats@1': short } }),
  story(PtStats, { name: 'A short, wild history: first year from its listing, no fall beyond 85%', inputs: { ticker: 'NVDA' }, data: { 'stats@1': wild } }),
  story(PtStats, { name: '1,260 closes over more than five years (gaps): since its first close', inputs: { ticker: 'NVDA' }, data: { 'stats@1': gaps } }),
  story(PtStats, { name: 'A calm stock: no swing beyond 10%', inputs: { ticker: 'NVDA' }, data: { 'stats@1': calm } }),
  story(PtStats, { name: 'A beta that rounds to 0.0: two decimals', inputs: { ticker: 'NVDA' }, data: { 'stats@1': { ...demo, beta: -0.029 } } }),
  story(PtStats, { name: 'A beta under 0.005: almost none', inputs: { ticker: 'NVDA' }, data: { 'stats@1': { ...demo, beta: -0.004 } } }),
  story(PtStats, { name: 'Without the S&P 500', inputs: { ticker: 'NVDA' }, data: { 'stats@1': { ...demo, spy: null } } }),
  story(PtStats, { name: 'Alphabet GOOG: two listed classes, always with the ticker', inputs: { ticker: 'GOOG' }, data: { 'stats@1': { ...demo, ticker: 'GOOG', name: 'Alphabet Inc.' } } }),
  story(PtStats, { name: 'A dividend missing from the closes: no word that dividends are in', inputs: { ticker: 'NVDA', dividendGap: '2026-03-06' } }),
  story(PtStats, { name: 'A path from the last days of December: the first January whole at the left edge', inputs: { ticker: 'NVDA' }, data: { 'stats@1': { ...demo, path: demo.path.filter((p) => p.t >= '2021-12-24') } } }),
  story(PtStats, { name: 'www: LLY, a price above $1,000: its labels inside the chart on a phone', inputs: { ticker: 'LLY' }, live: true }),
  story(PtStats, { name: 'www: TSLA', inputs: { ticker: 'TSLA' }, live: true }),
  story(PtStats, { name: 'www: KO', inputs: { ticker: 'KO' }, live: true }),
  story(PtStats, { name: 'www: NVDA', inputs: { ticker: 'NVDA' }, live: true }),
  story(PtStats, { name: 'Not available', inputs: { ticker: 'NVDA' }, data: null }),
];
