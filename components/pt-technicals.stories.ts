/** pt-technicals: the demo, an unusual day, no level above, a short history, a row stored before the ranks, two share classes, SPY, www's EOG, NVDA and SPY, not available. */
import type { Technicals } from '@pretickt/components/typologies';
import { demo as demoOf, story } from '../src/stories/story';
import { PtTechnicals } from './pt-technicals';

const demo = demoOf<Technicals>('technicals@1', { ticker: 'NVDA' });
const calm: Technicals = { ...demo, usual: { rsi: { v: 53, below: 0.6 }, ma200: { v: 0.05, below: 0.5 }, high: { v: -0.1, below: 0.5 }, volume: { v: 1, below: 0.5 } } };
const top: Technicals = { ...demo, cards: demo.cards.map((c) => (c.key !== 'resistance' ? c : { ...c, state: 'none', now: { ...c.now, level: null, dist: null }, chart: { ...c.chart, levels: [], marks: [] } })) };
const short: Technicals = { ...demo, fullWindow: false, since: '2025-08-01', crossed: null, cards: demo.cards.filter((c) => c.key !== 'ma200' && c.key !== 'cross') };
// what a night before 1.3 stored: no ranks, no ordinary day, no date of the cross
const { usual: _u, base: _b, allBase: _ab, crossed: _c, ...older } = demo;

export const stories = [
  story(PtTechnicals, { name: 'Demo', inputs: { ticker: 'NVDA' } }),
  story(PtTechnicals, { name: 'Nothing unusual today', inputs: { ticker: 'NVDA' }, data: { 'technicals@1': calm } }),
  story(PtTechnicals, { name: 'No resistance above the price', inputs: { ticker: 'NVDA' }, data: { 'technicals@1': top } }),
  story(PtTechnicals, { name: 'A short history: no 200-day average, since its listing', inputs: { ticker: 'NVDA' }, data: { 'technicals@1': short } }),
  story(PtTechnicals, { name: 'A row stored before the ranks and the ordinary day', inputs: { ticker: 'NVDA' }, data: { 'technicals@1': older as Technicals } }),
  story(PtTechnicals, { name: 'Fox FOX: two listed classes, always with the ticker', inputs: { ticker: 'FOX' }, data: { 'technicals@1': { ...demo, ticker: 'FOX', name: 'Fox Corporation' } } }),
  story(PtTechnicals, { name: 'SPY, a fund', inputs: { ticker: 'SPY' } }),
  story(PtTechnicals, { name: 'www: EOG', inputs: { ticker: 'EOG' }, live: true }),
  story(PtTechnicals, { name: 'www: NVDA', inputs: { ticker: 'NVDA' }, live: true }),
  story(PtTechnicals, { name: 'www: SPY', inputs: { ticker: 'SPY' }, live: true }),
  story(PtTechnicals, { name: 'Not available', inputs: { ticker: 'NVDA' }, data: null }),
];
