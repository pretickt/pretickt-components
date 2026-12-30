import { afterNextRender, ApplicationRef, Component, EnvironmentInjector, inject, PLATFORM_ID, TransferState } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { sendBeacon, startBeacon } from './beacon';
import { attachCards, CARD_TARGET, companyOf } from './cards';
import { attachCompanyBar } from './cobar';
import { attachHeader } from './header';
import { PAGE_KEY, PT_PAGE, type PageSection } from './model';
import { PtSlot, REGISTRY } from './registry.generated';
import { attachShare } from './share';
import { attachTips } from './tips';

const CARD = 'pt-company-card';

/**
 * The page app (one per page): the generator's sections — heading, "see all" link, placements. In the browser, once rendered:
 * the beacon, the tooltips, the company card on hover over company links, and the click's context (what a company link showed).
 */
@Component({
  selector: 'pt-page',
  imports: [PtSlot],
  template: `
    @for (s of model.sections; track s.id) {
      <section class="pt-section" [class.pt-strip]="s.strip" [id]="s.id">
        @if (s.more; as more) {
          <div class="pt-section-head">
            @if (s.title) {<h2 class="pt-section-title">{{ s.title }}</h2>}
            <a class="pt-section-more" [href]="more.href" [attr.aria-label]="s.title ? head(s) + ': ' + s.title : null" [attr.data-short]="s.foot ? null : more.short ?? null">{{ head(s) }} →</a>
          </div>
        } @else if (s.title) {<h2 class="pt-section-title">{{ s.title }}</h2>}
        @if (s.strip) {
          <div class="pt-strip-row" tabindex="0" role="group" [attr.aria-label]="s.title ?? null">
            @for (it of s.items; track $index) {
              @if (it.off || !known(it.c)) {<div class="pt-island"><p class="pt-na">Data not available</p></div>}
              @else {<div ptSlot [c]="it.c" [p]="it.props" [a]="it.alert ?? null"></div>}
            }
          </div>
        } @else {
          @for (it of s.items; track $index) {
            @if (it.off || !known(it.c)) {<div class="pt-island"><p class="pt-na">Data not available</p></div>}
            @else {<div ptSlot [c]="it.c" [p]="it.props" [a]="it.alert ?? null"></div>}
          }
        }
        @if (s.foot && s.more) {<p class="pt-section-foot"><a [href]="s.more.href">{{ s.more.label }} →</a></p>}
      </section>
    }`,
})
export class PtPage {
  protected readonly model = inject(PT_PAGE);
  /** The link beside a title: in a few words when the same link is under the preview in full, so the page does not say it twice. */
  protected readonly head = (s: PageSection) => (s.foot && s.more!.short) || s.more!.label;
  protected readonly known = (c: string) => Object.hasOwn(REGISTRY, c);

  constructor() {
    if (isPlatformServer(inject(PLATFORM_ID))) inject(TransferState).set(PAGE_KEY, this.model);
    const appRef = inject(ApplicationRef);
    const env = inject(EnvironmentInjector);
    afterNextRender(() => {
      const doc = document;
      startBeacon(doc, this.model.api, sendBeacon);
      attachHeader(doc, { buildId: this.model.buildId });
      attachCompanyBar(doc); // company pages: the company in the header once its card has scrolled away
      attachShare(doc); // each placement's "Share": the placement as an image, and the link back
      // a company link leaves what its origin showed; a company page shows the box of the link that led here (a small chunk right away: main is at its budget)
      void import('./context/start').then((m) => m.startContext(doc, appRef, env, this.model.subject, () => import('./context/box')));
      // on a phone, the rows that scroll sideways (the company tabs, the section heads) show it once, slowly (a chunk of its own)
      if (doc.querySelector('.pt-subnav, .pt-section-head')) void import('./glide').then((m) => m.attachGlide(doc));
      // a page with alerts: its bells, and an email link's landing (one small chunk; the editor and the rest load when needed)
      if (this.model.alerts) void import('./alerts/start').then((m) => m.startAlerts(doc, appRef, env, this.model));
      // the bells (FOLLOW_ENABLED): a press opens its company's panel (a chunk of its own)
      if (this.model.follow) void import('./alerts/follow-start').then((m) => m.startFollow(doc, appRef, env, this.model));
      // the portfolio page (/portfolio/): the page in its placeholder, from a chunk of its own
      const pf = doc.querySelector('[data-pt-pf]');
      if (pf) void import('./portfolio/start').then((m) => m.mount(pf, appRef, env, this.model));
      const card = REGISTRY[CARD];
      const load = () => import('../../components/pt-company-card').then((m) => m.PtCompanyCard);
      const cards = card ? attachCards(doc, appRef, {
        id: `${CARD}@${card.version}`,
        hover: !!doc.defaultView?.matchMedia?.('(hover: hover) and (pointer: fine)').matches,
        load,
        loadBox: () => import('./context/box'), // a calendar chip's earnings block under its card
      }) : { active: () => false };
      // where a card opens on hover, a company link shows it instead of its text tooltip (the keyboard still gets the tooltip)
      const root = doc.querySelector<HTMLElement>('pt-page');
      if (root) attachTips(root, (t) => cards.active() && companyOf(t.closest(CARD_TARGET)) !== null);
    });
  }
}
