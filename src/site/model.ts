import { InjectionToken, makeStateKey } from '@angular/core';
import type { FaqPair } from './faq';

/** One component on a page: its tag and props; `off` = shown as "not available" without the component (a placement the build refused). */
/** `alert`: the badge its bell adds (JSON), set by renderPage on a page with alerts; none = no bell. */
export interface PagePlacement { c: string; props: Record<string, unknown>; off?: boolean; alert?: string | null }
/**
 * A section: its title (none on the company card's), the link to its full page, its placements; `strip`: side by side in one row
 * that scrolls sideways (the heat maps' sectors); `foot`: the link again under the placements, where a reader who has read the
 * preview arrives (the company hub; Romeo, 2026-11-15: «lascia il link in alto a destra accanto al titolo e aggiungi link anche sotto»);
 * `note`: a small line under the placements (what a company's ranks count; growth loop, 2026-12-30);
 * `more.short`: the link's text in the section head on a phone, where the head is one line that scrolls sideways (same day).
 */
export interface PageSection { id: string; title?: string; more?: { href: string; label: string; short?: string }; foot?: boolean; note?: string; strip?: boolean; items: PagePlacement[] }
/**
 * What the generator gives a page app: its sections, the build, the API origin ('' = same origin), on a company's pages that company,
 * and the address of the intraday file (none: no live prices).
 */
/**
 * `alerts`: the page draws a bell under each placement and answers it (the platform turns it on with the alerts' API); `turnstile`:
 * with them, the site key of the editor's human check (Cloudflare Turnstile). `follow` (FOLLOW_ENABLED): each company's bell with its recent
 * alerts, followed in this browser (spec 2026-11-14-follow-alerts-design.md); the bells under the placements go.
 */
export interface PageModel { buildId: string; api: string; subject?: string; live?: string; alerts?: true; turnstile?: string; follow?: true; sections: PageSection[] }

export interface RenderOptions {
  /** The page document with a `<pt-page></pt-page>` root (the generator's layout). */
  document: string;
  /** Answers one call (the database); a rejection or null means "not available". */
  resolve: (t: string, params: unknown) => Promise<unknown>;
  /** Answers shared between the renders of a build step (the seven pages of a company). */
  cache?: Map<string, Promise<unknown>>;
  timeoutMs?: number;
}
export interface RenderResult {
  html: string;
  /** Every call the page made, by need key (the browser replays them). */
  calls: Record<string, unknown>;
  /** Need keys answered null (data not available). */
  failed: string[];
  /** Per placement (`section/item`): markup the page must not ship (checkMarkup). */
  markup: Record<string, string[]>;
  /** Placements that rendered nothing. */
  empty: string[];
  /** Placements (`tag@version`) with a call that took longer than the timeout (answered null). */
  timeouts: string[];
  /** The questions the page answers, marked by its placements (`data-faq`, see faq.ts), in page order: its FAQPage JSON-LD. */
  faq: FaqPair[];
  /** Questions answered a second time further down the page (one answer per question: the first is kept). */
  faqRepeated: string[];
}

/** What `dist/site/server/main.server.mjs` gives the generator and the admin (after its polyfills are loaded). */
export interface ServerApi {
  renderPage(model: PageModel, o: RenderOptions): Promise<RenderResult>;
  warmUp(resolve: RenderOptions['resolve']): Promise<void>;
  checkComponent(tag: string, samples: Record<string, unknown>[]): Promise<string[]>;
}

export const PT_PAGE = new InjectionToken<PageModel>('PT_PAGE');
/** The page model and the build's recorded calls travel to the browser in the page state (TransferState). */
export const PAGE_KEY = makeStateKey<PageModel>('pt-page');
export const CALLS_KEY = makeStateKey<Record<string, unknown>>('pt-calls');
