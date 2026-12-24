/** pt-price-events: the price line with its earnings, dividend, split and analyst markers over each range, www's real ones, and gaps. */
import type { Events, PriceSeries } from '@pretickt/components/typologies';
import { demo, story } from '../src/stories/story';
import { PtPriceEvents } from './pt-price-events';

const quiet: Events = { asOf: '2026-09-30', items: [] };
/** A company listed about 22 months ago: on 5Y and 2Y the series is shorter than the range, so the caption says "since <its first date>". */
const listed = (p: { range: string }): PriceSeries => {
  const s = demo<PriceSeries>('price-series@1', { tickers: ['NVDA'], range: p.range, interval: '1d', rebase: false });
  return s.map((x) => ({ ...x, points: x.points.slice(-460) }));
};

export const stories = [
  story(PtPriceEvents, { name: 'A year (demo)', inputs: { ticker: 'NVDA' } }),
  story(PtPriceEvents, { name: 'A month (demo)', inputs: { ticker: 'NVDA', range: '1m' } }),
  story(PtPriceEvents, { name: 'Five years (demo)', inputs: { ticker: 'NVDA', range: '5y' } }),
  story(PtPriceEvents, { name: 'www: NVDA, a year', inputs: { ticker: 'NVDA' }, live: true }),
  story(PtPriceEvents, { name: 'www: AAPL, five years (a split)', inputs: { ticker: 'AAPL', range: '5y' }, live: true }),
  story(PtPriceEvents, { name: 'Listed 22 months ago, five years picked: "since <first date>"', inputs: { ticker: 'NVDA', range: '5y' }, data: { 'price-series@1': listed } }),
  story(PtPriceEvents, { name: 'A dividend missing from the closes: no word that dividends are in', inputs: { ticker: 'NVDA', dividendGap: '2026-03-06' } }),
  story(PtPriceEvents, { name: 'No events: the line alone', inputs: { ticker: 'NVDA' }, data: { 'events@1': quiet } }),
  story(PtPriceEvents, { name: 'No prices', inputs: { ticker: 'NVDA' }, data: { 'price-series@1': [{ ticker: 'NVDA', points: [] }] } }),
  story(PtPriceEvents, { name: 'Not available', inputs: { ticker: 'NVDA' }, data: null }),
  story(PtPriceEvents, { name: 'A sector: what its companies are worth over the year, its 5 largest companies\' reports (demo)', inputs: { sector: 'Technology' } }),
  story(PtPriceEvents, { name: 'A sector, not available', inputs: { sector: 'Technology' }, data: null }),
];
