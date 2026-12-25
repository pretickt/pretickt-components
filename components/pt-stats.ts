/**
 * What has this stock done? Its last five years in four rows, the same for every stock: how much it moves, its years against the S&P 500,
 * its falls and rises beyond its own threshold side by side, how often it went up. Facts and counts, each with its window; never a forecast.
 * @version 1.2.8
 * @evidence DataForSEO round 18 (US, 2026-11-14): "nvidia stock price history" 2,900 a month, "will nvidia stock go up" 1,900, "nvidia stock performance" 1,900, "<company> all time high" (Apple 850), "<company> beta" (Nvidia 720)
 * @evidence Romeo, 2026-11-14: «più che precisione, parlerei di statistiche»; «affianca stats rally oltre a drawdown»
 */
import { Component, computed, inject, input } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { classNamed, date, money, pct, tip } from '@pretickt/components/format';
import { fiveYears, type Stats, type StatsSwing } from '@pretickt/components/typologies';

const YW = 600, YH = 150, SW = 600, SH = 248, SM = { l: 4, t: 22, b: 44 };
/** The swing labels' font size in chart units: 10 on a wide screen, 17 on a phone (ds.css .pt-stats-lab, below 40rem: about 10 px at 360–390 px). */
export const LAB_FS = { wide: 10, phone: 17 } as const;
/** The price labels' room at the right, in chart units: the longest at the phone's size (Geist: a digit 0.62 em at most, a comma or a point 0.3), 46 at least. */
const roomFor = (labels: readonly string[]) => Math.max(46, ...labels.map((t) => Math.ceil(8 + [...t].reduce((n, ch) => n + (ch === ',' || ch === '.' ? 0.3 : 0.62), 0) * LAB_FS.phone)));
/** Half a year's label at the phone's size (four characters, 0.6 em each): a path that starts in the last days of December has its first January at the very edge. */
const YEAR_HALF = Math.ceil(2 * 0.6 * LAB_FS.phone);

/** "Feb 13" from an ISO date. */
export const dayMonth = (iso: string) => date(iso).replace(/, \d{4}$/, '');
/** "Nov 2021" from an ISO date. */
export const monthYear = (iso: string) => date(iso).replace(/ \d+,/, '');
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const median = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
/** How long a move took, in words: weeks under two months, else months. */
export const span = (sessions: number) => (sessions < 42 ? `about ${many(Math.max(1, Math.round(sessions / 5)), 'week')}` : `about ${many(Math.round(sessions / 21), 'month')}`);
/** A swing's months: "Oct 2026 → Nov 2026", or "in Nov 2026" when it starts and ends in one month. */
export const span2 = (from: string, to: string) => (monthYear(from) === monthYear(to) ? `in ${monthYear(to)}` : `${monthYear(from)} → ${monthYear(to)}`);
const share = (x: number) => `${Math.round(x * 100)}%`;
const fewer = (x: number) => (x < 1 ? 'fewer than 1' : String(Math.round(x)));
/** One decimal, a figure that rounds to zero without its minus sign (a beta of -0.04 is «0.0», never «-0.0»). */
const one = (x: number) => { const s = x.toFixed(1); return s === '-0.0' ? '0.0' : s; };
/** A beta as printed: one decimal; one that rounds to 0.0 with two («-0.03», never «0.0» for AT&T's -0.029); under 0.005 either way null, «almost none». */
export const betaText = (x: number): string | null => { const s = one(x); return s !== '0.0' ? s : Math.round(Math.abs(x) * 100) >= 1 ? x.toFixed(2) : null; };

/** The year bars: one per calendar year, SPY's change as a tick across it. */
export function yearBars(s: Pick<Stats, 'years' | 'spy'>) {
  const spy = new Map((s.spy?.years ?? []).map((y) => [y.year, y.change]));
  const vals = s.years.flatMap((y) => [y.change, spy.get(y.year) ?? 0]);
  const hi = Math.max(0, ...vals) * 1.08 || 0.01, lo = Math.min(0, ...vals) * 1.08;
  const y = (v: number) => 8 + ((hi - v) / (hi - lo || 1)) * (YH - 16);
  const cw = YW / Math.max(1, s.years.length), bw = Math.min(56, cw * 0.5);
  return { zero: y(0).toFixed(1), bars: s.years.map((yr, i) => {
    const cx = cw * (i + 0.5), top = Math.min(y(yr.change), y(0)), sp = spy.get(yr.year);
    return { ...yr, spy: sp ?? null, x: (cx - bw / 2).toFixed(1), y: top.toFixed(1), w: bw.toFixed(1), h: Math.max(1, Math.abs(y(yr.change) - y(0))).toFixed(1),
      tx1: (cx - bw / 2 - 5).toFixed(1), tx2: (cx + bw / 2 + 5).toFixed(1), ty: sp == null ? null : y(sp).toFixed(1), hx: (cx - cw / 2).toFixed(1), hw: cw.toFixed(1) };
  }) };
}

/**
 * Two labels too close, in chart units (monospace, 0.6 em a character, centred on `x`): their figures, 0.8 em above the baseline to 0.2 em below,
 * under 1 unit apart; or their text boxes, 0.98 em above to 0.31 em below as Chrome measures Geist Mono, one into the other (Wendy's «+45%» and
 * «+30%», 2026-12-22).
 */
interface Lab { text: string; x: number; y: number }
function close(a: Lab, b: Lab, fs: number): boolean {
  const dx = Math.abs(a.x - b.x) - (a.text.length + b.text.length) * 0.3 * fs, dy = Math.abs(a.y - b.y);
  return (dx < 1 && dy < fs + 1) || (dx < 0 && dy < 1.29 * fs);
}

/**
 * Where the swings' labels go (growth loop, 2026-12-12: Nvidia's «+154%» and «+31%» on top of each other at the right edge): each above a
 * rise's turn or below a fall's, as always; one that would touch a label placed before it goes to the other side of its turn, then further
 * out, the nearest free place first, inside the chart. The main labels (the only ones a phone shows) are placed first, at the phone's size;
 * the others after them at the wide size. Only the latest swing's label may be left out, when no place is free: the table under the chart
 * prints its figure as "Latest". `null` = left out.
 */
export function placeLabels(labs: readonly { text: string; x: number; turn: number; up: boolean; main: boolean }[]): (number | null)[] {
  const lo = 14, hi = SH - SM.b + 16, out: (number | null)[] = labs.map(() => null), placed: { i: number; y: number }[] = [];
  const order = [...labs.keys()].sort((a, b) => Number(labs[b]!.main) - Number(labs[a]!.main) || a - b);
  for (const i of order) {
    const l = labs[i]!, fs = l.main ? LAB_FS.phone : LAB_FS.wide, above = l.turn - 8, below = l.turn + 15;
    const free = (y: number) => placed.every((p) => { const o = labs[p.i]!, f = l.main && o.main ? LAB_FS.phone : LAB_FS.wide;
      return !close({ ...l, y }, { ...o, y: p.y }, f); });
    const near = l.up ? [above, below] : [below, above], tries = near.map((y) => Math.max(lo, Math.min(hi, y)));
    for (let k = 2; k <= hi; k += 2) tries.push(...near.map((y, j) => y + ((l.up ? j === 0 : j === 1) ? -k : k)).filter((y) => y >= lo && y <= hi));
    const y = tries.find(free);
    if (y === undefined && i === labs.length - 1) continue;
    out[i] = y ?? tries[0]!;
    placed.push({ i, y: out[i]! });
  }
  return out;
}

/** The five years on a log scale: the whole path in plain ink, each swing over it in its tone, the turns marked and labelled. */
export function swingChart(s: Pick<Stats, 'path' | 'swings' | 'deepestFall' | 'largestRise'>) {
  const pts = s.path;
  if (pts.length < 2) return null;
  const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`), t0 = t(pts[0]!.t), t1 = t(pts.at(-1)!.t);
  const cs = pts.map((p) => p.c), lo = Math.log(Math.min(...cs) * 0.92), hi = Math.log(Math.max(...cs) * 1.08);
  // three price levels at round values across the range
  const levels = [0.15, 0.5, 0.85].map((f) => { const v = Math.exp(lo + (hi - lo) * f), p = 10 ** Math.floor(Math.log10(v)); return Math.round(v / p) * p; })
    .filter((v, i, a) => a.indexOf(v) === i), priced = (v: number) => money(v, v < 10 ? 2 : 0);
  const right = SW - roomFor(levels.map(priced));
  const x = (iso: string) => SM.l + ((t(iso) - t0) / (t1 - t0 || 1)) * (right - SM.l);
  const y = (v: number) => SM.t + ((hi - Math.log(v)) / (hi - lo || 1)) * (SH - SM.t - SM.b);
  const line = (from: string, to: string) => pts.filter((p) => p.t >= from && p.t <= to).map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.c).toFixed(1)}`).join('');
  const falls = s.swings.filter((w) => w.kind === 'fall'), rises = s.swings.filter((w) => w.kind === 'rise');
  const deepest = falls.reduce<StatsSwing | null>((a, b) => (!a || b.size < a.size ? b : a), null);
  const largest = rises.reduce<StatsSwing | null>((a, b) => (!a || b.size > a.size ? b : a), null);
  const main = new Set([deepest, largest, s.swings.at(-1), s.swings.at(-2)].filter(Boolean));
  const ly = placeLabels(s.swings.map((w) => ({ text: pct(w.size, 0), x: Math.max(SM.l + 18, Math.min(right - 18, x(w.to))), turn: y(w.toClose), up: w.kind === 'rise', main: main.has(w) })));
  const years: { label: string; x: string }[] = [];
  for (let yr = Number(pts[0]!.t.slice(0, 4)) + 1; yr <= Number(pts.at(-1)!.t.slice(0, 4)); yr++) years.push({ label: String(yr), x: Math.max(YEAR_HALF, x(`${yr}-01-01`)).toFixed(1) });
  return {
    all: line(pts[0]!.t, pts.at(-1)!.t),
    swings: s.swings.map((w, i) => {
      const up = w.kind === 'rise', lx = Math.max(SM.l + 18, Math.min(right - 18, x(w.to)));
      return { ...w, d: line(w.from, w.to), cx: x(w.to).toFixed(1), cy: y(w.toClose).toFixed(1), lx: lx.toFixed(1), ly: ly[i] == null ? null : ly[i]!.toFixed(1),
        main: main.has(w), tip: tip({ [up ? 'A rise' : 'A fall']: pct(w.size), From: `${money(w.fromClose)} (${monthYear(w.from)})`, To: `${money(w.toClose)} (${monthYear(w.to)})${w.open ? ', so far' : ''}`,
          Took: span(w.sessions), ...(up ? {} : { Back: w.back ? monthYear(w.back) : 'not yet' }) }) };
    }),
    levels: levels.map((v) => ({ y: y(v).toFixed(1), label: priced(v) })), years,
    now: { cx: x(pts.at(-1)!.t).toFixed(1), cy: y(pts.at(-1)!.c).toFixed(1) }, gx2: right.toFixed(1), lx: (right + 6).toFixed(1),
  };
}

@Component({
  selector: 'pt-stats',
  template: `
    @let s = stats.value();
    @if (s === null) {<p class="pt-na">Statistics not available</p>}
    @else if (s) {
      <section class="pt-stats">
        <div class="pt-stats-row">
          <h3>How much does {{ name() }} stock move?</h3>
          <div class="pt-stats-tiles">
            <div class="pt-stats-tile"><span class="pt-stats-k">±{{ pct(s.typicalDay).replace('+', '') }}</span><span>on a typical day</span>
              @if (s.spy) {<span class="pt-meta">S&amp;P 500 ±{{ pct(s.spy.typicalDay).replace('+', '') }}{{ spyFive() }}</span>}</div>
            <div class="pt-stats-tile"><span class="pt-stats-k">{{ fewer(s.bigDaysPerYear) }}</span><span>{{ s.bigDaysPerYear < 1.5 ? 'day' : 'days' }} a year it moved more than 5%</span>
              @if (s.spy) {<span class="pt-meta">S&amp;P 500 {{ fewer(s.spy.bigDaysPerYear) }}{{ spyFive() }}</span>}</div>
            <div class="pt-stats-tile">
              @if (s.beta !== null) {
                @let b = betaText(s.beta);
                @if (b !== null) {<span class="pt-stats-k">{{ b }}×</span><span>the market's daily moves (beta)</span>
                  <span class="pt-meta">When the S&amp;P 500 moved 1%, {{ name() }} moved {{ b }}% on average, over two years</span>}
                @else {<span class="pt-stats-k">~0×</span><span>the market's daily moves (beta): almost none</span>
                  <span class="pt-meta">When the S&amp;P 500 moved 1%, {{ name() }} moved less than 0.01% either way on average, over two years</span>}
              }
              @else {<span class="pt-stats-k">—</span><span>the market's daily moves (beta)</span><span class="pt-meta">Not computed: under two years of prices beside the S&amp;P 500</span>}
            </div>
            <div class="pt-stats-tile"><span class="pt-stats-k">±{{ pct(s.month80, 0).replace('+', '') }}</span><span>in a typical month</span>
              <span class="pt-meta">Half the spread of its middle 80% of one-month moves, {{ window() }}</span></div>
          </div>
        </div>

        <div class="pt-stats-row">
          <h3>{{ name() }} stock performance by year</h3>
          <svg class="pt-chart-svg" [attr.viewBox]="'0 0 ' + YW + ' ' + YH" role="img" [attr.aria-label]="name() + ' and the S&P 500, change by calendar year' + withDividends()">
            <line class="pt-grid" x1="0" [attr.x2]="YW" [attr.y1]="years().zero" [attr.y2]="years().zero" />
            @for (b of years().bars; track b.year) {
              <rect class="pt-stats-ybar" [class.pt-stats-ybar-part]="b.soFar || !!b.from" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="3" />
              @if (b.ty !== null) {<line class="pt-stats-ytick" [attr.x1]="b.tx1" [attr.x2]="b.tx2" [attr.y1]="b.ty" [attr.y2]="b.ty" />}
              <rect class="pt-stats-hit" [attr.x]="b.hx" y="0" [attr.width]="b.hw" [attr.height]="YH"
                [attr.data-tip]="yearTip(b)" />
            }
          </svg>
          <div class="pt-stats-years" [style.grid-template-columns]="'repeat(' + s.years.length + ', minmax(0, 1fr))'">
            @for (y of s.years; track y.year) {
              <div><span class="pt-meta">{{ y.year }}{{ y.soFar ? ' so far' : '' }}{{ y.from ? ', from ' + dayMonth(y.from) : '' }}</span><b [class]="tone(y.change)">{{ pct(y.change) }}</b>
                @if (spyYear(y.year); as v) {<span class="pt-meta">S&amp;P {{ v }}</span>}</div>
            }
          </div>
          <p class="pt-legend"><span class="pt-key pt-key-rev">{{ name() }}</span>@if (s.spy) {<span class="pt-key pt-stats-key-tick">S&amp;P 500</span>}</p>
          <p class="pt-meta">{{ Window() }}: {{ name() }} {{ pct(s.total) }}@if (s.spy) {, S&amp;P 500 {{ pct(s.spy.total) }}{{ spyApart() ? ' in the last five years' : '' }}}{{ withDividends() }}. {{ s.years.at(-1)?.soFar ? s.years.at(-1)!.year + ' is to ' + date(s.asOf) + '.' : '' }}</p>
        </div>

        <div class="pt-stats-row">
          <h3>Falls and rises of {{ th() }} or more</h3>
          <p>{{ countLine() }} Today {{ name() }} is {{ fromHigh() }} {{ highLabel() }} {{ money(s.high.close) }} ({{ date(s.high.date) }}) and
            {{ fromLow() }} its 52-week low close of {{ money(s.low52.close) }} ({{ date(s.low52.date) }}).</p>
          @if (chart(); as c) {
            <svg class="pt-chart-svg pt-stats-swing" [attr.viewBox]="'0 0 ' + SW + ' ' + SH" role="img" [attr.aria-label]="name() + ' ' + window() + ', with each fall and rise of ' + th() + ' or more'">
              @for (l of c.levels; track l.label) {<line class="pt-grid" x1="0" [attr.x2]="c.gx2" [attr.y1]="l.y" [attr.y2]="l.y" /><text class="pt-axis" [attr.x]="c.lx" [attr.y]="l.y" dy="3">{{ l.label }}</text>}
              @for (y of c.years; track y.label) {<text class="pt-axis" [attr.x]="y.x" [attr.y]="SH - 3" text-anchor="middle">{{ y.label }}</text>}
              <path class="pt-stats-path" [attr.d]="c.all" />
              @for (w of c.swings; track w.from) {
                <path [class]="w.kind === 'fall' ? 'pt-stats-fall' : 'pt-stats-rise'" [attr.d]="w.d" />
                <path class="pt-stats-hitline" [attr.d]="w.d" [attr.data-tip]="w.tip" />
                <circle class="pt-stats-pivot" [attr.cx]="w.cx" [attr.cy]="w.cy" r="3" />
                @if (w.ly !== null) {<text class="pt-stats-lab" [class.pt-stats-lab-minor]="!w.main" [attr.x]="w.lx" [attr.y]="w.ly" text-anchor="middle">{{ pct(w.size, 0) }}</text>}
              }
              <circle class="pt-stats-now" [attr.cx]="c.now.cx" [attr.cy]="c.now.cy" r="4" />
            </svg>
          }
          <p class="pt-legend"><span class="pt-key pt-stats-key-fall">A fall of {{ th() }} or more</span><span class="pt-key pt-stats-key-rise">A rise of {{ th() }} or more</span></p>
          <div class="pt-stats-twin">
            @for (side of twins(); track side.kind) {
              <div [class]="'pt-stats-' + side.kind + 's'">
                <h4>{{ side.title }}</h4>
                @if (side.n) {
                  <dl>
                    <dt>How many</dt><dd>{{ side.n }}</dd>
                    <dt>Typical</dt><dd>{{ side.typical }}<small>in {{ side.took }}</small></dd>
                    <dt>{{ side.extremeLabel }}</dt><dd>{{ side.extreme }}<small>{{ side.extremeWhen }}</small></dd>
                    <dt>Latest</dt><dd>{{ side.latest }}<small>{{ side.latestWhen }}</small></dd>
                  </dl>
                } @else {<p class="pt-meta">No {{ side.kind }} of {{ th() }} or more {{ window() }}{{ side.below }}.</p>}
              </div>
            }
          </div>
          <p class="pt-meta">@if (s.spy) {For scale, the S&amp;P 500's deepest fall {{ spyApart() ? 'in the last five years' : 'in the same years' }}: {{ pct(s.spy.deepestFall.size) }}. }A fall or a rise counts once the price turns back by {{ th() }}: 1.5 times {{ name() }}'s typical month, rounded to 5%, never under 10%.</p>
        </div>

        <div class="pt-stats-row">
          <h3>Will {{ name() }} stock go up?</h3>
          <p>{{ Window() }} {{ name() }} closed a month higher {{ upMonths() }} times out of {{ s.months.length }}. That is the past: pretickt does not forecast its direction.</p>
          <div class="pt-stats-urow"><b>{{ name() }}</b>
            <div class="pt-stats-units" role="img" [attr.aria-label]="name() + ': ' + upMonths() + ' of ' + s.months.length + ' months up'">
              @for (m of s.months; track m.month) {<i [class.pt-stats-up]="m.change > 0" [attr.data-tip]="monthTip(m)"></i>}
            </div><span class="pt-stats-v">{{ upMonths() }}/{{ s.months.length }}</span></div>
          @if (s.spy) {
            <div class="pt-stats-urow pt-stats-urow-ref"><span>S&amp;P 500{{ spyApart() ? ', 5\u00a0years' : '' }}</span>
              <div class="pt-stats-units" role="img" [attr.aria-label]="'S&P 500' + spyFive() + ': ' + spyUp() + ' of ' + s.spy.months.length + ' months up'">
                @for (m of s.spy.months; track m.month) {<i [class.pt-stats-up]="m.change > 0" [attr.data-tip]="monthTip(m)"></i>}
              </div><span class="pt-stats-v">{{ spyUp() }}/{{ s.spy.months.length }}</span></div>
          }
          <div class="pt-stats-tiles">
            <div class="pt-stats-tile"><span class="pt-stats-k">{{ share(s.stretches.n ? s.stretches.up / s.stretches.n : 0) }}</span><span>of one-year stretches ended higher</span>
              @if (s.spy) {<span class="pt-meta">S&amp;P 500 {{ share(s.spy.stretches.n ? s.spy.stretches.up / s.spy.stretches.n : 0) }}{{ spyFive() }}</span>}</div>
            <div class="pt-stats-tile"><span class="pt-stats-k">{{ share(s.upDays) }}</span><span>of days closed higher</span>
              @if (s.spy) {<span class="pt-meta">S&amp;P 500 {{ share(s.spy.upDays) }}{{ spyFive() }}</span>}</div>
            @if (s.bestMonth && s.worstMonth) {
              <div class="pt-stats-tile"><span class="pt-stats-k">{{ pct(s.bestMonth.change, 0) }} / {{ pct(s.worstMonth.change, 0) }}</span><span>best and worst month</span>
                <span class="pt-meta">{{ monthYear(s.bestMonth.month + '-01') }} · {{ monthYear(s.worstMonth.month + '-01') }}</span></div>
            }
          </div>
        </div>
      </section>
    }`,
})
export class PtStats {
  private readonly pt = inject(Pt);
  readonly ticker = input.required<string>();
  /**
   * The ex-day of the latest dividend our records hold and the adjusted closes do not carry (Rio Tinto's of Mar 6, 2026), as the generator finds it at
   * each build; null, almost always. A window that starts before it does not say that dividends are in.
   */
  readonly dividendGap = input<string | null>(null);
  protected readonly stats = this.pt.stats(() => ({ ticker: this.ticker() }));
  /** The common name; a company with two listed classes by its ticker too ("Alphabet GOOG"): each class has a history of its own (growth loop, 2026-12-24). */
  protected readonly name = computed(() => classNamed(this.stats.value()?.name ?? this.ticker(), this.ticker()));
  /**
   * The window in words: "in the last five years", or "since Jun 1, 2023" for a shorter history and for 1,260 closes that reach further back than five
   * years (gaps in the stored prices: BitMine BMNR's to Aug 20, 2020; growth loop, 2026-12-20).
   */
  protected readonly window = computed(() => { const s = this.stats.value(); return !s || fiveYears(s) ? 'in the last five years' : `since ${date(s.since)}`; });
  protected readonly withDividends = computed(() => ((this.dividendGap() ?? '') > (this.stats.value()?.since ?? '') ? '' : ', any dividends included'));
  /** The S&P 500's figures are its own last five years beside a longer window (the nightly's SPY window is 1,260 sessions), not the same days. */
  protected readonly spyApart = computed(() => { const s = this.stats.value(); return !!s && s.fullWindow && !fiveYears(s); });
  /**
   * Beside such a window every S&P 500 figure says whose years it covers (review 119 L1: «33/75 · S&P 500 36/59» read as the same months); the months
   * row's visible label says «S&P 500, 5 years», two lines at most in its column, level with its bars (its aria-label the whole words).
   */
  protected readonly spyFive = computed(() => (this.spyApart() ? ' in the last five years' : ''));
  protected readonly Window = computed(() => { const w = this.window(); return w[0]!.toUpperCase() + w.slice(1); });
  /** "its 5-year high close of", or for a shorter history "its highest close since <date>,". */
  protected readonly highLabel = computed(() => { const s = this.stats.value(); return !s || fiveYears(s) ? 'its 5-year high close of' : `its highest close since ${date(s.since)},`; });
  protected readonly th = computed(() => `${Math.round((this.stats.value()?.threshold ?? 0) * 100)}%`);
  protected readonly years = computed(() => yearBars(this.stats.value() ?? { years: [], spy: null }));
  protected readonly chart = computed(() => { const s = this.stats.value(); return s ? swingChart(s) : null; });
  protected readonly upMonths = computed(() => (this.stats.value()?.months ?? []).filter((m) => m.change > 0).length);
  protected readonly spyUp = computed(() => (this.stats.value()?.spy?.months ?? []).filter((m) => m.change > 0).length);
  protected readonly countLine = computed(() => {
    const s = this.stats.value();
    if (!s) return '';
    const f = s.swings.filter((w) => w.kind === 'fall').length, r = s.swings.filter((w) => w.kind === 'rise').length, th = this.th();
    // none beyond the threshold never reads as none at all: the deepest fall (largest rise) below it is said beside (growth loop, 2026-12-12)
    const df = s.deepestFall.size < 0 ? `its deepest fall was ${pct(s.deepestFall.size)}` : '', lr = s.largestRise.size > 0 ? `its largest rise ${pct(s.largestRise.size)}` : '';
    const at = (x: { from: string; to: string }) => span2(x.from, x.to);
    if (!f && !r) return `No fall or rise of ${th} or more ${this.window()}${df || lr ? `: ${[df && `${df} (${at(s.deepestFall)})`, lr && `${lr} (${at(s.largestRise)})`].filter(Boolean).join(', ')}` : ''}.`;
    return `${many(f, 'fall')} of ${th} or more ${this.window()}${!f && df ? ` (${df}, ${at(s.deepestFall)})` : ''}, and ${many(r, 'rise')} of ${th} or more${!r && lr ? ` (its largest rise was ${pct(s.largestRise.size)}, ${at(s.largestRise)})` : ''}.`;
  });
  protected readonly fromHigh = computed(() => {
    const s = this.stats.value(), last = s?.path.at(-1)?.c;
    if (!s || last === undefined) return '';
    const d = last / s.high.close - 1;
    return Math.abs(d) < 0.0005 ? 'at' : `${pct(-d).replace('+', '')} below`;
  });
  protected readonly fromLow = computed(() => {
    const s = this.stats.value(), last = s?.path.at(-1)?.c;
    if (!s || last === undefined) return '';
    const d = last / s.low52.close - 1;
    return Math.abs(d) < 0.0005 ? 'at' : `${pct(d).replace('+', '')} above`;
  });
  protected readonly twins = computed(() => {
    const s = this.stats.value();
    if (!s) return [];
    const th = this.th(), when = span2;
    return (['fall', 'rise'] as const).map((kind) => {
      const ws = s.swings.filter((w) => w.kind === kind), last = ws.at(-1), x = kind === 'fall' ? s.deepestFall : s.largestRise;
      // an extreme whose start is only the five years' opening is counted from their start, not from a high or a low (growth loop, 2026-12-12)
      const start = x.opening === true, counted = start ? `, counted from ${fiveYears(s) ? 'the start of the five years' : date(s.since)}` : '', b = start ? x.before : undefined;
      const below = (kind === 'fall' ? x.size < 0 : x.size > 0) ? `: its ${kind === 'fall' ? 'deepest' : 'largest'} was ${pct(x.size)} (${when(x.from, x.to)})` : '';
      return { kind, title: `${kind === 'fall' ? 'Falls' : 'Rises'} of ${th} or more`, n: ws.length, below,
        typical: pct(median(ws.map((w) => w.size))), took: span(median(ws.map((w) => w.sessions))),
        extremeLabel: kind === 'fall' ? (start ? 'Deepest' : 'Deepest from a high') : start ? 'Largest' : 'Largest from a low', extreme: pct(x.size),
        extremeWhen: kind === 'fall' ? `${when(x.from, x.to)}${counted}, ${x.back ? `back by ${monthYear(x.back)}` : 'not back yet'}${b && b.size < x.size ? `; from the high of ${date(b.from)}: ${pct(b.size)}` : ''}`
          : `${when(x.from, x.to)}${counted}`,
        latest: last ? pct(last.size) : '', latestWhen: last ? `${when(last.from, last.to)}${last.open ? ', so far' : ''}${kind === 'fall' ? (last.back ? `, back by ${monthYear(last.back)}` : ', not back yet') : ''}` : '' };
    });
  });
  protected spyYear(year: number): string | null {
    const v = this.stats.value()?.spy?.years.find((y) => y.year === year)?.change;
    return v === undefined ? null : pct(v);
  }
  protected yearTip(b: { year: number; soFar: boolean; from?: string; change: number; spy: number | null }) {
    return tip({ [`${b.year}${b.soFar ? ', so far' : ''}${b.from ? `, from ${dayMonth(b.from)}` : ''}`]: '', [this.name()]: pct(b.change), 'S&P 500': b.spy === null ? '—' : pct(b.spy) });
  }
  protected monthTip(m: { month: string; change: number }) { return tip({ [monthYear(`${m.month}-01`)]: pct(m.change) }); }
  protected tone(v: number) { return v > 0 ? 'pt-t-pos' : v < 0 ? 'pt-t-neg' : 'pt-t-flat'; }
  protected readonly fewer = fewer;
  protected readonly betaText = betaText;
  protected readonly share = share;
  protected readonly pct = pct;
  protected readonly money = money;
  protected readonly date = date;
  protected readonly monthYear = monthYear;
  protected readonly dayMonth = dayMonth;
  protected readonly YW = YW;
  protected readonly YH = YH;
  protected readonly SW = SW;
  protected readonly SH = SH;
}
