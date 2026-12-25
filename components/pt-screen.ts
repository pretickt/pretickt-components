/**
 * Which companies are on this list today (biggest movers, 52-week extremes, undervalued, insider buying, upgrades and downgrades,
 * golden and death crosses, low P/E, Piotroski 8–9, unusual volume, peers)?
 * @version 2.7.3
 * @evidence DataForSEO: "biggest stock losers today", "52 week low stocks", "undervalued stocks" (launch/data/08c-serp-undervalued-stocks.json)
 * @evidence Romeo, 2026-11-16: «in base a "da dove arrivi" ti mostro un riquadro in alto» — a row answers the click's ask with its rank and columns, the list as the page titles it
 * @evidence stockanalysis.com / finviz market-mover tables; beta: peers table on the company page
 * @evidence DataForSEO round 16 (2026-11-02): "upgrades and downgrades" 3,600/month (KD 9), "golden cross stocks" 1,000 (KD 12), "death cross
 *   stocks" 720, "low pe stocks" 720 (KD 7), Piotroski 640 (KD 6), "unusual volume stocks" 320 (KD 5) — launch/data/16-summary.json
 */
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { answer, type CtxCol, Pt } from '@pretickt/components/context';
import { MORE_STEP, PtLogo, PtMore, PtSortTh, useSort } from '@pretickt/components/ds';
import { date, distance, href, money, multiple, num, pct, plainName, stockHref, tone, usd } from '@pretickt/components/format';
import { SCREEN_MAX, type ScreenList, type ScreenRow, type Sector } from '@pretickt/components/typologies';

type Cell = { text: string; tone?: string };
const signed = (v: number | null, text = pct(v)): Cell => ({ text, tone: `pt-t-${tone(v)}` });
const COLS = {
  offHigh: { label: 'Off 52w high', cell: (r: ScreenRow) => signed(r.offHigh), value: (r: ScreenRow) => r.offHigh },
  ptUpside: { label: 'Target upside', cell: (r: ScreenRow) => signed(r.ptUpside), value: (r: ScreenRow) => r.ptUpside },
  insiderNet: { label: 'Insiders 90d', cell: (r: ScreenRow) => signed(r.insiderNet, usd(r.insiderNet, { compact: true, signed: true })), value: (r: ScreenRow) => r.insiderNet },
  volumeRatio: { label: 'Volume vs 20d', cell: (r: ScreenRow): Cell => ({ text: r.volumeRatio == null ? '—' : `${num(r.volumeRatio, 1)}×` }), value: (r: ScreenRow) => r.volumeRatio },
  rating: { label: 'Rating change', cell: (r: ScreenRow): Cell => (r.rating ? { text: `${r.rating.dir === 'up' ? 'Upgrade' : 'Downgrade'} · ${r.rating.firm}`,
    tone: `pt-t-${r.rating.dir === 'up' ? 'pos' : 'neg'}` } : { text: '—' }), value: (r: ScreenRow) => r.rating?.date ?? null },
  cross: { label: 'Crossed', cell: (r: ScreenRow): Cell => ({ text: r.cross ? date(r.cross) : '—' }), value: (r: ScreenRow) => r.cross ?? null },
  peVsSector: { label: 'P/E vs sector', cell: (r: ScreenRow) => signed(r.peVsSector ?? null, distance(r.peVsSector)), value: (r: ScreenRow) => r.peVsSector ?? null },
  fscore: { label: 'F-score', cell: (r: ScreenRow): Cell => ({ text: r.fscore == null ? '—' : `${r.fscore}/9` }), value: (r: ScreenRow) => r.fscore ?? null },
};
/** What a row's link to one of the company's pages says to a screen reader, after the company. */
const LINK_SR = { 'why-moving': ': why it moved', 'price-target': ': price targets', insiders: ': insider trades', value: ': is it a good buy', financials: ': financials' } as const;
const EXTRA: Record<ScreenList | 'peers', (keyof typeof COLS)[]> = {
  biggest_losers: ['offHigh'], biggest_gainers: ['offHigh'], '52w_low': ['offHigh'], '52w_high': ['offHigh'],
  undervalued: ['ptUpside'], insider_buying: ['insiderNet'], most_active: ['volumeRatio'], largest: ['offHigh'], peers: ['offHigh', 'ptUpside'],
  upgrades_downgrades: ['rating'], golden_cross: ['cross'], death_cross: ['cross'], low_pe: ['peVsSector'], piotroski: ['fscore'],
  unusual_volume: ['volumeRatio'],
};
function spark(v: number[]) {
  if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  return { points: v.map((c, i) => `${((i / (v.length - 1)) * 60).toFixed(1)},${(18 - ((c - lo) / span) * 16).toFixed(1)}`).join(' '),
    cls: `pt-spark pt-spark-${v.at(-1)! >= v[0]! ? 'pos' : 'neg'}` };
}
type Row = { r: ScreenRow; rank: number; chg: Cell; extra: Cell[]; spark: ReturnType<typeof spark> };

/** A market list (`list`) or the peers of one company (`peersOf`). */
@Component({
  selector: 'pt-screen',
  imports: [PtLogo, PtMore, PtSortTh],
  host: { '(pt-ctx-ask)': 'ask($event)' },
  template: `
    @let s = screen.value();
    @if (s === null) {<p class="pt-na">Data not available</p>}
    @else if (s && !s.rows.length) {<p class="pt-na">No companies match this list today.</p>}
    @else if (s) {
      <div class="pt-table-wrap" [class.pt-busy]="screen.loading()">
        <table class="pt-table">
          <thead>
            <tr>
              <th></th><th ptSortTh [state]="sort.state('company')" (sort)="sort.toggle('company')">Company</th>
              <th ptSortTh class="pt-num-th" [state]="sort.state('close')" (sort)="sort.toggle('close')">Price</th>
              <th ptSortTh class="pt-num-th" [state]="sort.state('chg')" (sort)="sort.toggle('chg')">1D</th>
              @for (c of extra(); track c.label; let j = $index) {<th ptSortTh class="pt-num-th" [state]="sort.state('x' + j)" (sort)="sort.toggle('x' + j)">{{ c.label }}</th>}
              <th ptSortTh class="pt-num-th" [state]="sort.state('pe')" (sort)="sort.toggle('pe')">P/E</th>
              <th ptSortTh class="pt-num-th" [state]="sort.state('cap')" (sort)="sort.toggle('cap')">Market cap</th><th>20D</th>
            </tr>
          </thead>
          <tbody>
            @for (x of sort.sorted(); track x.r.ticker) {
              <tr [class]="x.r.self ? 'pt-scr-row pt-scr-self' : 'pt-scr-row'">
                <td class="pt-scr-rank">{{ x.rank }}</td>
                <td><a class="pt-scr-co" [href]="rowHref(x.r.ticker)" [attr.data-card]="page() ? x.r.ticker : null"><pt-logo [ticker]="x.r.ticker" [src]="x.r.logo" /> <strong>{{ x.r.ticker }}</strong>@let nm = plainName(x.r.name); @if (nm !== x.r.ticker) {&ngsp;<span>{{ nm }}</span>}@if (page(); as pg) {<span class="pt-sr">{{ pg.sr }}</span>}</a></td>
                <td class="pt-num">{{ money(x.r.close) }}</td>
                <td class="pt-num"><span [class]="x.chg.tone">{{ x.chg.text }}</span></td>
                @for (c of x.extra; track $index) {<td class="pt-num">@if (c.tone) {<span [class]="c.tone">{{ c.text }}</span>} @else {<ng-container>{{ c.text }}</ng-container>}</td>}
                <td class="pt-num">{{ x.r.pe == null || x.r.pe <= 0 ? '—' : multiple(x.r.pe) }}</td>
                <td class="pt-num">{{ usd(x.r.marketCap, { compact: true }) }}</td>
                <td>@if (x.spark; as sp) {<svg [attr.class]="sp.cls" viewBox="0 0 60 20" aria-hidden="true"><polyline [attr.points]="sp.points" /></svg>}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (hasMore()) {<pt-more (more)="more()" />}
        <p class="pt-note">Data as of {{ date(s.asOf) }} close.</p>
      </div>
    }`,
})
export class PtScreen {
  private readonly pt = inject(Pt);
  readonly list = input<ScreenList>();
  readonly peersOf = input<string>();
  readonly limit = input(25);
  /** A list may keep to one sector (the sector pages). */
  readonly sector = input<Sector>();
  /**
   * Where a row's company link goes: the company's page, or the one of its pages that answers the list (gainers → why it moved).
   * Search engines crawl a page by the links it gets from pages they visit often (internal links, 2026-11-14); the card still opens
   * on it (`data-card`) and screen readers hear where it goes.
   */
  readonly link = input<'hub' | 'why-moving' | 'price-target' | 'insiders' | 'value' | 'financials'>('hub');

  private readonly kind = computed<ScreenList | 'peers'>(() => (this.peersOf() ? 'peers' : this.list() ?? 'biggest_losers'));
  /** "Show 20 more" asks the list again with 20 more rows; the shown rows stay until the answer comes. */
  protected readonly shown = linkedSignal(() => this.limit());
  protected readonly screen = this.pt.screen(() => {
    const k = this.kind();
    const sector = this.sector();
    return { scope: k === 'peers' ? { peersOf: this.peersOf()! } : { list: k, ...(sector ? { sector } : {}) }, limit: this.shown() };
  });
  /** More may exist while the last answer filled what it was asked for, up to the whole universe. */
  protected readonly hasMore = computed(() => {
    const asked = (this.screen.params() as { limit?: number } | undefined)?.limit ?? 0;
    return (this.screen.value()?.rows.length ?? 0) >= asked && asked > 0 && asked < SCREEN_MAX;
  });
  protected more() { this.shown.update((n) => Math.min(n + MORE_STEP, SCREEN_MAX)); }
  protected readonly extra = computed(() => EXTRA[this.kind()].map((k) => COLS[k]));
  private readonly rows = computed<Row[]>(() => (this.screen.value()?.rows ?? []).map((r, i) => ({
    r, rank: i + 1, chg: signed(r.chg1d), extra: this.extra().map((c) => c.cell(r)), spark: spark(r.spark) })));
  // headers sort the rows the list already has; the rank stays the list's own
  protected readonly sort = useSort(() => this.rows(), {
    company: (x) => x.r.ticker, close: (x) => x.r.close, chg: (x) => x.r.chg1d, pe: (x) => (x.r.pe == null || x.r.pe <= 0 ? null : x.r.pe),
    cap: (x) => x.r.marketCap, x0: (x) => this.extra()[0]?.value(x.r) ?? null, x1: (x) => this.extra()[1]?.value(x.r) ?? null,
  });
  /** null: the company's page (the default, and a value it does not know). */
  protected readonly page = computed(() => { const l = this.link(); return l && l !== 'hub' && LINK_SR[l] ? { slug: l, sr: LINK_SR[l] } : null; });
  protected rowHref(ticker: string) { const p = this.page(); return p ? href(`/stocks/${ticker.toLowerCase()}/${p.slug}/`) : stockHref(ticker); }
  /**
   * The click's ask on a row (pt-ctx-ask): its rank among the rows shown and its columns as printed; the list as the page titles it
   * (its section's heading) and its full page (the section's "See all", or the section itself on the list's own page); peers: whose.
   */
  protected ask(e: Event) {
    const link = e.target as Element, href = link.getAttribute?.('href');
    const rows = this.rows(), x = rows.find((y) => this.rowHref(y.r.ticker) === href);
    if (!x) return;
    const cols: CtxCol[] = [{ label: 'Today', ...x.chg }, ...x.extra.map((c, j) => ({ label: this.extra()[j]!.label, ...c }))];
    const section = link.closest?.('section'), more = section?.querySelector('.pt-section-more')?.getAttribute('href');
    const where = more ?? (section?.id ? `#${section.id}` : '');
    const self = rows.find((y) => y.r.self)?.r;
    if (this.kind() === 'peers') {
      if (self) answer(e, { kind: 'peers', d: { of: { ticker: self.ticker, name: plainName(self.name) }, href: where, cols } });
      return;
    }
    answer(e, { kind: 'list', d: { title: section?.querySelector('.pt-section-title')?.textContent?.trim() ?? '', href: where, rank: x.rank, of: rows.length, cols } });
  }
  protected readonly plainName = plainName;
  protected readonly money = money;
  protected readonly multiple = multiple;
  protected readonly usd = usd;
  protected readonly date = date;
}
