/**
 * What do this stock's technicals say today? One paragraph (support and resistance with their distances, the 50 and 200-day averages and their last cross, the RSI,
 * the 52-week high, the volume, and which of them is unusual for this stock), one chart with those levels, at most three sentences on what came after
 * its states of today or of the last month the other times — its own times against its ordinary days, from ten of them —, and the two questions whose answer is this stock's alone. Never a verdict.
 * @version 2.3.0
 * @evidence DataForSEO round 20 (US, 2026-11-17): «nvda rsi» 590, «nvda 200 day moving average» 480, «nvda technical analysis» 480, «nvda support and resistance» 390, «spy support and resistance» 480, «spy 200 day moving average» 590
 * @evidence Romeo, 2026-11-18, on www: NVDA's resistance «sembra un supporto»; all companies' median «la preferisco continua»; Bollinger «un grafico classico a bande»; MACD «deve dire cosa esprime di solito»; the after chart «più carino e che fa comprendere meglio»
 * @evidence Romeo, 2026-11-17: «una card per ogni aspetto tecnico, con insight statistici su cosa è successo in passato», «devono esserci i grafici e la pagina deve essere seo friendly»
 * @evidence index audit of www, 2026-12-30: about 2,000 words a page, 2 of them its own once names and numbers are masked, 17–19% method notes, conclusions from 3 cases
 */
import { Component, computed, inject, input } from '@angular/core';
import { Pt } from '@pretickt/components/context';
import { date, level, money, num, pageNamed, pct, tip } from '@pretickt/components/format';
import { fiveYears, type TechCard, type TechCardKey, type Technicals, type TechSum } from '@pretickt/components/typologies';

const W = 600, PH = 230, M = { l: 6, r: 72, t: 10, b: 20 };
/** An axis label's price: no cents from $1,000 (the margin's width). */
const tick = (v: number) => money(v, Math.abs(v) >= 1000 ? 0 : 2);
/** The least distance between two labels of the right margin, in chart units: a phone writes them at 16. */
const LAB_GAP = 17;
/** Fewer of the stock's own times than this say nothing. */
const ENOUGH = 10;
/** A reading is unusual outside the middle 95 of 100 of the stock's own days. */
const TAIL = 0.025;
/** The sessions of a month: a state that began in them is still on the page. */
const MONTH = 21;

/** The most sentences on the other times. */
const TOLD = 3;

/**
 * Each state in three ways ({T} the ticker): true today without a recent start, begun on a day, and after "After" for the ones told short. The times counted
 * are the days it was entered: the short form is the entry, never the being in it.
 */
export const STATE: Record<string, [now: string, began: string, after: string]> = {
  'rsi:below30': ['{T}\'s RSI is under 30', '{T}\'s RSI went under 30', 'its RSI went under 30'],
  'rsi:above70': ['{T}\'s RSI is over 70', '{T}\'s RSI went over 70', 'its RSI went over 70'],
  'support:near': ['{T} is within 5% above a support', '{T} came within 5% above a support', 'it came within 5% above a support'],
  'resistance:near': ['{T} is within 5% under a resistance', '{T} came within 5% under a resistance', 'it came within 5% under a resistance'],
  'ma200:below': ['{T} is below its 200-day average', '{T} fell below its 200-day average', 'a fall below its 200-day average'],
  'ma200:above': ['{T} is above its 200-day average', '{T} rose above its 200-day average', 'a rise above its 200-day average'],
  'mas:belowAll': ['{T} is below its 20, 50 and 100-day averages', '{T} fell below its 20, 50 and 100-day averages', 'a fall below its 20, 50 and 100-day averages'],
  'mas:aboveAll': ['{T} is above its 20, 50 and 100-day averages', '{T} rose above its 20, 50 and 100-day averages', 'a rise above its 20, 50 and 100-day averages'],
  'cross:golden': ['{T}\'s 50-day average is above the 200-day', '{T}\'s 50-day average crossed above the 200-day', 'a golden cross'],
  'cross:death': ['{T}\'s 50-day average is below the 200-day', '{T}\'s 50-day average crossed below the 200-day', 'a death cross'],
  'bollinger:belowLower': ['{T} is below its lower Bollinger Band', '{T} closed below its lower Bollinger Band', 'a close below its lower Bollinger Band'],
  'bollinger:aboveUpper': ['{T} is above its upper Bollinger Band', '{T} closed above its upper Bollinger Band', 'a close above its upper Bollinger Band'],
  'macd:pos': ['{T}\'s MACD is above its signal line', '{T}\'s MACD rose above its signal line', 'its MACD rose above its signal line'],
  'macd:neg': ['{T}\'s MACD is below its signal line', '{T}\'s MACD fell below its signal line', 'its MACD fell below its signal line'],
  ...Object.fromEntries([10, 20, 30, 40].map((d) => [`high:off${d}`, [`{T} is ${d}% or more below its 52-week high`, `{T} fell ${d}% below its 52-week high`, `a fall to ${d}% below its 52-week high`]])),
};
const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;
const and = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const share = (m: TechSum) => Math.round((m.up / m.n) * 100);
const side = (v: number) => `${level(Math.abs(v))} ${v < 0 ? 'below' : 'above'}`;
const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
const cardOf = (d: Technicals, k: TechCardKey) => d.cards.find((c) => c.key === k);

/** The middle and the average change, only when they point in different directions. */
export function split(m: TechSum): string {
  const a = Math.round((m.med ?? 0) * 1e3), b = Math.round((m.avg ?? 0) * 1e3);
  return a * b < 0 ? `, though the middle change was ${pct(m.med)} and the average ${pct(m.avg)}` : '';
}

/** The chart: two years of weekly closes, the 50 and 200-day averages, today's support and resistance and the closes they are made of. */
export function levelChart(d: Technicals) {
  const sup = cardOf(d, 'support'), res = cardOf(d, 'resistance'), from = (sup ?? res)?.chart.from ?? 0;
  const t = d.weekly.t.slice(from), p = d.weekly.c.slice(from), n = t.length;
  if (n < 2) return null;
  const lines = (cardOf(d, 'cross')?.chart.lines ?? []).map((l) => ({ k: l.k, v: l.v.slice(from) }));
  const levels = [sup, res].flatMap((c) => c?.chart.levels ?? []), marks = [sup, res].flatMap((c) => (c ? c.chart.marks.map((m) => ({ ...m, on: c.chart.levels[0]?.v })) : []));
  const vals = [...p, ...lines.flatMap((l) => l.v.filter((v): v is number => v != null)), ...levels.map((l) => l.v)];
  const top = Math.max(...vals), bottom = Math.min(...vals), lo = bottom * 0.97, hi = top * 1.03;
  const x = (i: number) => M.l + (i / (n - 1)) * (W - M.l - M.r), y = (v: number) => M.t + ((hi - v) / (hi - lo || 1)) * (PH - M.t - M.b);
  // the two levels' prices, pushed apart when they would overlap; the scale's own ends only where they are clear of them
  const labs = levels.map((l) => ({ label: tick(l.v), at: y(l.v) })).sort((a, b) => a.at - b.at);
  if (labs.length === 2 && labs[1]!.at - labs[0]!.at < LAB_GAP) { const mid = (labs[0]!.at + labs[1]!.at) / 2; labs[0]!.at = mid - LAB_GAP / 2; labs[1]!.at = mid + LAB_GAP / 2; }
  const ends = [top, bottom].map((v) => ({ label: tick(v), at: y(v) })).filter((e) => labs.every((l) => Math.abs(l.at - e.at) >= LAB_GAP));
  const at = new Map(t.map((s, i) => [s, i]));
  return {
    price: path(p.map((v, i) => [x(i), y(v)])),
    lines: lines.map((l, i) => ({ cls: `pt-tech-l${i}`, d: path(l.v.flatMap((v, j) => (v == null ? [] : [[x(j), y(v)] as [number, number]]))) })),
    levels: levels.map((l) => y(l.v).toFixed(1)), labs: labs.map((l) => ({ label: l.label, y: l.at.toFixed(1) })), ends: ends.map((e) => ({ label: e.label, y: e.at.toFixed(1) })),
    marks: marks.flatMap((m) => { const i = at.get(m.t); return i == null ? [] : [{ cx: x(i).toFixed(1), cy: y(m.on ?? p[i]!).toFixed(1), tip: tip({ [date(m.t)]: `turned ${m.k === 'turnUp' ? 'up' : 'down'} at ${money(m.v ?? p[i]!)}` }) }]; }),
    now: { cx: x(n - 1).toFixed(1), cy: y(p[n - 1]!).toFixed(1) },
    ticks: [0, Math.floor((n - 1) / 2), n - 1].map((i) => ({ x: x(i).toFixed(1), label: date(t[i]!).replace(/ \d+,/, ''), anchor: i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' })),
  };
}

export interface StateRow { key: string; /** The day it began, within a month; null for a state of today that began before. */ on: string | null; /** Its earlier times with a month behind them. */ own: TechSum }
/** The states of today, one an aspect at most; where today has none (an RSI between 30 and 70), the last that began within a month. */
export function rowsOf(d: Technicals): StateRow[] {
  const month = d.daily.t.at(-1 - MONTH) ?? d.since;
  return d.cards.flatMap((c: TechCard): StateRow[] => {
    const today = c.states.find((s) => s.key === c.state);
    const lately = c.states.filter((s) => (s.episodes.at(-1)?.t ?? '') > month).sort((a, b) => (a.episodes.at(-1)!.t < b.episodes.at(-1)!.t ? 1 : -1))[0];
    const s = today ?? lately, k = s && `${c.key}:${s.key}`;
    return s && k && STATE[k] ? [{ key: k, on: (s.episodes.at(-1)?.t ?? '') > month ? s.episodes.at(-1)!.t : null, own: s.earlier ?? s.stock[0] }] : [];
  });
}

/**
 * What came a month after, the other times, in sentences: the states with ten earlier times of the stock's own, the furthest from its ordinary day first (in
 * standard errors) and in full, two more in short, then what such gaps are worth: the widest of several states is wide by luck alone (review of 2026-12-30: on 769 companies and funds a
 * two-standard-error gap was on 8.6% of the pages, on 11.1% with random dates), so none is ever told as more than that. None without such a state, nor on a row stored
 * before the ordinary day.
 */
export function otherTimes(d: Technicals): string[] {
  const b = d.base?.[0], T = d.ticker;
  if (!b?.n) return [];
  const p = b.up / b.n, far = (m: TechSum) => Math.abs(m.up / m.n - p) / Math.sqrt((p * (1 - p)) / m.n || 1);
  const all = rowsOf(d).filter((r) => r.own.n >= ENOUGH).sort((x, y) => far(y.own) - far(x.own)), told = all.slice(0, TOLD);
  if (!told.length) return [];
  const { key, on, own } = told[0]!, [now, began] = STATE[key]!;
  const out = [`${(on ? `${began} on ${date(on)}` : now).replace('{T}', T)}. After the ${own.n} earlier times ${fiveYears(d) ? 'in five years' : `since ${date(d.since)}`} it was higher a month later ` +
    `${times(own.up)} (${share(own)}%), against ${share(b)}% of its ordinary days${split(own)}.`,
    ...told.slice(1).map((r) => `After ${STATE[r.key]![2]}: ${r.own.up} of ${r.own.n} (${share(r.own)}%).`)];
  out.push(all.length === 1 ? 'A gap like this turns up about as often by luck.' : all.length <= 3 ? 'Gaps like these turn up about as often by luck.' : `These are the widest gaps of the ${all.length} states we looked at; gaps like these turn up about as often by luck.`);
  return out;
}

@Component({
  selector: 'pt-technicals',
  template: `
    @let d = data.value();
    @if (d === null) {<p class="pt-na">Data not available</p>}
    @else if (d) {
      <div class="pt-tech" [class.pt-busy]="data.loading()">
        <section class="pt-tech-part" data-faq>
          <h2 data-faq-q>What do {{ owner() }} technicals say today?</h2>
          <p data-faq-a>{{ today() }}</p>
        </section>
        @if (chart(); as g) {
          <div>
            <svg class="pt-chart-svg pt-tech-svg" [attr.viewBox]="'0 0 ' + W + ' ' + PH" role="img" [attr.aria-label]="d.ticker + ', weekly closes ' + levelSpan() + ', with its nearest support and resistance and its moving averages'">
              @for (e of g.ends; track e.y) {<line class="pt-grid" x1="0" [attr.x2]="W - M.r" [attr.y1]="e.y" [attr.y2]="e.y" /><text class="pt-axis" [attr.x]="W - M.r + 4" [attr.y]="e.y" dy="3">{{ e.label }}</text>}
              @for (l of g.levels; track $index) {<line class="pt-tech-level" x1="0" [attr.x2]="W - M.r" [attr.y1]="l" [attr.y2]="l" />}
              @for (l of g.labs; track $index) {<text class="pt-tech-lab" [attr.x]="W - M.r + 4" [attr.y]="l.y" dy="3">{{ l.label }}</text>}
              @for (l of g.lines; track l.cls) {<path [class]="l.cls" [attr.d]="l.d" />}
              <path class="pt-tech-price" [attr.d]="g.price" />
              @for (m of g.marks; track $index) {<circle class="pt-tech-turn" [attr.cx]="m.cx" [attr.cy]="m.cy" r="3.5" [attr.data-tip]="m.tip" />}
              <circle class="pt-stats-now" [attr.cx]="g.now.cx" [attr.cy]="g.now.cy" r="4" />
              @for (k of g.ticks; track k.x) {<text class="pt-axis" [attr.x]="k.x" [attr.y]="PH - 4" [attr.text-anchor]="k.anchor">{{ k.label }}</text>}
            </svg>
            <p class="pt-legend"><span class="pt-key pt-tech-key-price">{{ d.ticker }}</span>
              @if (g.lines.length) {<span class="pt-key pt-tech-key-l0">50-day average</span><span class="pt-key pt-tech-key-l1">200-day average</span>}
              @if (g.levels.length) {<span class="pt-key pt-tech-key-level">{{ g.levels.length > 1 ? 'Support and resistance' : cardLevel() }}</span>}
              @if (g.marks.length) {<span class="pt-key pt-tech-key-turn">Closes it turned at</span>}</p>
          </div>
        }
        @if (others(); as o) {<section class="pt-tech-part"><h2>What came a month after, the other times</h2><p>{{ o }}</p></section>}
        @for (f of faq(); track f.q) {
          <section class="pt-tech-part" data-faq><h2 data-faq-q>{{ f.q }}</h2><p data-faq-a>{{ f.a }}</p></section>
        }
      </div>
    }`,
})
export class PtTechnicals {
  private readonly pt = inject(Pt);
  readonly ticker = input.required<string>();

  protected readonly data = this.pt.technicals(() => ({ ticker: this.ticker() }));
  protected readonly W = W; protected readonly PH = PH; protected readonly M = M;

  protected readonly chart = computed(() => { const d = this.data.value(); return d ? levelChart(d) : null; });
  protected readonly others = computed(() => { const d = this.data.value(); return d ? otherTimes(d).join(' ') : ''; });
  protected readonly cardLevel = computed(() => (this.now('support', 'level') != null ? 'Support' : 'Resistance'));

  private now(card: TechCardKey, k: string): number | null { const d = this.data.value(); return (d && cardOf(d, card)?.now[k]) ?? null; }
  /** "in the last five years", or "since <date>" for a shorter history and for 1,260 closes reaching further back (gaps: BMNR's to Aug 20, 2020; 2026-12-20). */
  private window() { const d = this.data.value()!; return fiveYears(d) ? 'in the last five years' : `since ${date(d.since)}`; }
  /** What the levels read: two years of closes, or all of a shorter history. */
  protected levelSpan() { const d = this.data.value()!; return !d.fullWindow && Date.parse(d.asOf) - Date.parse(d.since) < 730 * 86_400_000 ? `since ${date(d.since)}` : 'in the last two years'; }
  protected owner() { return `${this.data.value()!.ticker}'s`; }

  /** Today in one paragraph, every figure with what it is measured against. */
  protected today(): string {
    const d = this.data.value()!, now = (c: TechCardKey, k: string) => this.now(c, k), out: string[] = [];
    const s = now('support', 'level'), sd = now('support', 'dist'), r = now('resistance', 'level'), rd = now('resistance', 'dist');
    const sup = s != null && sd != null ? `support at ${money(s)} (${level(Math.abs(sd))} below)` : null, res = r != null && rd != null ? `resistance at ${money(r)} (${level(Math.abs(rd))} above)` : null;
    out.push(`${pageNamed(d.name, d.ticker)} closed at ${money(d.close)} on ${date(d.daily.t.at(-1) ?? d.asOf)}, ${sup && res ? `between ${sup} and ${res}`
      : sup ? `over every price it turned at ${this.levelSpan()}: no resistance above, the nearest ${sup}` : res ? `under every price it turned at ${this.levelSpan()}: no support below, the nearest ${res}`
        : `with no support or resistance ${this.levelSpan()}`}.`);
    const d50 = now('mas', 'd50'), m50 = now('mas', 'ma50'), d200 = now('ma200', 'dist'), m200 = now('ma200', 'ma');
    const avgs = [...(d50 != null ? [`${side(d50)} its 50-day average of ${money(m50)}`] : []), ...(d200 != null ? [`${side(d200)} its 200-day average of ${money(m200)}`] : [])];
    if (avgs.length) out.push(`It is ${avgs.join(' and ')}${this.cross()}.`);
    const rsi = now('rsi', 'rsi'), off = now('high', 'dist'), high = now('high', 'high');
    const parts = [...(rsi != null ? [`its 14-day RSI is ${num(rsi, 1)}, ${rsi > 70 ? 'over the 70 usually called overbought' : rsi < 30 ? 'under the 30 usually called oversold' : 'neither overbought nor oversold'}`] : []),
      ...(off != null ? [off > -0.0005 ? `the price is at its 52-week high of ${money(high)}` : `the price is ${side(off)} its 52-week high of ${money(high)}`] : [])];
    if (parts.length) { const x = parts.join('; '); out.push(`${x.charAt(0).toUpperCase()}${x.slice(1)}.`); }
    const vol = d.usual?.['volume'];
    // a session without trades (halted) has no volume to compare
    if (vol && vol.v > 0) out.push(`Volume was ${num(vol.v, 1)} times its 20-day average.`);
    const odd = this.unusual();
    if (odd) out.push(odd);
    return out.join(' ');
  }

  private cross(): string {
    const d = this.data.value()!, c = cardOf(d, 'cross');
    if (!c) return '';
    const g = c.state === 'golden', at = g ? 'above' : 'below', ago = c.now['ago'];
    // an older row has no `crossed`: the day is in the year of sessions it carries, or it is not said
    const on = d.crossed ?? (d.crossed === undefined && ago != null ? d.daily.t.at(-1 - ago) : undefined);
    if (on) return `; the 50-day has been ${at} the 200-day since the ${g ? 'golden' : 'death'} cross of ${date(on)}`;
    return d.crossed === null ? `; the 50-day has not crossed the 200-day ${this.window()} and is ${at} it` : `; the 50-day is ${at} the 200-day`;
  }

  /** Which of today's readings is outside the middle 95 of 100 of the stock's own days, or that none is. Null on a row stored before the ranks. */
  private unusual(): string | null {
    const d = this.data.value()!, u = d.usual && { ...d.usual };
    if (u && !((u['volume']?.v ?? 1) > 0)) delete u['volume'];
    if (!u || !Object.keys(u).length) return null;
    const than = (b: number, up: boolean) => `than on ${Math.min(99, Math.floor((up ? b : 1 - b) * 100))}% of its days`, odd: string[] = [];
    const add = (k: string, hi: string | null, lo: string) => { const x = u[k]; if (!x) return; if (hi && x.below >= 1 - TAIL) odd.push(`${hi} ${than(x.below, true)}`); else if (x.below <= TAIL) odd.push(`${lo} ${than(x.below, false)}`); };
    add('rsi', 'its RSI is higher', 'its RSI is lower');
    const m = u['ma200']?.v ?? 0;
    add('ma200', m >= 0 ? 'it is further above its 200-day average' : 'it is closer to its 200-day average from below', m < 0 ? 'it is further below its 200-day average' : 'it is closer to its 200-day average from above');
    // near the high is where a rising stock usually is: only the far side is unusual
    add('high', null, 'it is further below its 52-week high');
    const quiet = d.asOf.slice(5) >= '12-24' || d.asOf.slice(5) <= '01-02';
    const light = (u['volume']?.below ?? 1) <= TAIL && quiet;
    add('volume', 'its volume is heavier', 'its volume is lighter');
    const window = this.window();
    if (odd.length) return `Unusual for ${d.ticker} ${window}: ${and(odd)}${light ? ', around the turn of the year, when trading is usually thin' : ''}.`;
    const seen = [...(u['rsi'] ? ['its RSI'] : []), ...(u['volume'] ? ['its volume'] : []), ...(u['ma200'] ? ['its distance from the 200-day average'] : [])];
    return `Nothing is unusual for ${d.ticker}: ${and(seen)} ${seen.length > 1 ? 'are' : 'is'} within the range of 95 in 100 of its days ${window}.`;
  }

  /** The questions whose answer is this stock's: when it was last overbought and oversold, and what its two levels are made of. */
  protected readonly faq = computed((): { q: string; a: string }[] => {
    const d = this.data.value();
    if (!d) return [];
    const T = d.ticker, out: { q: string; a: string }[] = [], rsi = cardOf(d, 'rsi'), v = rsi?.now['rsi'];
    if (rsi && v != null) {
      const last = (key: string, words: string) => { const s = rsi.states.find((x) => x.key === key), e = s?.episodes.at(-1); return s && e ? `its last spell ${words} began on ${date(e.t)} (${s.total} ${s.total === 1 ? 'spell' : 'spells'} in all)` : `it had no spell ${words}`; };
      out.push({ q: `Is ${T} overbought or oversold?`, a: `${v > 70 ? 'Overbought, by the usual reading of an RSI over 70' : v < 30 ? 'Oversold, by the usual reading of an RSI under 30' : `Neither, with an RSI of ${num(v, 1)}`}: ` +
        `${this.window()} ${last('above70', 'over 70')} and ${last('below30', 'under 30')}.` });
    }
    const made = (['support', 'resistance'] as const).flatMap((k) => { const c = cardOf(d, k), n = c?.now; if (!c || n?.['level'] == null) return [];
      const up = n['up'], down = n['down'], turns = n['touches'] ?? 0;
      const how = up == null || down == null ? `turned ${times(turns)}` : !down ? `turned up ${times(up)}` : !up ? `turned down ${times(down)}` : `turned ${times(turns)} (${up} up, ${down} down)`;
      const was = n['flipped'] === 1 ? (k === 'support' ? '; it was a resistance until the price rose through it' : '; it was a support until the price fell through it') : '';
      return [`At ${money(n['level'])}, the ${k}, the price ${how} ${this.levelSpan()}${was}.`]; });
    if (made.length) {
      const held = (['support', 'resistance'] as const).flatMap((k) => { const s = cardOf(d, k)?.states.find((x) => x.key === 'near'), n = s?.stock[0].n ?? 0;
        return s?.held != null && n >= ENOUGH ? [`${k === 'support' ? 'a support' : 'a resistance'} held for a month ${s.held} of ${n} times (${Math.round((s.held / n) * 100)}%)`] : []; });
      const h = and(held);
      out.push({ q: `How strong are ${T}'s support and resistance?`, a: `${made.join(' ')} ${h ? `${h.charAt(0).toUpperCase()}${h.slice(1)} after ${T} came within 5% of it ${this.window()}, counting as broken a close more than 3% beyond it.`
        : `${T} has come near such levels fewer than ${ENOUGH} times ${this.window()}, too few to say how often they hold.`}` });
    }
    return out;
  });
}
