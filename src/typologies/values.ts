/**
 * Plain values components use in the browser (no zod: the schemas stay on the server). The typology schemas are built from these,
 * so the two can never disagree.
 */
import type { ValueKey } from './value';

export const RANGES = ['1m', '3m', '6m', '1y', '2y', '5y'] as const;
export type RangeValue = (typeof RANGES)[number];
/** The sessions a range holds: price-series@1 sends a ticker's last N bars (fewer when its history is shorter). */
export const RANGE_SESSIONS: Record<RangeValue, number> = { '1m': 21, '3m': 63, '6m': 126, '1y': 252, '2y': 504, '5y': 1260 };

/** |sentiment| at or below this is neutral (news dots, why-today). */
export const SENTIMENT_FLAT = 0.15;

/** Code-unit string order: the same in Node and every browser (localeCompare depends on the locale). */
export const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The metric catalogue in its two page groups, in display order (as on beta's company page). Adding a key is a minor version of metric@1. */
export const METRIC_GROUPS = {
  /** Valuation, analysts, insiders, cash flow, news. */
  snapshot: ['pe', 'pe_vs_sector', 'pe_vs_own', 'pt_upside', 'consensus', 'market_cap', 'fcf_yield', 'insider_net', 'earnings_in', 'news'],
  /** Price and technicals. */
  technicals: ['trend', 'sector_trend', 'ma_detail', 'trend_ma', 'ma_cross', 'rsi14', 'support', 'resistance', 'off_high', 'off_ath', 'range_52w',
    'bollinger', 'macd', 'atr_pct', 'volume_ratio'],
} as const;
export const METRIC_KEYS = [...METRIC_GROUPS.snapshot, ...METRIC_GROUPS.technicals] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

/** The market-wide calendar's window around the latest session's month (events@1 universe scopes; the calendar's arrows stop there). */
export const CALENDAR_MONTHS = { back: 1, ahead: 3 } as const;

/** The provider's (FMP) sectors of the universe: sector pages, `screen@1` list scopes, the header's menu. */
export const SECTORS = ['Technology', 'Industrials', 'Financial Services', 'Healthcare', 'Consumer Cyclical', 'Consumer Defensive', 'Utilities',
  'Real Estate', 'Basic Materials', 'Energy', 'Communication Services'] as const;
export type Sector = (typeof SECTORS)[number];
/** A delayed price further than this from the page's close is on another basis (a split, a re-based day): it moves nothing. */
export const OTHER_BASIS = 0.5;
/** The Select Sector SPDR fund that holds each sector's S&P 500 companies: named and linked on the sector's page, never its price. */
export const SECTOR_FUNDS: Readonly<Record<Sector, string>> = {
  Technology: 'XLK', 'Financial Services': 'XLF', Healthcare: 'XLV', 'Consumer Cyclical': 'XLY', 'Consumer Defensive': 'XLP', Industrials: 'XLI',
  Energy: 'XLE', 'Basic Materials': 'XLB', Utilities: 'XLU', 'Real Estate': 'XLRE', 'Communication Services': 'XLC',
};
/** A mega cap: a market value of $200 billion or more (pt-logo-map's mega lens, the alerts' Mega caps). */
export const MEGA_CAP = 200e9;
/** The undervalued list's upside: an average analyst target at least this far above the price (with a P/E under the sector's median). */
export const UNDERVALUED_UPSIDE = 0.15;

/**
 * The most rows a list (`screen@1`) answers: the platform's ceiling on the universe (UNIVERSE_MAX_COMPANIES, 800 since 2026-12-09, growth loop),
 * so "Show 20 more" can reach every company. A multiple of 20: the API asks longer lists in whole steps of 20.
 */
export const SCREEN_MAX = 800;

/** The most trades insider@1 lists, the newest first: a company with this many in the window has a list that starts later (Verizon's year, 2026-12-23), and its page says from which day. */
export const INSIDER_LIST = 200;

/** The window of the insider_net metric (reported purchases minus sales, codes P and S), in calendar days: the badge, the nightly and the screen list. */
export const INSIDER_WINDOW_DAYS = 90;

/** Ongoing moves (`ongoing-moves@1`, the home's chart): the order of each side — market cap, or the size of this week's move. */
export const MOVE_SORTS = ['cap', 'move'] as const;
export type MoveSort = (typeof MOVE_SORTS)[number];
/** At most this many companies a side (this week's losers, this week's gainers). */
export const MOVES_PER_SIDE = 14;
/** A move counts while it is larger than this and has not reversed by as much (beta's 4% zigzag), as a fraction. */
export const MOVES_THRESHOLD = 0.04;
/** The market's structural trend (SPY), as the stocks' "Trend" badge reads it. */
export const MARKET_TRENDS = ['bullish', 'bearish', 'sideways'] as const;
export type MarketTrend = (typeof MARKET_TRENDS)[number];

/**
 * The feed (`feed@1`): event cards around the latest session — technical (moves, highs and lows, crosses, RSI), fundamental (earnings,
 * dividends, splits, analyst actions, insiders), news days, and the market's own (macro releases, SPY's signals).
 */
export const FEED_GROUPS = ['technical', 'fundamental', 'news', 'market'] as const;
export type FeedGroup = (typeof FEED_GROUPS)[number];
/**
 * What a card's number is: the move of the session it hit (`day`), the move from that session to the last close (`since`), a signed
 * estimate for a coming event (`expected`: a dividend's drop) or the usual size of the move such an event comes with (`typical`, ±).
 */
export const FEED_IMPACTS = ['day', 'since', 'expected', 'typical'] as const;
export type FeedImpact = (typeof FEED_IMPACTS)[number];
/** The kinds the platform sends today; a payload may carry others (render them generically). */
export const FEED_KINDS = ['earnings', 'dividend', 'split', 'upgrade', 'downgrade', 'insider-buy', 'insider-sell', 'big-move', 'news', 'high-52w',
  'low-52w', 'golden-cross', 'death-cross', 'cross-ahead', 'overbought', 'oversold', 'macro'] as const;
export type FeedKind = (typeof FEED_KINDS)[number];
/** At most this many cards a feed (the most relevant, shown in date order). */
export const FEED_MAX = 40;
/** The window around the latest session, in calendar days. */
export const FEED_DAYS = { back: 120, ahead: 60 } as const;
/** A card's chart: at most this many closes (around a past event, or the last ones before a coming event). */
export const FEED_SPARK_MAX = 40;

/** The six questions of pt-value, in their order. */
export const VALUE_KEYS = ['demand', 'advantage', 'economics', 'execution', 'fragility', 'price'] as const;
/** Who Fragility's base leaves out (the Altman score reads their normal debt as distress): a sector made of them reads it not comparable. */
export const FRAGILITY_NOT_READ: readonly Sector[] = ['Utilities', 'Real Estate'];

/** A fund's share on the site under which no basket figure is shown (design 2026-11-05). */
export const BASKET_MIN_COVERAGE = 0.8;
/** The companies behind a fund's move, a side. */
export const BASKET_MOVERS = 5;
/** Under this a holding's part in a fund's move reads 0.00 points: on a day when almost everything fell, naming it as what pushed the fund up says nothing. */
export const BASKET_MOVER_MIN = 0.00005;
/** The holdings in the server's HTML; `Show all` opens the rest. */
export const BASKET_SHOWN = 25;

/** The kinds the nightly writes, most important first: a company's alerts are shown in this order. Open: a newer kind is a row like the others. */
export const FOLLOW_KINDS = ['level-broken', 'results', 'big-move', 'drawdown', 'analysts', 'near-support', 'near-resistance', 'ma-cross', 'ma-200',
  'near-52w', 'rally-typical', 'rsi', 'news', 'insider', 'earnings-soon', 'dates'] as const;
export type FollowKind = (typeof FOLLOW_KINDS)[number];
/** The sessions a bell counts back, and at most this many alerts a company carries. */
export const FOLLOW_RECENT = 5;
export const FOLLOW_MAX = 12;

/** Days a stock's statistics may start before the day five years before their data's date and still be its last five years (holidays, a missing session). */
export const FIVE_YEARS_GRACE = 14;
/**
 * Whether a stock's statistics (stats@1) are its last five years: the whole window of 1,260 closes, starting no more than FIVE_YEARS_GRACE days before
 * the day five years before `asOf`. Stored prices with gaps make 1,260 closes reach further back (growth loop, 2026-12-20: BitMine BMNR's back to
 * Aug 20, 2020, printed as «the last five years»): such a window is said from its first close, as a shorter history is.
 */
export function fiveYears(s: { fullWindow: boolean; since: string; asOf: string }): boolean {
  if (!s.fullWindow) return false;
  const y = Number(s.asOf.slice(0, 4)) - 5, md = s.asOf.slice(5) === '02-29' ? '02-28' : s.asOf.slice(5);
  const from = new Date(Date.parse(`${y}-${md}T00:00:00Z`) - FIVE_YEARS_GRACE * 86_400_000).toISOString().slice(0, 10);
  return s.since >= from;
}

const epoch = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const daysAfter = (iso: string, n: number) => new Date(epoch(iso) + n * 86_400_000).toISOString().slice(0, 10);
/** Two payments of one amount this many days apart are one payment the source dated twice (Bio-Techne, Aug 17 and Aug 24, 2026). */
const REDATED_DAYS = 10;
/** The gaps of a payer that keeps a rhythm, in days: monthly, quarterly, half-yearly, yearly; and four a year whatever their days (Carrier's quarters are 50 to 133 days apart). */
const RHYTHMS: readonly (readonly [number, number])[] = [[25, 36], [75, 107], [165, 200], [340, 390]];
const FOUR_A_YEAR: readonly [number, number] = [84, 98];
/** The longest of the last five gaps over the shortest, at most, for uneven halves that come back every year (an interim and a final, 140 and 224 days apart). */
const EVEN_GAPS = 1.75;
/** Whether a company pays at regular times, by its last eight gaps. Vale does not (88 to 244 days): what it paid a year ago says nothing about the days ahead. */
function regular(past: readonly { date: string }[]): boolean {
  const last = past.slice(-9), gaps = last.slice(1).map((i, k) => (epoch(i.date) - epoch(last[k]!.date)) / 86_400_000);
  if (!gaps.length) return false;
  const five = gaps.slice(-5), middle = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]!, mean = gaps.reduce((a, g) => a + g, 0) / gaps.length;
  const within = (d: number, [lo, hi]: readonly [number, number]) => d >= lo && d <= hi;
  return RHYTHMS.some((r) => within(middle, r)) || within(mean, FOUR_A_YEAR) || Math.max(...five) <= EVEN_GAPS * Math.min(...five);
}
/**
 * A year of dividends, what a yield is made of (pt-answer's and the platform's stock comparisons': one rule, one figure): those of the last 365 days,
 * each payment of the year counted once. A payment just before the window still counts
 * while the one that takes its place a year later has not gone ex-dividend and the company keeps its rhythm (Apple on 2026-11-10: three
 * of its four, the fourth a day past the window; not Skyworks, silent since May; nor Vale, which pays at no regular time: 11.0% for 4.0% on 2026-12-28), and the oldest in the window no longer counts once its
 * own a year later has (an ex-date a few days earlier this year: five quarters for four). "Takes its place": within half the company's
 * usual gap of the same day a year later, a month at most, so a yearly special a month after a regular payment is never taken for it
 * (PACCAR). The count is never a guess at the company's rhythm: the median gap read three a year for Pfizer's quarters, 77 and 105 days
 * apart (a yield of 4.6% for 6.1% on 2026-11-18).
 */
export function dividendYear<T extends { date: string; meta: { amount: number } }>(all: readonly T[], asOf: string): T[] {
  const past = all.filter((i, k) => k === 0 || i.meta.amount !== all[k - 1]!.meta.amount || epoch(i.date) - epoch(all[k - 1]!.date) > REDATED_DAYS * 86_400_000);
  const lastSix = past.slice(-6), gaps = lastSix.slice(1).map((i, k) => (epoch(i.date) - epoch(lastSix[k]!.date)) / 86_400_000).sort((a, b) => a - b);
  const gap = (gaps[Math.floor(gaps.length / 2)] ?? 60) * 86_400_000, slack = Math.min(30 * 86_400_000, gap / 2);
  const start = daysAfter(asOf, -365), year = past.filter((i) => i.date > start);
  const replaced = (i: T, by: readonly T[]) => by.some((j) => j !== i && Math.abs(epoch(j.date) - epoch(daysAfter(i.date, 365))) <= slack);
  while (year.length > 1 && replaced(year[0]!, year)) year.shift();
  const before = past.filter((i) => i.date <= start).at(-1), last = past.at(-1);
  if (before && last && regular(past) && epoch(start) - epoch(before.date) <= slack && epoch(asOf) - epoch(last.date) <= 1.5 * gap && !replaced(before, year)) year.unshift(before);
  return year;
}

/** A payer silent for this many of its usual gaps, with nothing declared, is not paying as it did. */
const SILENT = 1.6;
/**
 * Whether a payer that kept a rhythm has let it pass: no ex-dividend date for 1.6 of its usual gaps and none declared (UWM and Skyworks, silent since June and May 2026:
 * their pages said «pays a dividend» and a yield of 19.6%, growth loop 2026-12-30). `all`: its payments, those ahead included, oldest first.
 */
export function dividendSilent(all: readonly { date: string }[], asOf: string): boolean {
  const last = all.at(-1);
  if (!last || last.date > asOf || all.length < 4 || !regular(all)) return false;
  const six = all.slice(-7), gaps = six.slice(1).map((i, k) => (epoch(i.date) - epoch(six[k]!.date)) / 86_400_000);
  return (epoch(asOf) - epoch(last.date)) / 86_400_000 > SILENT * middleOf(gaps);
}

/** What a payer's rhythms are called, by their middle gap in days (the ranges of RHYTHMS, without the holes between them). */
const EVERY: readonly (readonly [number, string])[] = [[55, 'every month'], [135, 'every quarter'], [270, 'twice a year'], [500, 'once a year']];
/** The parts of a payment that a change of rhythm leaves (a quarter's in three months, a half's in two quarters, a year's in two, four or twelve). */
const PARTS: Record<string, readonly number[]> = { 'every quarter': [3], 'twice a year': [2, 6], 'once a year': [2, 4, 12] };
/** Two payments this near in size are the same dividend; a gap under this part of the usual one is not the usual rhythm. */
const SAME_SIZE = 0.15, SHORT_GAP = 0.6;
const middleOf = (v: readonly number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
type Paid = { date: string; meta: { amount: number } };
export type DividendChange<T> =
  /** like with like: the regular payment and the one of the same time a year before; `extra`: the latest one, when it came outside the rhythm */
  | { kind: 'payment'; now: T; before: T; extra: T | null }
  /** it pays at another rhythm than a year before: only a year's sum compares */
  | { kind: 'rhythm'; now: string; was: string }
  /** no two payments compare: it pays at no regular time, or its rhythm may have just changed */
  | { kind: 'none' };
/**
 * What the latest payment may be compared with a year earlier (growth loop, 2026-12-30: UDR went from a payment a quarter to one a month and its page
 * said «down 66.3%»; Costco's special of $30.00 was «up from $1.30»). `past`: gone ex-dividend, oldest first. null: nothing a year before.
 */
export function dividendChange<T extends Paid>(past: readonly T[]): DividendChange<T> | null {
  const last = past.at(-1), prev = past.at(-2);
  if (!last) return null;
  const then = epoch(last.date) - 365 * 86_400_000, off = (i: Paid) => Math.abs(epoch(i.date) - then);
  const slot = (day: Paid, among: readonly T[]) => among.filter((i) => off(i) <= 45 * 86_400_000 && i.date < day.date);
  if (!slot(last, past).length || !prev) return null;
  const gap = (a: Paid, b: Paid) => (epoch(b.date) - epoch(a.date)) / 86_400_000, like = (a: number, b: number) => Math.abs(a / b - 1) <= SAME_SIZE;
  const near = [...slot(last, past)].sort((a, b) => off(a) - off(b)), at = past.indexOf(near[0]!), old = past.slice(Math.max(0, at - 4), at + 1);
  const gaps = (l: readonly T[]) => l.slice(1).map((i, k) => gap(l[k]!, i)), was = old.length > 2 ? middleOf(gaps(old)) : middleOf(gaps(past.slice(at))), name = (g: number) => EVERY.find(([to]) => g < to)?.[1] ?? null;
  const step = gap(prev, last), usual = middleOf(past.slice(-6, -1).map((i) => i.meta.amount)), rhythm = name(was);
  const short = step < SHORT_GAP * was, alike = like(last.meta.amount, prev.meta.amount), kept = RHYTHMS.some(([lo, hi]) => step >= lo && step <= hi);
  if (short && alike && kept && rhythm && name(step) !== rhythm && regular(past.slice(0, at + 1))) return { kind: 'rhythm', now: name(step)!, was: rhythm };
  // one payment in two instalments (Petrobras, 14 days apart), or payments skipped in between (ZIM)
  if ((short && alike) || step * SHORT_GAP > was || !regular(past)) return { kind: 'none' };
  // an extra beside the regular one: the one of the two that is not of the usual size
  const extra = short && Math.abs(Math.log(last.meta.amount / usual)) > Math.abs(Math.log(prev.meta.amount / usual)) ? last : null;
  const now = extra ? prev : last;
  // the first payment after a change of rhythm looks like a cut to a third: the next one tells
  if (!extra && rhythm && PARTS[rhythm]?.some((k) => Math.abs((now.meta.amount * k) / prev.meta.amount - 1) < 0.005)) return { kind: 'none' };
  const back = epoch(now.date) - 365 * 86_400_000, away = (i: Paid) => Math.abs(epoch(i.date) - back), year = middleOf(old.map((i) => i.meta.amount));
  const same = past.filter((i) => i.date < now.date && away(i) <= 45 * 86_400_000).sort((a, b) => away(a) - away(b));
  const before = same.find((i) => i.meta.amount <= 1.5 * year && i.meta.amount >= 0.5 * year) ?? same[0];
  return before && before.meta.amount > 0 ? { kind: 'payment', now, before, extra } : null;
}

/**
 * The hour of a next report as a page may say it: a date the company confirmed has its own; an estimated one only the hour its last four reports with a known
 * hour all had (TSMC's estimate says after the close, and it has always reported before the open: growth loop, 2026-12-29). null: only the day.
 */
export function nextHour(next: { meta: { time: 'bmo' | 'amc' | null; confirmed?: boolean | null } }, past: readonly { meta: { time: 'bmo' | 'amc' | null } }[]): 'bmo' | 'amc' | null {
  if (next.meta.confirmed === true || !next.meta.time) return next.meta.time;
  const hours = past.flatMap((r) => r.meta.time ?? []).slice(-4);
  return hours.length > 1 && hours.every((h) => h === next.meta.time) ? next.meta.time : null;
}
/** The questions whose rule does not read a sector's business: banks get no Advantage and a Fragility of holders only (design 2026-11-07). */
export const SECTOR_NOT_COMPARABLE: Readonly<Partial<Record<Sector, readonly ValueKey[]>>> = { 'Financial Services': ['advantage', 'fragility'] };
