/** pt-answer: each page's question answered first, on demo data and on www's, and the answer when a company has no target. */
import type { Analysts, Stats } from '@pretickt/components/typologies';
import { demo, story } from '../src/stories/story';
import { PtAnswer } from './pt-answer';

const nvda = demo<Analysts>('analysts@1', { ticker: 'NVDA', window: '1y' });
const stats = demo<Stats>('stats@1', { ticker: 'NVDA' });
// a deepest fall at the five years' opening, with the fall from a higher close before them
const opening: Stats = { ...stats, deepestFall: { ...stats.deepestFall, opening: true, before: { size: -0.43, from: '2021-11-22', to: stats.deepestFall.to, back: null } } };

export const stories = [
  story(PtAnswer, { name: 'Forecast: the hub (demo)', inputs: { topic: 'forecast', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'Price target (demo)', inputs: { topic: 'price-target', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'Peers (demo)', inputs: { topic: 'peers', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'Financials (demo)', inputs: { topic: 'financials', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'Financials: a business sold since the quarter a year earlier, no change told', inputs: { topic: 'financials', ticker: 'NVDA', seam: '2026-04-26' } }),
  story(PtAnswer, { name: 'Insiders (demo)', inputs: { topic: 'insiders', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'Technicals: the averages and the 52-week range (demo)', inputs: { topic: 'technicals', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'A market list (demo)', inputs: { topic: 'list', list: 'biggest_gainers' } }),
  story(PtAnswer, { name: 'A sector\'s list (demo)', inputs: { topic: 'list', list: '52w_low', sector: 'Healthcare' } }),
  story(PtAnswer, { name: 'A list with one stock on it', inputs: { topic: 'list', list: '52w_low' }, data: { 'screen@1': { asOf: '2026-12-24', rows: [{ ticker: 'FIG', name: 'Figma, Inc.', sector: 'Technology', logo: null, close: 14.13,
    chg1d: -0.012, offHigh: -0.9, pe: null, ptUpside: null, marketCap: 7e9, insiderNet: null, volumeRatio: 1, spark: [], self: false }] } } }),
  story(PtAnswer, { name: 'A sector: its companies, their worth and their targets (demo)', inputs: { topic: 'sector', sector: 'Technology' } }),
  story(PtAnswer, { name: 'Earnings calendar (demo)', inputs: { topic: 'earnings', month: '2026-10' } }),
  story(PtAnswer, { name: 'Dividend calendar (demo)', inputs: { topic: 'dividends', month: '2026-10' } }),
  // round 14: the week's and the day's earnings pages (/earnings-this-week/, /earnings-today/), the week calendar's call
  story(PtAnswer, { name: 'Earnings this week (demo)', inputs: { topic: 'earnings', start: '2026-10-19' } }),
  story(PtAnswer, { name: 'Earnings on a day (demo)', inputs: { topic: 'earnings-day', start: '2026-10-22' } }),
  // a company's earnings page (/stocks/<t>/earnings/): its next date, the estimates, its record and usual move, its last report
  story(PtAnswer, { name: 'Earnings date (demo)', inputs: { topic: 'earnings-date', ticker: 'NVDA' } }),
  // a company's dividend and stock-split pages (/stocks/<t>/dividend/, /stocks/<t>/stock-split/)
  story(PtAnswer, { name: 'Dividend (demo)', inputs: { topic: 'dividend', ticker: 'KO' } }),
  story(PtAnswer, { name: 'Stock splits (demo)', inputs: { topic: 'stock-split', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'A split on record ahead', inputs: { topic: 'stock-split', ticker: 'NVDA' }, data: { 'events@1': { asOf: '2026-10-16', items: [
    { date: '2024-06-10', ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, mcap: 4e12, kind: 'split', meta: { numerator: 10, denominator: 1 } },
    { date: '2026-12-01', ticker: 'NVDA', name: 'NVIDIA Corporation', logo: null, mcap: 4e12, kind: 'split', meta: { numerator: 8, denominator: 1 } }] } } }),
  story(PtAnswer, { name: 'No split on record', inputs: { topic: 'stock-split', ticker: 'NVDA' }, data: { 'events@1': { asOf: '2026-10-16', items: [] } } }),
  // a company's history page (/stocks/<t>/history/)
  story(PtAnswer, { name: 'History (demo)', inputs: { topic: 'history', ticker: 'NVDA' } }),
  story(PtAnswer, { name: 'History: deepest fall at the opening', inputs: { topic: 'history', ticker: 'NVDA' }, data: { 'stats@1': opening } }),
  story(PtAnswer, { name: 'History: 1,260 closes over more than five years (gaps)', inputs: { topic: 'history', ticker: 'NVDA' }, data: { 'stats@1': { ...stats, since: '2020-08-20' } } }),
  story(PtAnswer, { name: 'www: TSLA history', inputs: { topic: 'history', ticker: 'TSLA' }, live: true }),
  story(PtAnswer, { name: 'Earnings on a day with none', inputs: { topic: 'earnings-day', start: '2026-10-24' }, data: { 'events@1': { asOf: '2026-10-16', items: [] } } }),
  story(PtAnswer, { name: 'www: forecast, NVDA', inputs: { topic: 'forecast', ticker: 'NVDA' }, live: true }),
  story(PtAnswer, { name: 'www: technicals, NVDA', inputs: { topic: 'technicals', ticker: 'NVDA' }, live: true }),
  story(PtAnswer, { name: 'www: financials, ASML (euros)', inputs: { topic: 'financials', ticker: 'ASML' }, live: true }),
  story(PtAnswer, { name: 'www: earnings this month', inputs: { topic: 'earnings', month: '2026-10' }, live: true }),
  story(PtAnswer, { name: 'www: earnings the week of Nov 16', inputs: { topic: 'earnings', start: '2026-11-16' }, live: true }),
  story(PtAnswer, { name: 'www: earnings on Nov 19', inputs: { topic: 'earnings-day', start: '2026-11-19' }, live: true }),
  story(PtAnswer, { name: 'www: NVDA earnings date', inputs: { topic: 'earnings-date', ticker: 'NVDA' }, live: true }),
  story(PtAnswer, { name: 'www: WMT earnings date', inputs: { topic: 'earnings-date', ticker: 'WMT' }, live: true }),
  story(PtAnswer, { name: 'www: KO dividend', inputs: { topic: 'dividend', ticker: 'KO' }, live: true }),
  story(PtAnswer, { name: 'www: AMZN dividend (none)', inputs: { topic: 'dividend', ticker: 'AMZN' }, live: true }),
  story(PtAnswer, { name: 'No target in a year is an answer too', inputs: { topic: 'price-target', ticker: 'NVDA' },
    data: { 'analysts@1': { ...nvda, summary: null, targets: [], consensus: null, history: [] } } }),
  story(PtAnswer, { name: 'Not available', inputs: { topic: 'forecast', ticker: 'NVDA' }, data: null }),
];
