/**
 * What happened to this stock's price, and which earnings, dividends, splits and analyst moves happened along the way?
 * @version 2.4.5
 * @evidence design of the fund pages, 2026-11-05, section 7: a fund's chart marks market events, not analyst actions
 * @evidence design of the sector pages, 2026-11-07, section 6: with `sector`, what its companies are worth over the year (our own sum, not an index), its 5 largest companies' reports
 * @evidence design of the fund pages, 2026-11-05: on a fund's chart a report is one of its holdings', and its tooltip names the company
 * @evidence beta: the price chart with event markers on the company page
 * @evidence DataForSEO: "<ticker> earnings date", "<ticker> dividend" families (launch/data)
 */
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { applyXViewport, applyYViewport, closeAt, FULL_VIEWPORT, isoDay, linePath, monthTicks, padTime, PtChart, PtTimeAxis, PtToggles, PtYAxis, type Viewport } from '@pretickt/components/ds';
import { amount, date, money, num, pct, plainName, tip, usd } from '@pretickt/components/format';
import { possessive, RANGE_SESSIONS, RANGES, type EventItem, type PriceBar, type RangeValue, type Sector } from '@pretickt/components/typologies';

// Price labels sit in the right-hand strip you can grab to stretch the scale (beta / TradingView layout).
export const W = 720, H = 260, L = 6, R = 46, T = 12, B = 24;
export const PLOT_W = W - R, PLOT_H = H - B;

/** One marker per day and kind: busy days (a dozen analyst notes after earnings) collapse into one dot. */
export interface Marker { kind: string; date: string; items: EventItem[]; cx: number; cy: number; future: boolean }

/** A rating reiteration is not an event; it would bury the chart in dots. */
export const isEvent = (e: EventItem) => !(e.kind === 'analyst' && e.meta.action === 'maintain');

/**
 * Pure chart geometry: calendar-day x scale up to the last event (so future events have room) plus the time pad (so the last one
 * stands clear of the price axis), close-price y scale, seen through `viewport`.
 */
export function layout(points: PriceBar[], items: EventItem[], viewport: Viewport = FULL_VIEWPORT) {
  if (!points.length) return null;
  const first = points[0]!.t, last = points.at(-1)!.t;
  const shown = items.filter((e) => e.date >= first && isEvent(e));
  const end = shown.reduce((m, e) => (e.date > m ? e.date : m), last);
  const span = padTime(isoDay(first), Math.max(isoDay(first) + 1, isoDay(end)));
  const { min: d0, max: d1 } = applyXViewport(span.min, span.max, viewport);
  const x = (day: number) => L + ((day - d0) / (d1 - d0 || 1)) * (PLOT_W - L);
  let lo = Infinity, hi = -Infinity;
  for (const p of points) { lo = Math.min(lo, p.c); hi = Math.max(hi, p.c); }
  const pad = (hi - lo) * 0.08 || hi * 0.05 || 1;
  ({ lo, hi } = applyYViewport(lo - pad, hi + pad, viewport));
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const groups = new Map<string, EventItem[]>();
  for (const e of shown) { const k = `${e.date}|${e.kind}`; const g = groups.get(k); if (g) g.push(e); else groups.set(k, [e]); }
  const used = new Map<string, number>();
  const markers: Marker[] = [...groups.values()].map((list) => {
    const { date: d, kind } = list[0]!;
    const n = used.get(d) ?? 0;
    used.set(d, n + 1);
    return { kind, date: d, items: list, cx: x(isoDay(d)), cy: y(closeAt(points, d)) - 12 - n * 12, future: d > last };
  });
  // A split is rare and the point of the stock-split page: it is drawn last and lifted above any marker it would sit on (on 5Y a day is under a
  // unit wide, so NVDA's dividend of Jun 11 2024 covered the 10-for-1 of Jun 10).
  const placed = markers.filter((m) => m.kind !== 'split');
  for (const s of markers.filter((m) => m.kind === 'split')) {
    while (placed.some((o) => Math.hypot(o.cx - s.cx, o.cy - s.cy) < 12)) s.cy -= 12;
    placed.push(s);
  }
  return {
    path: linePath(points.map((p) => [x(isoDay(p.t)), y(p.c)])),
    markers: placed,
    yTicks: [0, 1, 2, 3].map((i) => { const v = lo + ((hi - lo) * (i + 0.5)) / 4; return { v, y: Math.round(y(v) * 10) / 10 }; }),
    xTicks: monthTicks(d0, d1).map((t) => ({ label: t.label, x: Math.round(x(t.day) * 10) / 10 })),
  };
}

/** One row per event kind: marker glyph, plural for grouped tooltips, legend entry. Unknown kinds render as a plain dot. */
const KINDS: Record<string, { glyph: string; plural: string; legend: string }> = {
  earnings: { glyph: 'E', plural: 'earnings reports', legend: 'earnings' },
  dividend: { glyph: 'D', plural: 'dividends', legend: 'dividend' },
  split: { glyph: 'S', plural: 'splits', legend: 'split' },
  analyst: { glyph: 'A', plural: 'analyst actions', legend: 'analyst rating change' },
  macro: { glyph: 'M', plural: 'market events', legend: 'market event' },
};
const legendOf = (kinds: readonly string[]) => kinds.map((k) => `${KINDS[k]!.glyph} ${KINDS[k]!.legend}`).join(' · ');
const COMPANY_KINDS = ['earnings', 'dividend', 'split', 'analyst'] as const, FUND_KINDS = ['earnings', 'dividend', 'split', 'macro'] as const;
/** A sector's chart: its 5 largest companies' reports and the market's dates (it pays no dividend of its own). */
const SECTOR_KINDS = ['earnings', 'macro'] as const;

function tipFor(e: EventItem, own: string): string {
  switch (e.kind) {
    case 'earnings': {
      const m = e.meta;
      const surprise = m.epsActual != null && m.epsEst ? (m.epsActual - m.epsEst) / Math.abs(m.epsEst) : null;
      return tip({ ...(e.ticker && e.ticker !== own ? { Company: plainName(e.name ?? e.ticker) } : {}), Earnings: date(e.date), Time: m.time ? m.time.toUpperCase() : null,
        // a report with its actual EPS, or with one left out (`withheld`), happened: the date's status no longer matters (the provider may never flip its flag)
        Status: m.confirmed == null || m.epsActual != null || m.withheld ? null : m.confirmed ? 'Confirmed by the company' : 'Estimated date', 'EPS est.': m.epsEst == null ? null : num(m.epsEst),
        'EPS actual': m.epsActual != null ? num(m.epsActual) : m.withheld ? 'not comparable' : null, Surprise: surprise == null ? null : pct(surprise) });
    }
    case 'dividend':
      return tip({ Dividend: amount(e.meta.amount), 'Ex-date': date(e.date), 'Pay date': e.meta.payDate ? date(e.meta.payDate) : null });
    case 'split':
      return tip({ Split: `${e.meta.numerator}-for-${e.meta.denominator}`, Date: date(e.date) });
    case 'macro':
      return tip({ [e.meta.label]: e.meta.event ?? '', Date: date(e.date) });
    case 'analyst':
      return tip({ [e.meta.firm || 'Analyst']: `${e.meta.action}${e.meta.from || e.meta.to ? ` ${e.meta.from ?? '?'} → ${e.meta.to ?? '?'}` : ''}`, Date: date(e.date) });
    default:
      return tip({ Event: String((e as { kind: string }).kind), Date: date((e as { date: string }).date) });
  }
}
/** Tooltip for a marker: the event itself, or a count with the first few entries. */
function tipForGroup(m: Marker, own: string): string {
  if (m.items.length === 1) return tipFor(m.items[0]!, own);
  const o: Record<string, string> = { [`${m.items.length} ${KINDS[m.kind]?.plural ?? 'events'}`]: date(m.date) };
  for (const e of m.items.slice(0, 5)) {
    const label = e.kind === 'analyst' ? e.meta.firm : e.kind;
    const value = e.kind === 'analyst' ? `${e.meta.action}${e.meta.to ? ` → ${e.meta.to}` : ''}` : date(e.date);
    let k = label;
    for (let i = 2; k in o; i++) k = `${label} (${i})`;
    o[k] = value;
  }
  if (m.items.length > 5) o['More'] = `+${m.items.length - 5}`;
  return tip(o);
}

@Component({
  selector: 'pt-price-events',
  imports: [PtChart, PtToggles, PtYAxis, PtTimeAxis],
  template: `
    @let s = source();
    @if (s !== undefined && !g()) {<p class="pt-na">Data not available</p>}
    @else if (g(); as g) {
      <figure class="pt-chart" [class.pt-busy]="series.loading() || events.loading()">
        @if (!sector()) {<div ptToggles [value]="picked()" [options]="RANGE_TOGGLES" aria-label="Range" (choose)="pick($event)"></div>}
        <div ptChart [w]="W" [h]="H" [plotW]="PLOT_W" [plotH]="PLOT_H" [id]="chartId()" [label]="chartName()" [(view)]="view">
          <svg:g ptAxes>
            <svg:g ptYAxis [w]="W" [plotW]="PLOT_W" [ticks]="g.yTicks" [compact]="!!sector()"></svg:g>
            <svg:g ptTimeAxis [h]="H" [plotW]="PLOT_W" [ticks]="g.xTicks"></svg:g>
          </svg:g>
          <svg:g ptPlot>
            <path class="pt-line" [attr.d]="g.path" />
            @for (m of g.markers; track m.date + '|' + m.kind) {
              <g [attr.class]="markerClass(m)" tabindex="0" [attr.data-tip]="tipForGroup(m)">
                <circle [attr.cx]="m.cx.toFixed(1)" [attr.cy]="m.cy.toFixed(1)" r="6" />
                <text [attr.x]="m.cx.toFixed(1)" [attr.y]="(m.cy + 3).toFixed(1)" text-anchor="middle">{{ KINDS[m.kind]?.glyph ?? '•' }}</text>
              </g>
            }
          </svg:g>
        </div>
        <p class="pt-lede">{{ caption() }}</p>
      </figure>
    }`,
})
export class PtPriceEvents {
  private readonly pt = inject(Pt);
  /** A company's or a fund's ticker; or `sector`, for what its companies are worth over the year (from its basket: no range to pick). */
  readonly ticker = input<string | null>(null);
  readonly sector = input<Sector | null>(null);
  readonly range = input<RangeValue>('1y');
  /** On a fund's page: market events in place of analyst actions, which rate its holdings, not it. */
  readonly fund = input(false);
  /**
   * The ex-day of the latest dividend our records hold and the adjusted closes do not carry (Rio Tinto's of Mar 6, 2026), as the generator finds it at
   * each build; null, almost always. A window that starts before it does not say that dividends are in.
   */
  readonly dividendGap = input<string | null>(null);

  /** The reader's choice (the toggle); the captions follow the data on screen (`series.params()`). */
  protected readonly picked = linkedSignal(() => this.range());
  private readonly own = () => { const t = this.ticker(); return t && !this.sector() ? t : null; };
  protected readonly series = this.pt.priceSeries(() => { const t = this.own(); return t ? { tickers: [t], range: this.picked(), interval: '1d' as const, rebase: false } : null; });
  private readonly sectorCall = this.pt.sector(() => { const s = this.sector(); return s ? { sector: s } : null; });
  protected readonly events = this.pt.events(() => {
    const s = this.sector(), t = this.own();
    if (s) return { scope: { by: 'sector' as const, sector: s, range: '1y' as const, ahead: 90 }, kinds: [...SECTOR_KINDS] };
    return t ? { scope: { by: 'ticker' as const, ticker: t, range: this.picked(), ahead: 90 }, kinds: [...(this.fund() ? FUND_KINDS : COMPANY_KINDS)] } : null;
  });
  /** What the chart draws, or null when there is nothing to: a sector's basket, else the price series. */
  protected readonly source = computed(() => (this.sector() ? this.sectorCall.value() : this.own() ? this.series.value() : null));
  protected readonly shown = computed(() => (this.sector() ? '1y' : (this.series.params() as { range?: RangeValue } | undefined)?.range ?? this.picked()));
  protected readonly chartId = computed(() => `pe${this.ticker() ?? (this.sector() ?? '').toLowerCase().replace(/\W+/g, '-')}`);
  protected readonly chartName = computed(() => (this.sector() ? `What ${possessive(this.sector()!)} companies are worth, ${this.shown()}` : `${this.ticker()} price, ${this.shown()}`));
  /** New data on screen: back to the full view. */
  protected readonly view = linkedSignal<unknown, Viewport>({ source: () => this.series.params(), computation: () => FULL_VIEWPORT });

  protected readonly W = W; protected readonly H = H; protected readonly PLOT_W = PLOT_W; protected readonly PLOT_H = PLOT_H;
  protected readonly KINDS = KINDS;
  protected readonly RANGE_TOGGLES = RANGES.map((r) => [r, r.toUpperCase()] as const);
  protected readonly tipForGroup = (m: Marker) => tipForGroup(m, this.ticker() ?? '');
  protected markerClass = (m: Marker) => `pt-mk pt-mk-${KINDS[m.kind] ? m.kind : 'other'}${m.future ? ' pt-mk-future' : ''}`;

  protected pick(r: RangeValue) { this.picked.set(r); this.series.retry(); this.events.retry(); }

  private readonly points = computed((): PriceBar[] => {
    if (!this.sector()) return this.series.value()?.[0]?.points ?? [];
    return (this.sectorCall.value()?.series ?? []).map(({ t, c }) => ({ t, o: c, h: c, l: c, c, v: 0 }));
  });
  protected readonly g = computed(() => layout(this.points(), this.events.value()?.items ?? [], this.view()));
  protected readonly caption = computed(() => {
    const p = this.points(), s = this.sector();
    if (!p.length) return '';
    // a series shorter than the range (a company listed since: the API sends the range's last sessions, fewer when it has fewer) names its own period
    const period = !s && p.length < RANGE_SESSIONS[this.shown()] ? `since ${date(p[0]!.t)}` : `over ${this.shown()}`;
    const change = `${pct(p.at(-1)!.c / p[0]!.c - 1)} ${period}${s || (this.dividendGap() ?? '') > p[0]!.t ? '' : ', any dividends included'}`, missing = this.events.value() ? '' : ' · Events not available';
    if (s) return `What ${possessive(s)} companies are worth: today's shares at each day's adjusted close, our own sum · ${usd(p.at(-1)!.c, { compact: true })} · ${change} · ${legendOf(SECTOR_KINDS)}${missing}`;
    return `Last close ${money(p.at(-1)!.c)} · ${change} · ${legendOf(this.fund() ? FUND_KINDS : COMPANY_KINDS)}${missing}`;
  });
}
