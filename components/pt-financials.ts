/**
 * Is this company growing, and is the growth turning into cash?
 * @version 2.4.4
 * @evidence "<ticker> revenue / earnings / free cash flow" long tail (marketing/ per-ticker SEO)
 * @evidence beta: growth charts and tables on the company page
 */
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { MORE_STEP, PtMore, PtSortTh, useSort } from '@pretickt/components/ds';
import { cash, currencyName, date, level, num, pct, tip } from '@pretickt/components/format';

const W = 600, H = 160, PAD = 14;
const COLS = [['quarter', 'Quarter'], ['period', 'Period end'], ['revenue', 'Revenue'], ['eps', 'GAAP EPS'], ['fcf', 'FCF'], ['gross', 'Gross'],
  ['operating', 'Operating'], ['net', 'Net']] as const;

/**
 * The quarters named under the bars, in chart units (10-unit type, about 6 a character): «Q3 FY2026» where each has the room, «Q3 FY26» with the
 * twelve quarters of the financials page, one in two or more past that, always the latest's; the end ones inside the chart. Null = no label.
 */
function quarterLabels(fiscals: readonly string[], slot: number): ({ x: string; text: string } | null)[] {
  const wide = (s: string) => s.length * 6, GAP = 3, n = fiscals.length;
  const longest = (xs: readonly string[]) => Math.max(0, ...xs.map(wide));
  const texts = longest(fiscals) + GAP <= slot ? fiscals : fiscals.map((s) => s.replace(/FY20(?=\d\d$)/, 'FY')), w = longest(texts);
  // the last label, moved inside the chart, comes that much nearer to the one before it
  const every = Math.ceil((w + GAP + Math.max(0, (w - slot) / 2)) / slot);
  return texts.map((text, i) => ((n - 1 - i) % every ? null : { text, x: Math.max(wide(text) / 2, Math.min(W - wide(text) / 2, (i + 0.5) * slot)).toFixed(1) }));
}

@Component({
  selector: 'pt-financials',
  imports: [PtMore, PtSortTh],
  template: `
    @let f = fin.value();
    @if (f === null || (f && !ps().length)) {<p class="pt-na">Financial statements not available</p>}
    @else if (f) {
      <section class="pt-fin">
        @if (lede()) {<p class="pt-lede">{{ lede() }}</p>}
        <div class="pt-legend"><span class="pt-key pt-key-rev">Revenue</span><span class="pt-key pt-key-fcf">Free cash flow</span></div>
        @if (note()) {<p class="pt-meta">{{ note() }}</p>}
        <svg class="pt-chart-svg pt-fin-chart" [attr.viewBox]="'0 0 ' + W + ' ' + (H + 16)" role="img"
          [attr.aria-label]="(per() === 2 ? 'Half-yearly' : 'Quarterly') + ' revenue and free cash flow'">
          <line class="pt-grid" x1="0" [attr.x2]="W" [attr.y1]="chart().zero" [attr.y2]="chart().zero" />
          @for (q of chart().quarters; track q.fiscal) {
            @if (q.rev; as b) {<rect class="pt-fin-rev" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" [attr.data-tip]="q.tip" />}
            @if (q.fcf; as b) {<rect class="pt-fin-fcf" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" [attr.data-tip]="q.tip" />}
            @if (q.label; as l) {<text class="pt-axis" [attr.x]="l.x" [attr.y]="H + 12" text-anchor="middle">{{ l.text }}</text>}
          }
        </svg>
        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead><tr>@for (c of cols(); track c[0]) {<th ptSortTh [class.pt-num-th]="c[0] !== 'quarter' && c[0] !== 'period'" [state]="sort.state(c[0])" (sort)="sort.toggle(c[0])">{{ c[1] }}</th>}</tr></thead>
            <tbody>
              @for (p of rows(); track p.period) {
                <tr class="pt-fin-q">
                  <td>{{ p.fiscal }}</td><td>{{ date(p.period) }}</td><td class="pt-num">{{ amount(p.revenue) }}</td><td class="pt-num">{{ num(p.eps) }}</td>
                  <td class="pt-num">{{ amount(p.fcf) }}</td><td class="pt-num">{{ level(p.grossMargin) }}</td><td class="pt-num">{{ level(p.operatingMargin) }}</td>
                  <td class="pt-num">{{ level(p.netMargin) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (hasMore()) {<pt-more (more)="shown.set(shown() + MORE_STEP)" />}
      </section>
    }`,
})
export class PtFinancials {
  private readonly pt = inject(Pt);
  readonly ticker = input.required<string>();
  readonly periods = input(8);
  /**
   * The end of the first quarter stored without a business the company sold or spun off, when it is recent (the generator passes it: BD's, March 2026);
   * null, almost always. A quarter with the business is not compared with one without it.
   */
  readonly seam = input<string | null>(null);
  protected readonly fin = this.pt.fundamentals(() => ({ ticker: this.ticker(), periods: this.periods() }));
  protected readonly ps = computed(() => this.fin.value()?.periods ?? []);
  /** The currency the company reports in (absent = dollars) and its reports a year (4, or 2 for half-years). */
  protected readonly cur = computed(() => this.fin.value()?.currency);
  protected readonly per = computed(() => this.fin.value()?.periodsPerYear ?? 4);
  protected readonly note = computed(() => { const c = this.cur(); return c && c !== 'USD' ? `Figures in ${currencyName(c)} (${c}), as reported; an earnings report beside analysts’ estimates is in US dollars.` : ''; });
  protected readonly cols = computed(() => COLS.map(([k, label]) => [k, k === 'quarter' && this.per() === 2 ? 'Half' : label] as const));
  protected readonly amount = (v: number | null) => cash(v, this.cur(), { compact: true });
  // the table lists the newest quarter first; its headers sort it
  protected readonly sort = useSort(() => [...this.ps()].reverse(), {
    quarter: (p) => p.period, period: (p) => p.period, revenue: (p) => p.revenue, eps: (p) => p.eps, fcf: (p) => p.fcf,
    gross: (p) => p.grossMargin, operating: (p) => p.operatingMargin, net: (p) => p.netMargin,
  });
  /** The newest 20 quarters of the sorted set; "Show 20 more" reveals the next ones. */
  protected readonly shown = linkedSignal({ source: () => this.fin.value(), computation: () => MORE_STEP });
  protected readonly rows = computed(() => this.sort.sorted().slice(0, this.shown()));
  protected readonly hasMore = computed(() => this.sort.sorted().length > this.shown());
  protected readonly MORE_STEP = MORE_STEP;
  protected readonly W = W;
  protected readonly H = H;
  protected readonly date = date;
  protected readonly num = num;
  protected readonly level = level;
  protected readonly lede = computed(() => {
    const list = this.ps(), last = list.at(-1);
    if (!last) return '';
    const per = this.per(), yearAgo = list.length > per ? list.at(-1 - per)! : null, seam = this.seam();
    const facts: string[] = [];
    if (yearAgo?.revenue && last.revenue != null && yearAgo.revenue > 0 && !(seam && yearAgo.period < seam && last.period >= seam)) facts.push(`Revenue ${pct(last.revenue / yearAgo.revenue - 1)} year over year`);
    if (last.revenue && last.fcf != null) facts.push(`free cash flow ${level(last.fcf / last.revenue)} of revenue`);
    if (last.operatingMargin != null) facts.push(`operating margin ${level(last.operatingMargin)}`);
    return facts.length ? `${last.fiscal}: ${facts.join(', ')}.` : '';
  });
  protected readonly chart = computed(() => {
    const list = this.ps();
    const vals = list.flatMap((p) => [p.revenue ?? 0, p.fcf ?? 0]);
    const hi = Math.max(...vals, 1), lo = Math.min(...vals, 0);
    const y = (v: number) => PAD + ((hi - v) / (hi - lo)) * (H - 2 * PAD);
    const slot = W / Math.max(1, list.length), bw = Math.max(4, slot * 0.32);
    const bar = (v: number | null, x: number) => (v == null ? null
      : { x: x.toFixed(1), y: Math.min(y(v), y(0)).toFixed(1), w: bw.toFixed(1), h: Math.max(1, Math.abs(y(v) - y(0))).toFixed(1) });
    const labels = quarterLabels(list.map((p) => p.fiscal), slot);
    return { zero: y(0).toFixed(1), quarters: list.map((p, i) => {
      const x = i * slot + slot / 2;
      return { fiscal: p.fiscal, label: labels[i], rev: bar(p.revenue, x - bw - 1), fcf: bar(p.fcf, x + 1),
        tip: tip({ [p.fiscal]: date(p.period), Revenue: this.amount(p.revenue), 'Free cash flow': this.amount(p.fcf) }) };
    }) };
  });
}
