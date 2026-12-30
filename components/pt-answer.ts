/**
 * The page's question answered first, in a sentence or two, from the data the page shows below it: a stock's analyst forecast and
 * price target, its peers, its latest quarter, its insiders, its next earnings date; who leads a market list; a calendar month, week or day at a glance.
 * Company topics name the company as people search it, with its ticker ("Nvidia NVDA"): the sentence an answer engine quotes stands on its own.
 * Each company a sentence names is a link with its logo (PtSay, PtMention): on the site its card opens on hover, the page's own company too.
 * @version 1.18.0
 * @evidence DataForSEO round 18 (2026-11-14): "nvidia stock price history" 2,900/month, "will nvidia stock go up" 1,900, "<company> all time high": `history`, the history page's answer
 * @evidence design of the fund pages, 2026-11-05: `topic: 'basket'`, the page's first sentence about a fund
 * @evidence design of the sector pages, 2026-11-07: `topic: 'sector'`, the sector's companies, what they are worth and what the targets on them average
 * @evidence DataForSEO round 14 (2026-10-31): "earnings today" 27,100/month, "earnings this week" 18,100, "earnings calendar this week" 8,100,
 *   "earnings next week" 2,900 (launch/data/14-summary.json): `start` gives a week's answer, `earnings-day` a day's
 * @evidence DataForSEO round 13 (launch/RESEARCH.md §9): "{company} earnings date" and "when does {company} report earnings" 440,250 searches/month on
 *   147 companies, AI Overview on 92%: `earnings-date`, the company's next report with its time, the estimates and how the stock moved after the last ones
 * @evidence DataForSEO round 13 (launch/RESEARCH.md §9), on 25 companies: "{company} stock split" 59,120 searches/month, "does {company} pay dividends"
 *   21,230: `stock-split` (every split on record, events@1.4's `splits` scope) and `dividend` (the latest and next payment, the year's sum and yield)
 * @evidence DataForSEO: "<ticker> stock forecast" 151k/month, "<ticker> price target" 103k/month, "earnings calendar" 153k/month, list queries (launch/data/08c-serp-*.json)
 * @evidence SEO measurement 2026-10-09: list and company subpages of ~80–200 words; the answer belongs in the first lines, with its numbers
 * @evidence DataForSEO round 16 (2026-11-02): "<ticker> 200 day moving average" 4,080/month on 9 tickers, 50-day 1,550, 52-week high 1,300; the AI
 *   Overview quotes the pages that state the number (launch/data/16-summary.json)
 */
import { Component, computed, inject, input } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { PtSay } from '@pretickt/components/ds';
import { amount, andSaid, cash, date, level, mention, money, num, pct, plainName as commonName, say, usd, type Mention, type Said } from '@pretickt/components/format';
import { dividendChange, dividendSilent, dividendYear, fiveYears, INSIDER_LIST, INSIDER_WINDOW_DAYS, nextHour, type EventItem, type ScreenList, type ScreenRow, type Sector } from '@pretickt/components/typologies';

export { plainName } from '@pretickt/components/format';

type Topic = 'forecast' | 'price-target' | 'peers' | 'financials' | 'insiders' | 'earnings-date' | 'dividend' | 'stock-split' | 'list' | 'earnings' | 'earnings-day' | 'dividends' | 'technicals' | 'basket' | 'sector' | 'history';
type Named = { ticker: string; name: string; logo?: string | null };

/** A company the answer names: a link with its logo ("Apple AAPL"), its card on hover. */
const who = (c: Named): Mention => mention(c.ticker, c.name, c.logo);
const and = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** A fraction as "18.2% above" / "6.3% below" / "in line with". */
const versus = (f: number) => (Math.abs(f) < 0.0005 ? 'in line with' : `${level(Math.abs(f))} ${f > 0 ? 'above' : 'below'}`);
const growth = (f: number) => (Math.abs(f) < 0.0005 ? 'flat' : `${f > 0 ? 'up' : 'down'} ${level(Math.abs(f))}`);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym} ${ym.slice(0, 4)}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const plusDays = (iso: string, n: number) => new Date(ms(iso) + n * 86_400_000).toISOString().slice(0, 10);
/** The Monday of a date's week (the week calendar's): a week's answer and its calendar ask for the same five sessions. */
const mondayOf = (iso: string) => plusDays(iso, -((new Date(ms(iso)).getUTCDay() + 6) % 7));
/** "Thursday, Oct 22": a day of the week the answer names. */
const weekday = (iso: string) => `${DAYS[new Date(ms(iso)).getUTCDay()]}, ${date(iso).replace(/, \d{4}$/, '')}`;
const SESSION = { bmo: 'before the open', amc: 'after the close' } as const;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A day's reports listed by their time, up to ten names each, the rest counted. */
const DAY_NAMES = 10;
/** EPS beats the estimate beyond 2% of it (pt-calendar's verdict, the resolver's record), and the sentence says so: pt-value counts any beat; the usual move needs four moves of the last eight. */
const SURPRISE = 0.02, REPORTS = 8, MIN_MOVES = 4;
const beat = (actual: number, est: number) => (est === 0 ? actual : (actual - est) / Math.abs(est)) > SURPRISE + 1e-9; // exactly 2% is in line: 2.04 against 2.00 divides to 0.02000000000000002
/** A company still pays while its last ex-dividend date is within this many days (a yearly payer included). */
const PAYING_DAYS = 400;
/** A payment this many days off the same day a year before is told by its date. */
const FAR_DAYS = 35;
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
/** A split's figure: "10", "1.5". */
const fig = (v: number) => String(Math.round(v * 1000) / 1000);
type Split = Extract<EventItem, { kind: 'split' }>;
const ratio = (s: Split) => `${fig(s.meta.numerator)}-for-${fig(s.meta.denominator)}`;
/** "an 8-for-1", "a 2-for-1". */
const an = (r: string) => (/^(8|11|18)(\D|$)/.test(r) ? `an ${r}` : `a ${r}`);
/** "every share became 4", "every 8 shares became 1"; ahead, "every share becomes 4". */
const became = ({ meta: { numerator, denominator } }: Split, ahead = false) =>
  `every ${denominator === 1 ? 'share' : `${fig(denominator)} shares`} ${ahead ? (denominator === 1 ? 'becomes' : 'become') : 'became'} ${fig(numerator)}`;
/** The splits a history names at most, the newest first. */
const SPLITS_NAMED = 8;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length / 2; return s.length % 2 ? s[Math.floor(m)]! : (s[m - 1]! + s[m]!) / 2; };
const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
/** Still waiting: nothing on screen yet. Not available: the na box. */
const PENDING: Said = [];
/** A sector's worth in words: "$22.4 trillion", "$640 billion". */
const worth = (v: number) => (v >= 1e12 ? `$${(v / 1e12).toFixed(1)} trillion` : `$${Math.round(v / 1e9)} billion`);

/**
 * Who leads each list, with the number it ranks by: `say` takes the sector ("Technology " on a sector page, else ""), the session and
 * the leaders already joined; `none` is the answer of an empty list, `one` of a list with one company, where a rule can leave one alone.
 */
const LISTS: Record<ScreenList, { say: (sec: string, d: string, top: Said) => Said; one?: (sec: string, d: string, it: Said) => Said; item: (r: ScreenRow) => Said; none: (sec: string, d: string) => string }> = {
  biggest_losers: { say: (sec, d, top) => say`The biggest ${sec}losers on ${d}: ${top}.`, item: (r) => say`${who(r)} ${pct(r.chg1d)}`,
    none: (sec, d) => `No ${sec}stock fell on ${d}.` },
  biggest_gainers: { say: (sec, d, top) => say`The biggest ${sec}gainers on ${d}: ${top}.`, item: (r) => say`${who(r)} ${pct(r.chg1d)}`,
    none: (sec, d) => `No ${sec}stock rose on ${d}.` },
  '52w_low': { say: (sec, d, top) => say`The largest ${sec}stocks near their 52-week low on ${d}: ${top}.`,
    one: (sec, d, it) => say`Only one ${sec}stock closed near its 52-week low on ${d}: ${it}.`, item: (r) => [who(r)],
    none: (sec, d) => `No ${sec}stock is near its 52-week low on ${d}.` },
  '52w_high': { say: (sec, d, top) => say`The largest ${sec}stocks near their 52-week high on ${d}: ${top}.`,
    one: (sec, d, it) => say`Only one ${sec}stock closed near its 52-week high on ${d}: ${it}.`, item: (r) => [who(r)],
    none: (sec, d) => `No ${sec}stock is near its 52-week high on ${d}.` },
  undervalued: { say: (sec, d, top) => say`On ${d}, the undervalued ${sec}stocks with the most upside to their average analyst target are ${top}.`,
    item: (r) => say`${who(r)} (${pct(r.ptUpside, 0)})`, none: (sec, d) => `No ${sec}stock passes the undervalued screen on ${d}.` },
  insider_buying: { say: (sec, _d, top) => say`The largest net insider buying${sec ? ` in ${sec.trim()}` : ''} over the last ${INSIDER_WINDOW_DAYS} days: ${top}.`,
    item: (r) => say`${who(r)} ${usd(r.insiderNet, { compact: true, signed: true })}`,
    none: (sec) => `No ${sec}company had net insider buying over the last ${INSIDER_WINDOW_DAYS} days.` },
  most_active: { say: (sec, d, top) => say`The most traded ${sec}stocks by dollar volume on ${d}: ${top}.`, item: (r) => [who(r)], none: (sec, d) => `No ${sec}stock traded on ${d}.` },
  largest: { say: (sec, d, top) => say`The largest ${sec}companies by market capitalization on ${d}: ${top}.`, item: (r) => say`${who(r)} ${usd(r.marketCap, { compact: true })}`,
    none: (sec, d) => `No ${sec}company is listed on ${d}.` },
  // round 16: the lists people search
  upgrades_downgrades: { say: (sec, d, top) => say`The latest analyst ${sec}upgrades and downgrades in the week to ${d}: ${top}.`,
    item: (r) => say`${who(r)} ${r.rating?.dir === 'down' ? 'downgraded' : 'upgraded'} by ${r.rating?.firm ?? 'an analyst'}`,
    none: (sec, d) => `No analyst upgraded or downgraded a ${sec}stock in the week to ${d}.` },
  golden_cross: { say: (sec, d, top) => say`${sec ? `${sec}stocks` : 'Stocks'} whose 50-day average crossed above their 200-day lately (a golden cross), as of ${d}: ${top}.`,
    one: (sec, d, it) => say`Only one ${sec}stock had a golden cross in the two weeks to ${d}: ${it}.`,
    item: (r) => say`${who(r)} (${r.cross ? date(r.cross) : 'lately'})`, none: (sec, d) => `No ${sec}stock had a golden cross in the two weeks to ${d}.` },
  death_cross: { say: (sec, d, top) => say`${sec ? `${sec}stocks` : 'Stocks'} whose 50-day average crossed below their 200-day lately (a death cross), as of ${d}: ${top}.`,
    one: (sec, d, it) => say`Only one ${sec}stock had a death cross in the two weeks to ${d}: ${it}.`,
    item: (r) => say`${who(r)} (${r.cross ? date(r.cross) : 'lately'})`, none: (sec, d) => `No ${sec}stock had a death cross in the two weeks to ${d}.` },
  low_pe: { say: (sec, d, top) => say`The profitable ${sec}stocks with the lowest P/E ratios on ${d}: ${top}.`, item: (r) => say`${who(r)} ${num(r.pe, 1)}`,
    none: (sec, d) => `No profitable ${sec}stock has a P/E on ${d}.` },
  piotroski: { say: (sec, d, top) => say`The largest ${sec}companies with a Piotroski F-score of 8 or 9 on ${d}: ${top}.`,
    item: (r) => say`${who(r)} (${r.fscore ?? '—'} of 9)`, none: (sec, d) => `No ${sec}company scores 8 or 9 on the Piotroski checks on ${d}.` },
  unusual_volume: { say: (sec, d, top) => say`The ${sec}stocks trading furthest above their usual volume on ${d}: ${top}.`,
    one: (sec, d, it) => say`Only one ${sec}stock traded at least twice its usual volume on ${d}: ${it}.`,
    item: (r) => say`${who(r)} ${num(r.volumeRatio, 1)}×`, none: (sec, d) => `No ${sec}stock traded twice its usual volume on ${d}.` },
};

/** What a page's opening can have said already (plant hub-lead.ts `ChangeKind`; the kinds without a sentence here change nothing). */
export type Told = 'report' | 'next' | 'dividend' | 'split' | (string & {});

@Component({
  selector: 'pt-answer',
  imports: [PtSay],
  // the sentence is a list (text and companies): an @if alias, never a @let — Angular stores a @let's value among its own views and,
  // cleaning up after hydration, takes a list whose second part is a company for one of them (angular/angular#59504)
  template: `
    @if (sentence(); as s) {
      @if (s.length) {<p class="pt-answer"><pt-say [parts]="s" /></p>}
    } @else {<p class="pt-na">Data not available</p>}`,
})
export class PtAnswer {
  private readonly pt = inject(Pt);
  readonly topic = input<Topic>('forecast');
  readonly ticker = input<string>();
  readonly list = input<ScreenList>('biggest_losers');
  readonly sector = input<Sector>();
  readonly month = input<string>();
  /** With `earnings`, a date: its week (Monday to Friday, as the week calendar shows it) in place of the month; with `earnings-day`, the day. */
  readonly start = input<string>();
  /**
   * The end of the first quarter stored without a business the company sold or spun off, when it is recent (the generator passes it: BD's, March 2026);
   * null, almost always. A quarter with the business is not compared with one without it.
   */
  readonly seam = input<string | null>(null);
  /**
   * On a page that says more than this answer (a company's main page, growth loop, 2026-12-29), so nothing is there twice; both default to the answer whole.
   * `told`: what the page's opening said already, left out here. `brief`: what the page's badges show (the RSI, the levels, the 52-week range) and what a
   * sentence of the answer repeats of another (a split's ratio in words, the list of them) are left out.
   */
  readonly told = input<readonly Told[]>([]);
  readonly brief = input(false);
  /** The answer in the page's own words, written by its generator from the same data (a company's main page: what changed lately): printed as it is, and nothing is asked for. */
  readonly text = input<string | null>(null);

  /** The company of a company topic, or null: each call below is made only for the topic that reads it (the page asked for the same). */
  private readonly of = (...topics: Topic[]) => (!this.text() && topics.includes(this.topic()) ? this.ticker() ?? null : null);
  /** The company's name for the company topics: the card at the top of every company page asks for it too (the same call). */
  protected readonly company = this.pt.company(() => {
    const t = this.of('forecast', 'price-target', 'peers', 'financials', 'insiders', 'technicals', 'earnings-date', 'dividend', 'stock-split', 'history');
    return t ? { ticker: t } : null;
  });
  // the history page's statistics (pt-stats asks the same)
  protected readonly stats = this.pt.stats(() => { const t = this.of('history'); return t ? { ticker: t } : null; });
  protected readonly basket = this.pt.basket(() => { const t = this.of('basket'); return t ? { ticker: t } : null; });
  protected readonly sectorBasket = this.pt.sector(() => { const s = this.sector(); return this.topic() === 'sector' && s ? { sector: s } : null; });
  protected readonly analysts = this.pt.analysts(() => { const t = this.of('forecast', 'price-target'); return t ? { ticker: t, window: '1y' } : null; });
  protected readonly rating = this.pt.metric(() => { const t = this.of('forecast', 'price-target'); return t ? { ticker: t, metrics: ['pt_upside', 'consensus'] } : null; });
  protected readonly peers = this.pt.screen(() => { const t = this.of('peers'); return t ? { scope: { peersOf: t }, limit: 12 } : null; });
  // the same rule asked for three alone: the table is by market cap, and its first three can be the furthest (Uber's hid DoorDash and Lyft)
  protected readonly closest = this.pt.screen(() => { const t = this.of('peers'); return t ? { scope: { peersOf: t }, limit: 4 } : null; });
  protected readonly quarters = this.pt.fundamentals(() => { const t = this.of('financials'); return t ? { ticker: t, periods: 12 } : null; });
  protected readonly insiders = this.pt.insider(() => { const t = this.of('insiders'); return t ? { ticker: t, days: 365 } : null; });
  // five years of the company's dividends and the next 120 days, where a declared one is
  protected readonly payouts = this.pt.events(() => { const t = this.of('dividend'); return t ? { scope: { by: 'ticker' as const, ticker: t, range: '5y' as const, ahead: 120 }, kinds: ['dividend' as const] } : null; });
  // the last close, for the yield: the three months the company's header above draws (the same call)
  protected readonly recent = this.pt.priceSeries(() => { const t = this.of('dividend'); return t ? { tickers: [t], range: '3m' as const } : null; });
  // every split on record, whatever its date
  protected readonly splits = this.pt.events(() => { const t = this.of('stock-split'); return t ? { scope: { by: 'splits' as const, ticker: t }, kinds: ['split' as const] } : null; });
  // two years of the company's reports (about eight) and the next 120 days, where its next date is
  protected readonly reports = this.pt.events(() => { const t = this.of('earnings-date'); return t ? { scope: { by: 'ticker' as const, ticker: t, range: '2y' as const, ahead: 120 }, kinds: ['earnings' as const] } : null; });
  // the year's daily bars of the hub's price chart (pt-price-events asks the same): the averages and the range come from them
  protected readonly bars = this.pt.priceSeries(() => { const t = this.of('technicals'); return t ? { tickers: [t], range: '1y', interval: '1d', rebase: false } : null; });
  /** the 52-week range the company card shows beside the answer: traded highs and lows (the series' bars are adjusted for dividends) */
  protected readonly range52 = this.pt.metric(() => { const t = this.of('technicals'); return t ? { ticker: t, metrics: ['range_52w', 'rsi14', 'support', 'resistance'] } : null; });
  protected readonly leaders = this.pt.screen(() => {
    if (this.topic() !== 'list') return null;
    const s = this.sector();
    return { scope: s ? { list: this.list(), sector: s } : { list: this.list() }, limit: 20 };
  });
  // the same call as pt-calendar's under it (its kind with the market dates): the page carries one month (or one week), not two
  protected readonly calendar = this.pt.events(() => {
    const t = this.topic(), m = this.month(), w = this.week();
    if (w) return { scope: { by: 'dates' as const, from: w, to: plusDays(w, 4) }, kinds: ['earnings' as const, 'macro' as const] };
    return (t === 'earnings' || t === 'dividends') && m
      ? { scope: { by: 'universe' as const, month: m }, kinds: [t === 'earnings' ? 'earnings' as const : 'dividend' as const, 'macro' as const] } : null;
  });
  /** The Monday of the week an earnings answer is about (`start` with `earnings` or `earnings-day`), else null: a month's answer. */
  private readonly week = computed(() => {
    const t = this.topic(), s = this.start();
    return (t === 'earnings' || t === 'earnings-day') && s && ISO_DAY.test(s) ? mondayOf(s) : null;
  });

  /** The answer: a sentence (or two); null when the data is not available (or the placement lacks the company or month its topic needs); '' while it is on its way. */
  protected readonly sentence = computed((): Said | null => {
    const own = this.text();
    if (own) return say`${own}`;
    switch (this.topic()) {
      case 'forecast': case 'price-target': return this.target();
      case 'peers': return this.peerAnswer();
      case 'financials': return this.quarterAnswer();
      case 'insiders': return this.insiderAnswer();
      case 'earnings-date': return this.earningsDateAnswer();
      case 'dividend': return this.dividendAnswer();
      case 'stock-split': return this.splitAnswer();
      case 'list': return this.listAnswer();
      case 'technicals': return this.technicalsAnswer();
      case 'basket': return this.basketAnswer();
      case 'sector': return this.sectorAnswer();
      case 'history': return this.historyAnswer();
      default: return this.calendarAnswer();
    }
  });

  /** The page's company as a mention ("Nvidia NVDA" with its logo; the ticker alone without a name); undefined while it is on its way. */
  private named(t: string): Mention | undefined {
    const c = this.company.value();
    return c === undefined ? undefined : mention(t, c?.name ?? null, c?.logo ?? null);
  }

  /** A stock's last five years in three facts: how often it closed a month higher, where it stands against its high, its deepest fall. */
  private historyAnswer(): Said | null {
    const s = this.stats.value(), t = this.ticker();
    if (!t) return null;
    if (s === undefined) return PENDING;
    if (s === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    // 1,260 closes reaching further back than five years (gaps in the stored prices: BMNR's to Aug 20, 2020) say since when, as a shorter history (2026-12-20)
    const five = fiveYears(s), win = five ? 'in the last five years' : `since ${date(s.since)}`, up = s.months.filter((m) => m.change > 0).length;
    const last = s.path.at(-1)?.c ?? s.high.close, off = last / s.high.close - 1;
    const high = five ? `its 5-year high close of ${money(s.high.close)} (${date(s.high.date)})` : `its highest close since then, ${money(s.high.close)} (${date(s.high.date)})`;
    const where = Math.abs(off) < 0.0005 ? `It is at ${high}.` : `It is ${level(-off)} below ${high}.`;
    const my = (iso: string) => date(iso).replace(/ \d+,/, ''), f = s.deepestFall;
    // a fall whose start is only the five years' opening is counted from their start, not from a high (growth loop, 2026-12-12)
    const start = f.opening === true, b = start ? f.before : undefined;
    const fall = f.size < 0 ? ` Its deepest fall${start ? `, counted from ${five ? 'the start of the five years' : date(s.since)},` : ' from a high'} was ${pct(f.size)} (${my(f.from) === my(f.to) ? `in ${my(f.to)}` : `${my(f.from)} → ${my(f.to)}`}), ${f.back ? `made back by ${my(f.back)}` : 'not made back yet'}.` +
      (b && b.size < f.size ? ` From its high close of ${date(b.from)}, before ${five ? 'the five years' : date(s.since)}, it was ${pct(b.size)}${b.to === f.to ? '' : ` (to ${my(b.to)})`}.` : '') : '';
    return say`${n} closed a month higher ${up} times out of ${s.months.length} ${win}. ${where}${fall}`;
  }

  /** What a fund holds and what the targets on its covered share say: facts, never a yes or a no; under 80% no figure at all. */
  private basketAnswer(): Said | null {
    const b = this.basket.value(), t = this.ticker();
    if (!t) return null;
    if (b === undefined) return PENDING;
    if (b === null) return null;
    const top = b.holdings[0], who = b.group === 'Market' ? `${t}, which ${b.tracks},` : t;
    const held = top ? say`${who} holds ${many(b.fund.holdings ?? b.holdings.length, 'stock')}; the largest is ${top.ticker ? mention(top.ticker, top.name, top.logo) : commonName(top.name)} at ${level(top.weight)}. ` : say``;
    const figure = b.state === 'low' ? `We cover ${level(b.coverage, 0)} of this fund, under the 80% our basket figures need. `
      : b.target ? `Analysts' targets on the ${level(b.target.share, 0)} of the fund we cover average ${pct(b.target.upside)}, which would put it at ${money(b.target.price)}. ` : '';
    return say`${held}${figure}pretickt does not say whether to buy or sell.`;
  }

  /** A sector's companies, what they are worth, the largest, what the targets on them average: facts, never a yes or a no. */
  private sectorAnswer(): Said | null {
    const b = this.sectorBasket.value();
    if (!this.sector()) return null;
    if (b === undefined) return PENDING;
    if (b === null) return null;
    // its largest company, its share classes merged (GOOG and GOOGL are one Alphabet)
    const top = b.top[0];
    const largest = top?.ticker ? say`; the largest is ${mention(top.ticker, top.name, top.logo)} at ${level(top.weight)}` : say``;
    const figure = b.target ? ` Analysts' targets on them average ${pct(b.target.upside)}.` : '';
    return say`${b.name} on pretickt: ${many(b.companies, 'company', 'companies')} worth ${worth(b.value)}${largest}.${figure} pretickt does not say whether to buy or sell.`;
  }

  private target(): Said | null {
    const a = this.analysts.value(), t = this.ticker();
    if (!t) return null;
    if (a === undefined) return PENDING;
    if (a === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const text = this.rating.value()?.find((m) => m.key === 'consensus')?.text;
    const rating = text ? ` Rating consensus: ${text}.` : '';
    const s = a.summary;
    if (!s || !finite(a.price) || a.price <= 0) return say`No analyst published a price target for ${n} in the last 12 months.${rating}`;
    const vs = `${versus(s.mean / a.price - 1)} the last close of ${money(a.price)} on ${date(a.asOf)}`;
    if (this.topic() === 'forecast')
      return say`The average 12-month analyst price target for ${n} is ${money(s.mean)}, ${vs}; targets range from ${money(s.low)} to ${money(s.high)}.${rating}`;
    const firms = s.n === 1 ? 'the one analyst firm that published one' : `the ${s.n} analyst firms that published one`;
    const range = `Targets range from ${money(s.low)} to ${money(s.high)}, with a median of ${money(s.median)}.${rating}`;
    return say`The average price target of ${firms} in the last 12 months is ${money(s.mean)} for ${n}, ${vs}. ${range}`;
  }

  /**
   * The close against its 200- and 50-day moving averages (simple, on the daily closes) and its 52-week high and low — the company
   * card's, else the bars' own highs and lows; a listing younger than 200 sessions has the 50-day only, younger than a year its range
   * since its first session.
   */
  private technicalsAnswer(): Said | null {
    const s = this.bars.value(), card = this.range52.value(), t = this.ticker();
    if (!t) return null;
    if (s === undefined || card === undefined) return PENDING;
    const pts = s?.[0]?.points ?? [];
    if (!pts.length) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    // too few sessions for an average (a company just listed, or one whose history starts at a separation): it says so
    if (pts.length < 50) return say`${n} closed at ${money(pts.at(-1)!.c)} on ${date(pts.at(-1)!.t)}. Its price history here has ${many(pts.length, 'session')}: too few for its moving averages, which need 50.`;
    const last = pts.at(-1)!, c = last.c, avg = (k: number) => pts.slice(-k).reduce((a, p) => a + p.c, 0) / k;
    const ma50 = avg(50), ma200 = pts.length >= 200 ? avg(200) : null;
    const year = pts.slice(-252), traded = card?.find((m) => m.key === 'range_52w')?.range;
    const hi = traded?.hi ?? Math.max(...year.map((p) => p.h)), lo = traded?.lo ?? Math.min(...year.map((p) => p.l));
    const fifty = `${versus(c / ma50 - 1)} its 50-day moving average of ${money(ma50)}`;
    const mas = ma200 === null ? fifty : `${versus(c / ma200 - 1)} its 200-day moving average of ${money(ma200)} and ${fifty}`;
    const range = pts.length >= 252 ? `its 52-week high of ${money(hi)}; its 52-week low is ${money(lo)}`
      : `its high since ${date(year[0]!.t)} of ${money(hi)}; its low since then is ${money(lo)}`;
    // the technicals page's figures, as the badges read them (2026-11-17): the RSI and how far the nearest levels are
    const v = (k: string) => card?.find((m) => m.key === k)?.value ?? null, rsi = v('rsi14'), sup = v('support'), res = v('resistance');
    const away = (x: number) => `${pct(Math.abs(x)).replace('+', '')}`;
    const levels = [sup != null ? `its nearest support is ${away(sup)} below the price` : null, res != null ? (sup != null ? `its nearest resistance ${away(res)} above` : `its nearest resistance is ${away(res)} above the price`) : null].filter(Boolean).join(' and ');
    if (this.brief()) return say`${n} closed at ${money(c)} on ${date(last.t)}, ${mas}.`;
    const tech = rsi == null ? (levels ? ` ${levels.charAt(0).toUpperCase()}${levels.slice(1)}.` : '') : ` Its 14-day RSI is ${Math.round(rsi)}${levels ? `; ${levels}` : ''}.`;
    return say`${n} closed at ${money(c)} on ${date(last.t)}, ${mas}. It is ${versus(c / hi - 1)} ${range}.${tech}`;
  }

  private peerAnswer(): Said | null {
    const p = this.peers.value(), near = this.closest.value(), t = this.ticker();
    if (!t) return null;
    if (p === undefined || near === undefined) return PENDING;
    if (p === null || near === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const self = p.rows.find((r) => r.self || r.ticker === t);
    const others = p.rows.filter((r) => r !== self);
    if (!others.length) return say`${n} has no tracked peer in its industry or sector.`;
    let s = say`The peers of ${n} by industry and size include ${andSaid(near.rows.filter((r) => !r.self && r.ticker !== t).slice(0, 3).map((r) => [who(r)]))}.`;
    if (self && finite(self.marketCap)) {
      const rank = p.rows.filter((r) => finite(r.marketCap) && r.marketCap > self.marketCap!).length + 1;
      const pes = others.map((r) => r.pe).filter((v): v is number => finite(v) && v > 0);
      const pe = finite(self.pe) && self.pe > 0 && pes.length ? `; its P/E of ${self.pe >= 999.95 ? 'over 999' : num(self.pe, 1)} compares with a median of ${num(median(pes), 1)} for its peers` : '';
      s = say`${s} Among these ${p.rows.length} companies ${n} ranks ${ordinal(rank)} by market cap (${usd(self.marketCap, { compact: true })})${pe}.`;
    }
    return s;
  }

  private quarterAnswer(): Said | null {
    const f = this.quarters.value(), t = this.ticker();
    if (!t) return null;
    if (f === undefined) return PENDING;
    if (f === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const q = f.periods.at(-1);
    if (!q) return say`No quarterly results are available for ${n}.`;
    const per = f.periodsPerYear ?? 4, cur = f.currency, span = per === 2 ? 'half-year' : 'quarter';
    const ago = f.periods.length > per ? f.periods.at(-1 - per)! : null;
    const seam = this.seam(), alike = !(seam && ago && ago.period < seam && q.period >= seam);
    const yoy = alike && finite(q.revenue) && finite(ago?.revenue) && ago.revenue > 0 ? `, ${growth(q.revenue / ago.revenue - 1)} from a year earlier` : '';
    const lead = finite(q.revenue)
      ? say`${n} reported revenue of ${cash(q.revenue, cur, { compact: true })} for the ${span} ended ${date(q.period)} (${q.fiscal})${yoy}.`
      : say`The latest reported ${span} of ${n} ended ${date(q.period)} (${q.fiscal}).`;
    const parts = [finite(q.eps) ? `diluted GAAP EPS of ${cash(q.eps, cur, { digits: 2 })}` : '', finite(q.fcf) ? `free cash flow of ${cash(q.fcf, cur, { compact: true })}` : '',
      finite(q.netMargin) ? `a net margin of ${level(q.netMargin)}` : ''].filter(Boolean);
    return parts.length ? say`${lead} It posted ${and(parts)}.` : lead;
  }

  private insiderAnswer(): Said | null {
    const ins = this.insiders.value(), t = this.ticker();
    if (!t) return null;
    if (ins === undefined) return PENDING;
    if (ins === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const trades = ins.items.filter((i) => i.type === 'buy' || i.type === 'sell');
    if (!ins.items.length && ins.filed === false) return say`No SEC Form 4 filing by the officers and directors of ${n} is on record here, so their trades are not known.`;
    // a list that stops at its longest starts on its oldest day, not twelve months ago (Verizon, Walmart, Snowflake on www, 2026-12-23)
    const since = ins.items.length >= INSIDER_LIST ? date(ins.items.reduce((a, i) => (i.date < a ? i.date : a), ins.items[0]!.date)) : null;
    if (!trades.length) return say`No purchase or sale of ${n} stock by its officers and directors ${since ? `has been reported since ${since}` : 'was reported in the last 12 months'}.`;
    const side = (type: 'buy' | 'sell', one: string) => {
      const list = trades.filter((i) => i.type === type);
      const value = list.reduce((s, i) => s + (i.value ?? 0), 0);
      // «no purchases», never «0 purchases» (335 companies on www, 2026-11-15); «reported», never «open-market»: codes P and S cover offerings and private deals
      if (!list.length) return `no ${one}s`;
      return `${many(list.length, one)}${value > 0 ? ` worth ${usd(value, { compact: true })}` : ''}`;
    };
    const last = [...trades].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0]!;
    const latest = `The latest: ${last.name}${last.title ? ` (${last.title})` : ''} ${last.type === 'buy' ? 'bought' : 'sold'} ${num(last.shares, 0)} shares` +
      `${finite(last.price) && last.price > 0 ? ` at ${money(last.price)}` : ''} on ${date(last.date)}.`;
    return say`${since ? `Since ${since}` : 'In the last 12 months'} ${n} insiders reported ${side('buy', 'purchase')} and ${side('sell', 'sale')} on SEC Form 4. ${latest}`;
  }

  private listAnswer(): Said | null {
    const l = this.leaders.value();
    if (l === undefined) return PENDING;
    if (l === null) return null;
    const rule = LISTS[this.list()] ?? LISTS.biggest_losers;
    const sec = this.sector() ? `${this.sector()} ` : '', d = date(l.asOf);
    if (l.rows.length === 1 && rule.one) return rule.one(sec, d, rule.item(l.rows[0]!));
    return l.rows.length ? rule.say(sec, d, andSaid(l.rows.slice(0, 3).map(rule.item))) : [rule.none(sec, d)];
  }

  /**
   * When the company reports next (its time, whether it confirmed the date), what analysts expect, its record against the EPS estimate and
   * the stock's usual move the session after, over its last eight reports, then the last report's numbers.
   */
  private earningsDateAnswer(): Said | null {
    const e = this.reports.value(), t = this.ticker();
    if (!t) return null;
    if (e === undefined) return PENDING;
    if (e === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const short = n.name ? commonName(n.name) : t;
    const items = e.items.filter((i): i is Extract<EventItem, { kind: 'earnings' }> => i.kind === 'earnings' && i.ticker === t);
    if (!items.length) return say`No earnings report of ${n} is on record yet.`;
    // the latest session's own report still counts as next until its numbers are in (the page is built that evening)
    const next = items.find((i) => i.date > e.asOf || (i.date === e.asOf && !finite(i.meta.epsActual) && !i.meta.withheld));
    const past = items.filter((i) => i !== next && i.date <= e.asOf && (finite(i.meta.epsActual) || finite(i.meta.move) || i.meta.withheld)).slice(-REPORTS);
    let lead: Said;
    if (next) {
      const m = next.meta, hour = nextHour(next, past), when = `${weekday(next.date)}, ${next.date.slice(0, 4)}${hour ? `, ${SESSION[hour]}` : ''}`;
      const sure = m.confirmed === true ? ', a date the company has confirmed' : ', an estimated date the company has not confirmed yet';
      const eps = finite(m.epsEst) ? `EPS of ${money(m.epsEst)}` : null, rev = finite(m.revEst) ? `revenue of ${usd(m.revEst, { compact: true })}` : null;
      const expect = eps || rev ? ` Analysts expect ${eps && rev ? `${eps} on ${rev}` : eps ?? rev}.` : '';
      lead = say`${n} reports its next earnings on ${when}${sure}.${expect}`;
    } else lead = say`${n} has not scheduled its next earnings report yet.`;
    const rated = past.filter((i) => finite(i.meta.epsActual) && finite(i.meta.epsEst));
    const moves = past.map((i) => i.meta.move).filter(finite);
    const usual = moves.length >= MIN_MOVES ? `, and the stock moved ±${level(moves.reduce((s, m) => s + Math.abs(m), 0) / moves.length)} on average the session after` : '';
    const record = rated.length ? ` ${short} beat the EPS estimate by more than 2% in ${rated.filter((i) => beat(i.meta.epsActual!, i.meta.epsEst!)).length} of its last ${many(rated.length, 'report')}${rated.length < past.length ? ' with comparable figures' : ''}${usual}.` : '';
    const last = past.at(-1);
    let lastSaid = '';
    if (last) {
      const m = last.meta, parts: string[] = [];
      if (finite(m.epsActual)) parts.push(`EPS of ${money(m.epsActual)}${finite(m.epsEst) ? ` against ${money(m.epsEst)} expected` : ''}`);
      if (finite(m.revActual)) parts.push(`revenue of ${usd(m.revActual, { compact: true })}${finite(m.revEst) ? ` against ${usd(m.revEst, { compact: true })}` : ''}`);
      // the move is the session the report reached (plant reactionAt): that day's before the open (ADI's of Nov 24, 2026 read «the next
      // session»), the next one's after the close, the larger of the two when the time is unknown
      // a report dated on a Saturday or a Sunday (Berkshire's) reached the session after it, whatever its hour
      const closed = [0, 6].includes(new Date(`${last.date}T00:00:00Z`).getUTCDay());
      const reached = m.time === 'amc' || closed ? 'the next session' : m.time === 'bmo' ? 'that session' : 'after the report';
      const move = finite(m.move) ? `; the stock ${Math.abs(m.move) < 0.0005 ? 'was flat' : `${m.move > 0 ? 'rose' : 'fell'} ${level(Math.abs(m.move))}`} ${reached}` : '';
      if (parts.length) lastSaid = ` The last report, on ${date(last.date)}: ${and(parts)}${move}.`;
    }
    if (this.told().includes('report')) lastSaid = '';
    if (next && this.told().includes('next')) {
      const eps = finite(next.meta.epsEst) ? `EPS of ${money(next.meta.epsEst)}` : null, rev = finite(next.meta.revEst) ? `revenue of ${usd(next.meta.revEst, { compact: true })}` : null;
      const ahead = eps || rev ? say`For the next report of ${n}, analysts expect ${eps && rev ? `${eps} on ${rev}` : eps ?? rev!}.` : null;
      if (ahead || record || lastSaid) return ahead ? say`${ahead}${record}${lastSaid}` : say`${`${record}${lastSaid}`.trim()}`;
    }
    return say`${lead}${record}${lastSaid}`;
  }

  /**
   * Whether the company pays a dividend: its latest payment against the one a year earlier, the next one once declared, what the last
   * 12 months add up to and the yield on the last close. One that stopped says when it last paid.
   */
  private dividendAnswer(): Said | null {
    const e = this.payouts.value(), t = this.ticker();
    if (!t) return null;
    if (e === undefined) return PENDING;
    if (e === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const all = e.items.filter((i): i is Extract<EventItem, { kind: 'dividend' }> => i.kind === 'dividend' && i.ticker === t);
    if (!all.length) return say`${n} has paid no dividend in the last five years.`;
    const past = all.filter((i) => i.date <= e.asOf), next = all.find((i) => i.date > e.asOf), last = past.at(-1);
    const paid = (i: { meta: { payDate: string | null } }, word: string) => (i.meta.payDate ? `${word} ${date(i.meta.payDate)}` : '');
    const coming = next ? ` The next is ${amount(next.meta.amount)} a share: ex-dividend on ${weekday(next.date)}, ${next.date.slice(0, 4)}${paid(next, ', paid')}; shares bought before the ex-dividend date receive it.` : '';
    if (!last) return say`${n} has declared a dividend.${coming}`;
    const was = `with ex-dividend date ${date(last.date)}`;
    if (!next && last.date < plusDays(e.asOf, -PAYING_DAYS)) return say`${n} paid its last dividend, ${amount(last.meta.amount)} a share, ${was}; it has paid none since.`;
    // silent past its rhythm: what it paid, and no yield, which would read as one that goes on
    if (dividendSilent(all, e.asOf)) {
      const year = dividendYear(past, e.asOf);
      return say`${n} paid its latest dividend, ${amount(last.meta.amount)} a share, ${was}${paid(last, ' and payment on')}. It has had no ex-dividend date since.${year.length ? ` Over the last 12 months it paid ${money(year.reduce((a, i) => a + i.meta.amount, 0))} a share in ${many(year.length, 'payment')}.` : ''}`;
    }
    // like with like (values.ts): the payment of the same time a year before; at another rhythm, or with none, a year's sum against the year before it
    const c = dividendChange(past), by = c?.kind === 'payment' ? c.now.meta.amount / c.before.meta.amount : 1;
    // an ex-date that moved far from the day a year before is named: Ferguson's of Nov 20, 2026 has its place taken a year earlier by Jan 2, 2026
    const far = c?.kind === 'payment' && Math.abs(daysBetween(c.before.date, c.now.date) - 365) > FAR_DAYS ? date(c.before.date) : null, then = far ? `on ${far}` : 'a year earlier';
    const change = c?.kind !== 'payment' ? '' : `${c.extra ? `. It came apart from its regular dividend: ${amount(c.now.meta.amount)} with ex-dividend date ${date(c.now.date)}` : ''}${
      Math.abs(by - 1) < 0.0005 ? `, the same as ${then}`
      // a payment that at least doubled reads by its amounts, not as "up 2,400.0%"
      : by >= 2 ? `, up from ${amount(c.before.meta.amount)} ${then}` : `, ${growth(by - 1)} from ${amount(c.before.meta.amount)} ${then}`}`;
    const rhythm = c?.kind === 'rhythm' ? ` It now pays ${c.now}; a year earlier it paid ${c.was}.` : '';
    const year = dividendYear(past, e.asOf), sum = year.reduce((a, i) => a + i.meta.amount, 0);
    const close = this.recent.value()?.[0]?.points.at(-1)?.c;
    const yielding = finite(close) && close > 0 ? `, a yield of ${level(sum / close)} on the last close of ${money(close)}` : '';
    if (year.length && this.told().includes('dividend')) return say`Over the last 12 months ${n} paid ${money(sum)} a share in ${many(year.length, 'payment')}${yielding}.`;
    const yearAgo = plusDays(e.asOf, -365), old = c?.kind === 'rhythm' || c?.kind === 'none' ? dividendYear(past.filter((i) => i.date <= yearAgo), yearAgo).filter((i) => !year.includes(i)) : [];
    const against = old.length && all[0]!.date <= plusDays(yearAgo, -365) ? ` In the 12 months before, it paid ${money(old.reduce((a, i) => a + i.meta.amount, 0))} in ${many(old.length, 'payment')}.` : '';
    const total = year.length ? ` Over the last 12 months it paid ${money(sum)} a share in ${many(year.length, 'payment')}${yielding}.${against}` : '';
    return say`${n} pays a dividend: ${amount(last.meta.amount)} a share at its latest payment, ${was}${paid(last, ' and payment on')}${change}.${rhythm}${coming}${total}`;
  }

  /**
   * The company's stock splits. A split on record ahead is the news: it comes first. With none ahead, the last split first (most readers look for the history, 2026-12-29),
   * then that none is upcoming, with the data's date («will nucor stock split», Search Console, 2026-12-25), then every one. The answer is the page's search
   * snippet too, and both halves fit it: what a share became comes after them.
   */
  private splitAnswer(): Said | null {
    const e = this.splits.value(), t = this.ticker();
    if (!t) return null;
    if (e === undefined) return PENDING;
    if (e === null) return null;
    const n = this.named(t);
    if (n === undefined) return PENDING;
    const all = e.items.filter((i): i is Split => i.kind === 'split' && i.ticker === t && i.meta.numerator > 0 && i.meta.denominator > 0);
    const past = all.filter((i) => i.date <= e.asOf), next = all.find((i) => i.date > e.asOf), last = past.at(-1), d = date(e.asOf);
    if (!last && !next) return say`No stock split of ${n} is on record, past or upcoming, as of ${d}.`;
    const reverse = (i: Split) => i.meta.numerator < i.meta.denominator;
    const ahead = next ? say`${n} has ${an(ratio(next))} ${reverse(next) ? 'reverse' : 'stock'} split on record for ${date(next.date)}; ${became(next, true)}. The record is as of ${d}.` : null;
    if (!last) return say`${ahead!} It is its first split on record.`;
    const named = [...past].reverse().slice(0, SPLITS_NAMED).map((i) => `${ratio(i)} on ${date(i.date)}`);
    // what one share became is not said across a business handed out or an exchange of shares (events@1 `apart`)
    const worth = past.some((i) => i.meta.apart) ? 0 : past.reduce((a, i) => a * (i.meta.numerator / i.meta.denominator), 1);
    const history = past.length < 2 ? '' : ` It has split ${past.length} times since ${past[0]!.date.slice(0, 4)}: ${and(named)}${past.length > SPLITS_NAMED ? ' and earlier ones' : ''}.` +
      (worth > 1 ? ` One share held before the first of them is ${fig(worth)} shares today.` : '');
    const when = `${ratio(last)} on ${date(last.date)}${reverse(last) ? ', a reverse split' : ''}`;
    if (this.brief()) {
      const held = past.length > 1 && worth > 1 ? `; one share held before the first of them is ${fig(worth)} shares today` : '';
      const count = past.length > 1 ? ` It has split ${past.length} times since ${past[0]!.date.slice(0, 4)}${held}.` : '';
      if (!this.told().includes('split')) return ahead ? say`${ahead} It last split ${when}.${count}` : say`${n} last split its stock ${when}. No upcoming stock split is on record as of ${d}.${count}`;
      // the opening told the split ahead, or the last one: here only the others
      const others = ahead ? past : past.slice(0, -1), before = others.at(-1);
      return before ? say`Before that ${n} split its stock ${ratio(before)} on ${date(before.date)}${reverse(before) ? ', a reverse split' : ''}.${count}` : say`No other split of ${n} is on record as of ${d}.`;
    }
    return ahead ? say`${ahead} It last split ${when}; ${became(last)}.${history}`
      : say`${n} last split its stock ${when}. No upcoming stock split is on record as of ${d}. In the last split ${became(last)}.${history}`;
  }

  /** The earnings of a week, or of one day: the calendar's five sessions, the day's reports by their time. */
  private weekAnswer(w: string): Said | null {
    const e = this.calendar.value(), day = this.topic() === 'earnings-day' ? this.start()! : null;
    if (e === undefined) return PENDING;
    if (e === null) return null;
    const items = e.items.filter((i): i is Extract<EventItem, { kind: 'earnings' }> => i.kind === 'earnings' && (day ? i.date === day : i.date >= w && i.date <= plusDays(w, 4)));
    const bySize = (a: { mcap: number | null }, b: { mcap: number | null }) => (b.mcap ?? 0) - (a.mcap ?? 0);
    const companies = new Set(items.map((i) => i.ticker)).size;
    if (day) {
      const label = `${weekday(day)}, ${day.slice(0, 4)}`;
      if (!items.length) return [`No earnings report is scheduled for ${label}.`];
      const groups = ([['bmo', 'Before the open'], ['amc', 'After the close'], [null, 'Time not announced']] as const).map(([time, head]) => {
        const list = items.filter((i) => i.meta.time === time).sort(bySize);
        const rest = list.length - DAY_NAMES;
        return list.length ? say` ${head}: ${andSaid([...list.slice(0, DAY_NAMES).map((i) => [who(i)] as Said), ...(rest > 0 ? [[`${rest} more`] as Said] : [])])}.` : say``;
      });
      return say`${many(companies, 'company reports', 'companies report')} earnings on ${label}.${groups[0]}${groups[1]}${groups[2]}`;
    }
    if (!items.length) return [`No earnings report is scheduled for the week of ${date(w)} yet.`];
    const top = [...items].sort(bySize).slice(0, 3).map((i) => say`${who(i)} on ${weekday(i.date)}${i.meta.time ? ` ${SESSION[i.meta.time]}` : ''}`);
    const days = new Map<string, number>();
    for (const i of items) days.set(i.date, (days.get(i.date) ?? 0) + 1);
    const [busiest, n] = [...days].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))[0]!;
    return say`${many(companies, 'company reports', 'companies report')} earnings the week of ${date(w)}. The largest: ${andSaid(top)}. The busiest day is ${weekday(busiest)}, with ${many(n, 'report')}.`;
  }

  private calendarAnswer(): Said | null {
    const e = this.calendar.value(), m = this.month(), w = this.week();
    if (w) return this.weekAnswer(w);
    if (this.topic() === 'earnings-day') return null;
    if (!m) return null;
    if (e === undefined) return PENDING;
    if (e === null) return null;
    const kind = this.topic() === 'earnings' ? 'earnings' : 'dividend';
    const items = e.items.filter((i): i is Extract<EventItem, { kind: 'earnings' | 'dividend' }> => i.kind === kind && i.date.startsWith(m));
    const label = monthName(m);
    if (!items.length) return [kind === 'earnings' ? `No earnings report is scheduled for ${label} yet.` : `No ex-dividend date is scheduled for ${label} yet.`];
    const companies = new Set(items.map((i) => i.ticker)).size;
    const bySize = (a: { mcap: number | null }, b: { mcap: number | null }) => (b.mcap ?? 0) - (a.mcap ?? 0);
    if (kind === 'dividend') {
      const top = [...items].sort(bySize).slice(0, 3);
      return say`${many(companies, 'company goes', 'companies go')} ex-dividend in ${label}. The largest: ${andSaid(top.map((i) =>
        say`${who(i)} ${i.kind === 'dividend' ? amount(i.meta.amount) : ''} on ${date(i.date)}`))}.`;
    }
    const days = new Map<string, typeof items>();
    for (const i of items) days.set(i.date, [...(days.get(i.date) ?? []), i]);
    const [day, list] = [...days].sort(([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : 1))[0]!;
    const top = [...list].sort(bySize).slice(0, 3);
    const busiest = `The busiest day is ${date(day)}, with ${many(list.length, 'report')}${list.length === 1 ? ':' : ', among them'}`;
    return say`${many(companies, 'company reports', 'companies report')} earnings in ${label}. ${busiest} ${andSaid(top.map((i) => [who(i)]))}.`;
  }
}
