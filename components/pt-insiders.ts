/**
 * Are the people running this company buying or selling its stock?
 * @version 2.3.3
 * @evidence "<ticker> insider trading" long tail (marketing/ per-ticker SEO)
 * @evidence beta: insider net flow badge and Form 4 list
 */
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { MORE_STEP, PtMore, PtSortTh, useSort } from '@pretickt/components/ds';
import { date, money, num, usd } from '@pretickt/components/format';
import { INSIDER_LIST } from '@pretickt/components/typologies';

const LABEL: Record<string, string> = { buy: 'Buy', sell: 'Sell', other: 'Other' };
const COLS = [['date', 'Date'], ['name', 'Insider'], ['type', 'Type'], ['shares', 'Shares'], ['price', 'Price'], ['value', 'Value']] as const;
const compact = (v: number | null) => usd(v, { compact: true });

@Component({
  selector: 'pt-insiders',
  imports: [PtMore, PtSortTh],
  template: `
    @let ins = insider.value();
    @if (ins === null) {<p class="pt-na">Data not available</p>}
    @else if (ins && !ins.items.length) {
      <!-- no filing on record at all is another fact than a quiet window (a company whose insiders file no Form 4) -->
      @if (ins.filed === false) {<p class="pt-na">No SEC Form 4 filing by this company’s officers and directors is on record here, so their trades are not known.</p>}
      @else {<p class="pt-na">No insider transactions in the last {{ days() }} days.</p>}
    }
    @else if (ins) {
      <section>
        <p class="pt-lede">{{ summary() }}</p>
        <div class="pt-table-wrap">
          <table class="pt-table">
            <thead><tr>@for (c of COLS; track c[0]) {<th ptSortTh [class.pt-num-th]="c[0] === 'shares' || c[0] === 'price' || c[0] === 'value'" [state]="sort.state(c[0])" (sort)="sort.toggle(c[0])">{{ c[1] }}</th>}</tr></thead>
            <tbody>
              @for (i of rows(); track i) {
                <tr [class]="'pt-ins-row pt-ins-' + i.type">
                  <td>{{ date(i.date) }}</td>
                  <td>{{ i.name }}@if (i.title) {<div class="pt-meta">{{ i.title }}</div>}</td>
                  <td><span class="pt-ins-type">{{ LABEL[i.type] ?? 'Other' }}</span></td>
                  <td class="pt-num">{{ num(i.shares, 0) }}</td>
                  <td class="pt-num">{{ money(i.price) }}</td>
                  <td class="pt-num">{{ compact(i.value) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (hasMore()) {<pt-more (more)="shown.set(shown() + MORE_STEP)" />}
        <p class="pt-note">Source: SEC Form 4 filings. "Other" covers awards, option exercises, gifts and shares kept back for taxes. Purchases and sales can include offerings and private deals.</p>
      </section>
    }`,
})
export class PtInsiders {
  private readonly pt = inject(Pt);
  readonly ticker = input.required<string>();
  readonly days = input(365);
  protected readonly insider = this.pt.insider(() => ({ ticker: this.ticker(), days: this.days() }));
  protected readonly sort = useSort(() => this.insider.value()?.items ?? [], {
    date: (i) => i.date, name: (i) => i.name, type: (i) => i.type, shares: (i) => i.shares, price: (i) => i.price, value: (i) => i.value });
  /** The first rows of the sorted set; "Show 20 more" reveals the next ones (back to 20 when new data comes). */
  protected readonly shown = linkedSignal({ source: () => this.insider.value(), computation: () => MORE_STEP });
  protected readonly rows = computed(() => this.sort.sorted().slice(0, this.shown()));
  protected readonly hasMore = computed(() => this.sort.sorted().length > this.shown());
  protected readonly MORE_STEP = MORE_STEP;
  protected readonly COLS = COLS;
  protected readonly LABEL = LABEL;
  protected readonly date = date;
  protected readonly money = money;
  protected readonly num = num;
  protected readonly compact = compact;
  protected readonly summary = computed(() => {
    const items = this.insider.value()?.items ?? [];
    const sum = (t: 'buy' | 'sell') => items.filter((i) => i.type === t).reduce((a, i) => a + (i.value ?? 0), 0);
    const count = (t: 'buy' | 'sell', one: string) => { const n = items.filter((i) => i.type === t).length; return `${n} ${one}${n === 1 ? '' : 's'}`; };
    // the list stops at its longest: it says from which day, never the whole window (Verizon, Walmart and 13 more on www, 2026-12-23)
    const span = items.length >= INSIDER_LIST ? `since ${date(items.reduce((a, i) => (i.date < a ? i.date : a), items[0]!.date))}, the latest ${items.length} transactions` : `over the last ${this.days()} days`;
    return `Reported purchases ${compact(sum('buy'))} · sales ${compact(sum('sell'))} ${span} (${count('buy', 'purchase')}, ${count('sell', 'sale')}).`;
  });
}
