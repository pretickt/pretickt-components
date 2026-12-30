/**
 * Why did this stock move today: the whole market, its sector, or something specific to the company? While the market is open, today's
 * move so far (prices 15 minutes late), the news since the last close and the results just reported.
 * @version 2.7.0
 * @evidence DataForSEO: "why is <ticker> stock down today" family (launch/data/08c-serp-why-is-stock-down-today.json, 10a-why-moving-ticker.json)
 * @evidence beta: news spike detector (market-relative story spikes, validated 1.92x abnormal move)
 */
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Pt, PtLive } from '@pretickt/components/context';
import { PtSay, PtToggles } from '@pretickt/components/ds';
import { date, href, level, mention, money, num, pct, say, tone, usd, type Said } from '@pretickt/components/format';
import { SENTIMENT_FLAT, type MoveBreakdown } from '@pretickt/components/typologies';

type Window = '1d' | '5d' | '1m';
const FLAT = 0.0005;
const BAR = { pos: 'pt-bd-bar pt-bd-pos', neg: 'pt-bd-bar pt-bd-neg', flat: 'pt-bd-bar pt-bd-flat', na: 'pt-bd-bar pt-bd-na' } as const;
const DOT = { pos: 'pt-dot-pos', neg: 'pt-dot-neg', flat: 'pt-dot-flat', na: 'pt-dot-na' } as const;
const verb = (v: number) => (Math.abs(v) < FLAT ? 'was flat' : `${v > 0 ? 'rose' : 'fell'} ${level(Math.abs(v))}`);
/** The same, for a session still open. */
const verbNow = (v: number, plural = false) => `${plural ? 'are' : 'is'} ${Math.abs(v) < FLAT ? 'flat' : `${v > 0 ? 'up' : 'down'} ${level(Math.abs(v))}`}`;
const WHEN_REPORTED = { amc: 'after the close on', bmo: 'before the open on' } as const;
/** The largest of the three parts (the typology's rule, which the browser bundle does not carry). */
const driverOf = (market: number, sector: number, specific: number) => {
  const a = [Math.abs(market), Math.abs(sector), Math.abs(specific)], i = a.indexOf(Math.max(...a));
  return i === 0 ? 'market' : i === 1 ? 'sector' : 'stock';
};
/** A fraction in tenths of a point, the precision the card shows. */
const tenths = (v: number) => Math.round(v * 1000);
/** A bar's place on the track, in % of its width, to four decimals. */
const at = (v: number) => `${Math.round(v * 1e4) / 1e4}%`;
/** Percentage points between two moves: «2.1 points». */
const points = (d: number) => `${num(Math.abs(d) / 10, 1)} point${Math.abs(d) === 10 ? '' : 's'}`;
/** Under this gap (in tenths) a stock moved with its sector. */
const WITH = 5;
/** A session is unusual for a stock at twice its middle daily move, and at 2% at least. */
const UNUSUAL = { least: 0.02, times: 2 } as const;
const surprise = (a: number, e: number | null) => (e != null && e > 0 ? ` (${pct(a / e - 1)})` : '');
const when = (m: MoveBreakdown) =>
  m.window === '1d' ? `on ${date(m.asOf)}` : `over the ${m.window === '5d' ? 'five sessions' : 'month'} to ${date(m.asOf)}`;

@Component({
  selector: 'pt-why-today',
  imports: [PtSay, PtToggles],
  template: `
    @let m = move.value();
    @if (m === null) {<p class="pt-na">Data not available</p>}
    @else if (m) {
      <section class="pt-why" [class.pt-busy]="move.loading()">
        <div class="pt-head">
          <p class="pt-why-lead"><pt-say [parts]="lead()" /></p>
          <div ptToggles [value]="win()" [options]="windows()" aria-label="Window" (choose)="pick($event)"></div>
        </div>
        <p class="pt-lede"><pt-say [parts]="context()" /></p>
        @if (reported(); as r) {<p class="pt-lede"><pt-say [parts]="r" /></p>}
        <div class="pt-bd">
          @for (b of bars(); track b.label) {
            <div class="pt-bd-row" [class.pt-bd-self]="b.self">
              <span class="pt-bd-k">{{ b.label }}</span>
              <span class="pt-bd-track"><span class="pt-bd-zero" [style.left]="b.zero"></span><span [class]="BAR[tone(b.v, FLAT)]" [style]="b.style"></span></span>
              <span class="pt-bd-v">{{ pct(b.v) }}</span>
            </div>
          }
        </div>
        @if (newsHead(); as h) {<p class="pt-bd-news-head">@if (!today() && m.news.spike) {<strong>News spike: </strong>}{{ h }}</p>}
        @if (stories().length) {
          <ul class="pt-news">
            @for (s of stories(); track s.url) {
              <li class="pt-news-item">
                <span [class]="DOT[tone(s.sentiment, SENTIMENT_FLAT)]"></span>
                <a [href]="href(s.url)" target="_blank" rel="nofollow noopener noreferrer">{{ s.title }}</a> <span class="pt-meta">{{ s.site }}</span>
              </li>
            }
          </ul>
        }
        @if (today()) {<p class="pt-note"><pt-say [parts]="before()" /></p>}
        @if (note() || today()) {<p class="pt-note">@if (note()) {Market = SPY.}@if (note() && move.value()?.sectorName; as s) { Average {{ s }} stock = the equal-weight average of the tracked companies in the sector.}@if (today(); as t) { Prices {{ t.d.delayMin }} minutes delayed.}</p>}
      </section>
    }`,
})
export class PtWhyToday {
  private readonly pt = inject(Pt);
  private readonly live = inject(PtLive);
  readonly ticker = input.required<string>();
  readonly window = input<Window>('1d');
  /** How the market and the sector are measured, under the bars: off on a company's main page, where the rows name them and the tab explains them. */
  readonly note = input(true);
  /** The stock's middle daily move (a fraction): a session that moved it twice as much with no story of it says so. null: not judged. */
  readonly typical = input<number | null>(null);

  protected readonly win = linkedSignal(() => this.window());
  protected readonly move = this.pt.moveBreakdown(() => ({ ticker: this.ticker(), window: this.win() }));
  /** The company's logo for its name in the sentences: the card at the top of its pages asks for the same. */
  protected readonly co = this.pt.company(() => ({ ticker: this.ticker() }));
  /** The company as the sentences name it: a link with its logo, its card on hover. */
  private readonly self = computed(() => { const m = this.move.value(); return m ? mention(m.ticker, m.name, this.co.value()?.logo ?? null) : null; });
  protected readonly WINDOWS = [['1d', '1D'], ['5d', '5D'], ['1m', '1M']] as const;
  protected readonly BAR = BAR;
  protected readonly DOT = DOT;
  protected readonly FLAT = FLAT;
  protected readonly SENTIMENT_FLAT = SENTIMENT_FLAT;
  protected readonly tone = tone;
  protected readonly pct = pct;
  protected readonly href = href;

  protected pick(w: Window) { this.win.set(w); this.move.retry(); }

  private readonly day = this.live.after(() => this.move.value()?.asOf);
  /** Today's move so far, in place of the last session's while the 1D window is open (the window then reads "Today"). */
  protected readonly today = computed(() => {
    const d = this.day(), q = d?.q[this.ticker()];
    return this.win() === '1d' && d && q ? { d, q, news: d.news[this.ticker()] ?? null, earned: d.earnings[this.ticker()] ?? null } : null;
  });
  protected readonly windows = computed(() => (this.day() ? ([['1d', 'Today'], ['5d', '5D'], ['1m', '1M']] as const) : this.WINDOWS));

  protected readonly lead = computed((): Said => {
    const m = this.move.value(), t = this.today(), n = this.self();
    if (m && n && t) return say`${n} ${t.d.closed ? `${verb(t.q.r)} today` : `${verbNow(t.q.r)} today, as of ${t.d.time}`}.`;
    return m && n ? say`${n} ${verb(m.ret)} ${when(m)}.` : [];
  });
  /** One market / sector / specific reading, from the last session's breakdown or from today's. */
  private readonly parts = computed(() => {
    const m = this.move.value(), t = this.today();
    if (!m) return null;
    if (!t) return { ret: m.ret, marketRet: m.marketRet, sectorRet: m.sectorRet, market: m.market, sector: m.sector, specific: m.specific, driver: m.driver, past: true };
    const { r, m: market, s: sector, x: specific } = t.q;
    if (market == null || specific == null) return null;
    return { ret: r, marketRet: market, sectorRet: sector == null ? null : sector + market, market, sector: sector ?? 0, specific,
      driver: driverOf(market, sector ?? 0, specific) as MoveBreakdown['driver'], past: t.d.closed };
  });
  /**
   * The move against the market's and the average stock's of its sector, in words that compare real moves: no parts to add up (www, AAPL on
   * 2026-11-16: «fell 1.0%» over the bars −1.9 −1.1 +2.1 and «Most of the move is specific to Apple» beside a green bar — Romeo, 2026-11-17:
   * «perché … vedo scritto Apple fell e poi nel grafico è salita?», then of the waterfall «è ancora confusionario»).
   */
  protected readonly context = computed((): Said => {
    const m = this.move.value(), p = this.parts(), n = this.self();
    if (!m || !p || !n) return [];
    const now = !p.past, r = tenths(p.ret), mk = tenths(p.marketRet), sc = p.sectorRet == null ? null : tenths(p.sectorRet);
    const v = (x: number) => (now ? verbNow(x / 1000) : verb(x / 1000));
    const dir = (x: number) => (now ? (x > 0 ? 'is up' : 'is down') : x > 0 ? 'rose' : 'fell');
    if (!r) return say`${n} ${now ? 'is flat' : 'was flat'} while the market ${v(mk)}.`;
    if (mk && Math.sign(mk) !== Math.sign(r))
      return r < 0 ? say`${n} ${dir(r)} while the market ${v(mk)}: the drop is its own.` : say`${n} ${dir(r)} while the market ${v(mk)}.`;
    const sector = m.sectorName ?? 'sector';
    const peer = sc == null ? 'the market' : `the average ${sector} stock`, d = r - (sc ?? mk);
    if (sc != null && Math.abs(d) < WITH) return say`${n} ${now ? 'is moving' : 'moved'} with its sector: the average ${sector} stock ${v(sc)}.`;
    if (sc != null && r < 0 && d > 0)
      return say`A bad day for ${sector} stocks: ${n} ${now ? 'is holding' : 'held'} up ${points(d)} better than the average one.`;
    return say`${n} ${dir(r)} ${points(d)} ${(r > 0) === (d > 0) ? 'more' : 'less'} than ${peer}.`;
  });
  /** The results reported since the last close, against what analysts expected. */
  protected readonly reported = computed(() => {
    const e = this.today()?.earned, t = this.ticker();
    if (!e || (e.eps == null && e.rev == null)) return null;
    const eps = e.eps != null ? `EPS ${money(e.eps)}${e.epsEst != null ? ` vs ${money(e.epsEst)} expected${surprise(e.eps, e.epsEst)}` : ''}` : '';
    const rev = e.rev != null ? `revenue ${usd(e.rev, { compact: true })}${e.revEst != null ? ` vs ${usd(e.revEst, { compact: true })}${surprise(e.rev, e.revEst)}` : ''}` : '';
    return say`${this.self() ?? t} reported ${e.time ? WHEN_REPORTED[e.time] : 'on'} ${date(e.date)}: ${[eps, rev].filter(Boolean).join('; ')}.`;
  });
  protected readonly stories = computed(() => {
    const t = this.today();
    return t ? (t.news?.top ?? []).map((s) => ({ title: s.title, site: s.site, url: s.url, sentiment: null })) : (this.move.value()?.news.top ?? []);
  });
  /** Under today's move: how the last session ended, which the page's other numbers still stand on. */
  protected readonly before = computed((): Said => { const m = this.move.value(), n = this.self(); return m && n ? say`On ${date(m.asOf)} ${n} ${verb(m.ret)}.` : []; });
  /** The three moves, each from zero: green rose, red fell, whatever the others did. */
  protected readonly bars = computed(() => {
    const m = this.move.value(), p = this.parts();
    if (!m || !p) return [];
    const rows = [[m.ticker, tenths(p.ret), true], ['Market (SPY)', tenths(p.marketRet), false],
      ...(p.sectorRet == null ? [] : [[`Average ${m.sectorName ?? 'sector'} stock`, tenths(p.sectorRet), false] as const])] as const;
    const vs = rows.map(([, v]) => v), lo = Math.min(0, ...vs), span = Math.max(0, ...vs) - lo || 1;
    return rows.map(([label, v, self]) => ({ label, v: v / 1000, self, zero: at(((0 - lo) / span) * 100),
      style: { left: at(((Math.min(0, v) - lo) / span) * 100), width: at((Math.abs(v) / span) * 100) } }));
  });
  /**
   * The line over the stories. A day without one has no line («0 stories on the day» stood on 438 of 742 companies' pages on 2026-12-28), unless the session was
   * unusual for the stock: that nothing published says why is worth a line, with the market beside it.
   */
  protected readonly newsHead = computed(() => {
    const t = this.today(), m = this.move.value(), n = m?.news, usual = this.typical();
    const unusual = (ret: number) => usual != null && usual > 0 && Math.abs(ret) >= Math.max(UNUSUAL.least, UNUSUAL.times * usual);
    if (t) {
      // the file holds a company only when its news was read: without it, or with results beside it, nothing is said
      const live = t.news, close = `since the close on ${date(t.d.prev)}`;
      if (live?.top.length) return `${live.n} ${live.n === 1 ? 'story' : 'stories'} ${close}.`;
      return !live || t.earned || !unusual(t.q.r) ? '' : live.n ? `No company story ${close} explains the move.` : `No company news ${close}.`;
    }
    if (!m || !n) return '';
    if (!n.top.length) return m.window === '1d' && unusual(m.ret) ? `No company story since the previous close explains the move; the market (SPY) ${verb(m.marketRet)}.` : '';
    // one day's stories are those since the previous close (move-breakdown@1), the counts those of the day
    if (m.window === '1d' && !n.spike) return `Company stories since the previous close${n.today ? `; ${n.today} on the day${n.avg30 > 0 ? ` (30-day average ${num(n.avg30, 1)})` : ''}` : ''}.`;
    return n.spike ? `${n.today} stories, ${num(n.avg30 > 0 ? n.today / n.avg30 : 0, 1)}× the 30-day average.`
      : `${n.today} ${n.today === 1 ? 'story' : 'stories'} on the day${n.avg30 > 0 ? ` (30-day average ${num(n.avg30, 1)})` : ''}.`;
  });
}
