import { TestBed } from '@angular/core/testing';
import { PT_STORE, PtStore } from '@pretickt/components/context';
import { demoFor } from '../typologies';
import { PT_PAGE, type PageModel } from './model';
import { PtPage } from './page';
import { REGISTRY } from './registry.generated';

async function page(model: PageModel) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: PT_PAGE, useValue: model },
    { provide: PT_STORE, useValue: new PtStore({ server: true, resolve: async (t, params) => demoFor({ t, params } as never) }) }] });
  const f = TestBed.createComponent(PtPage);
  f.detectChanges();
  for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 10)); await f.whenStable(); f.detectChanges(); }
  return f.nativeElement as HTMLElement;
}

describe('PtPage', () => {
  it('a browser request that fails flags its placement with the error notice; the last values stay', async () => {
    const replay = { [`move-breakdown@1|{"ticker":"NVDA","window":"1d"}`]: demoFor({ t: 'move-breakdown@1', params: { ticker: 'NVDA', window: '1d' } } as never) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PT_PAGE, useValue: { buildId: 'b', api: '', sections: [{ id: 's', items: [{ c: 'pt-why-today', props: { ticker: 'NVDA' } }] }] } },
      { provide: PT_STORE, useValue: new PtStore({ server: false, replay, resolve: async () => { throw new Error('429'); } }) }] });
    const f = TestBed.createComponent(PtPage);
    f.detectChanges();
    for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 10)); await f.whenStable(); f.detectChanges(); }
    const el = f.nativeElement as HTMLElement;
    const lead = el.querySelector('.pt-why-lead')!.textContent;
    [...el.querySelectorAll('.pt-toggles button')].find((b) => b.textContent === '5D')!.dispatchEvent(new Event('click'));
    for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 10)); f.detectChanges(); }
    expect(el.querySelector('[data-island]')!.classList).toContain('pt-island-error');
    expect(el.querySelector('.pt-why-lead')!.textContent).toBe(lead);
  });

  it('renders the sections: heading, the "see all" link named for screen readers, one island per placement', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [
      { id: 'card', items: [{ c: 'pt-company-card', props: { ticker: 'NVDA' } }] },
      { id: 'fin', title: 'Financials', more: { href: '/x/', label: 'See all' }, items: [{ c: 'pt-financials', props: { ticker: 'NVDA' } }] },
    ] });
    expect([...el.querySelectorAll('section.pt-section')].map((s) => s.id)).toEqual(['card', 'fin']);
    expect(el.querySelector('#card h2')).toBeNull();
    expect(el.querySelector('#fin .pt-section-head h2.pt-section-title')!.textContent).toBe('Financials');
    const more = el.querySelector('#fin a.pt-section-more')!;
    expect([more.getAttribute('href'), more.getAttribute('aria-label'), more.textContent]).toEqual(['/x/', 'See all: Financials', 'See all →']);
    expect([...el.querySelectorAll('[data-island]')].map((d) => `${d.className}|${d.getAttribute('data-island')}`))
      .toEqual([`pt-island|pt-company-card@${REGISTRY['pt-company-card']!.version}`, `pt-island|pt-financials@${REGISTRY['pt-financials']!.version}`]);
  });
  it('a section with `note` says it small under its placements (growth loop, 2026-12-30)', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [{ id: 'apart', title: 'Apart', note: 'Each rank counts them.', items: [{ c: 'pt-answer', props: { text: 'One.' } }] }] } as PageModel);
    const last = el.querySelector('#apart')!.lastElementChild!;
    expect([last.className, last.textContent]).toEqual(['pt-note', 'Each rank counts them.']);
  });
  it('a section with `foot` links its full page under the preview too; without it, only at the top (Romeo, 2026-11-15: «aggiungi link anche sotto»)', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [
      { id: 'fin', title: 'Financials', more: { href: '/x/', label: 'Revenue, quarter by quarter', short: 'By quarter' }, foot: true, items: [{ c: 'pt-financials', props: { ticker: 'NVDA' } }] },
      { id: 'top', title: 'Lists', more: { href: '/y/', label: 'See all' }, items: [] },
    ] });
    const foot = el.querySelector('#fin > p.pt-section-foot > a')!;
    expect([foot.getAttribute('href'), foot.textContent]).toEqual(['/x/', 'Revenue, quarter by quarter →']);
    // after the placement, the last thing in the section
    expect(el.querySelector('#fin')!.lastElementChild!.classList).toContain('pt-section-foot');
    // the top one carries its short text for a phone (styles: shown in place of the label below 40rem); the one under, the label alone
    const top = el.querySelector('#fin a.pt-section-more')!;
    expect([top.getAttribute('data-short'), top.textContent, foot.getAttribute('data-short')]).toEqual(['By quarter', 'Revenue, quarter by quarter →', null]);
    expect(el.querySelector('#top a.pt-section-more')!.hasAttribute('data-short')).toBe(false);
    expect(el.querySelector('#top .pt-section-foot')).toBeNull();
  });
  it('a strip section lays its placements side by side, to scroll sideways, the row named for the keyboard (Romeo, 2026-11-01)', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [
      { id: 'sectors', title: 'Sector heat maps', strip: true, items: [{ c: 'pt-logo-map', props: { sector: 'Technology', form: 'card' } },
        { c: 'pt-logo-map', props: { sector: 'Energy', form: 'card' } }] },
      { id: 'one', items: [{ c: 'pt-logo-map', props: {} }] },
    ] });
    const [strip, one] = [...el.querySelectorAll('section.pt-section')];
    expect(strip!.classList).toContain('pt-strip');
    const row = strip!.querySelector('.pt-strip-row')!;
    expect(row.querySelectorAll(':scope > [data-island]')).toHaveLength(2);
    expect([row.getAttribute('tabindex'), row.getAttribute('role'), row.getAttribute('aria-label')]).toEqual(['0', 'group', 'Sector heat maps']);
    expect(one!.classList).not.toContain('pt-strip');
    expect(one!.querySelector('.pt-strip-row')).toBeNull();
  });
  it('a placement with a bell shows it beside Share, its badge as data; without one only Share (2026-11-01, alerts)', async () => {
    const el = await page({ buildId: 'b', api: '', alerts: true, sections: [{ id: 'why', items: [
      { c: 'pt-why-today', props: { ticker: 'NVDA' }, alert: '{"c":"session-move","ticker":"NVDA"}' }, { c: 'pt-news', props: { ticker: 'NVDA' } }] }] });
    const feet = [...el.querySelectorAll('.pt-island-foot')];
    expect(feet[0]!.querySelector('.pt-alert-bell')!.getAttribute('data-alert')).toBe('{"c":"session-move","ticker":"NVDA"}');
    expect(feet[0]!.querySelector('.pt-alert-bell')!.textContent).toContain('Alert');
    expect(feet[1]!.querySelector('.pt-alert-bell')).toBeNull();
    expect(feet[1]!.querySelector('.pt-share')).not.toBeNull();
  });

  it('a placement switched off by the build, or a tag it does not know, is a static "not available"', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [{ id: 's', items: [{ c: 'pt-news', props: { ticker: 'NVDA' }, off: true }, { c: 'pt-unknown', props: {} }] }] });
    expect(el.querySelectorAll('[data-island]')).toHaveLength(0);
    expect(el.querySelectorAll('.pt-island > p.pt-na')).toHaveLength(2);
  });
  it('a prop the page does not give keeps the component\'s default (why-today: the day; financials: eight quarters)', async () => {
    const el = await page({ buildId: 'b', api: '', sections: [{ id: 's', items: [{ c: 'pt-why-today', props: { ticker: 'NVDA' } }, { c: 'pt-financials', props: { ticker: 'NVDA' } }] }] });
    expect(el.querySelector('pt-why-today [aria-pressed="true"]')!.textContent).toBe('1D');
    expect(el.querySelectorAll('pt-financials tr.pt-fin-q')).toHaveLength(8);
  });
});
