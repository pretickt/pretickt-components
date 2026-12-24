import { PtFinancials } from './pt-financials';
import { basics, render, withData } from './_spec';

describe('pt-financials', () => {
  basics(PtFinancials, { ticker: 'NVDA', periods: 8 });
  // the statements' EPS beside the one an earnings report is judged on (often adjusted) read as two figures for one quarter on a company's
  // page — AbbVie: $2.71 in «Next earnings», 1.02 in the table (455 companies on www, 2026-11-15): the column says which it is
  it('the EPS column says it is the statements\' (GAAP)', async () => {
    const { el } = await render(PtFinancials, { ticker: 'NVDA', periods: 8 });
    const heads = [...el.querySelectorAll('th')].map((th) => th.textContent!.replace(/[↕▲▼\s]+$/, '').trim());
    expect(heads).toContain('GAAP EPS');
    expect(heads).not.toContain('EPS');
  });
  // Cameco: «EPS of $0.00 … revenue of $435M» in the earnings sentence, CA$603M in this table (www, 2026-11-15): the note says which is in what
  it('statements in another currency say so, and that an earnings report beside its estimates is in US dollars', async () => {
    const fin = { asOf: '2026-10-02', currency: 'CAD', periodsPerYear: 4, periods: [{ period: '2026-09-30', fiscal: 'Q3 FY2026', revenue: 603e6, eps: 0.1, fcf: -134e6,
      grossMargin: 0.16, operatingMargin: 0.04, netMargin: 0.07, pe: null, shares: 435e6 }] };
    const { el } = await render(PtFinancials, { ticker: 'CCJ', periods: 8 }, withData({ 'fundamentals@1': fin }));
    expect(el.textContent).toContain('Figures in Canadian Dollar (CAD), as reported; an earnings report beside analysts’ estimates is in US dollars.');
    expect((await render(PtFinancials, { ticker: 'NVDA', periods: 8 })).el.textContent).not.toContain('as reported');
  });
  it('a business sold between the last quarter and the one a year before (`seam`): no change told, the rest of the sentence as it was', async () => {
    const q = (period: string, fiscal: string, revenue: number) => ({ period, fiscal, revenue, eps: 1, fcf: 1e9, grossMargin: 0.5, operatingMargin: 0.2, netMargin: 0.1, pe: null, shares: 3e8 });
    const fin = { asOf: '2026-12-23', periods: [q('2025-09-30', 'Q4 FY2025', 5.89e9), q('2025-12-31', 'Q1 FY2026', 5.25e9), q('2026-03-31', 'Q2 FY2026', 4.71e9), q('2026-06-30', 'Q3 FY2026', 4.98e9), q('2026-09-30', 'Q4 FY2026', 5.27e9)] };
    const lede = async (seam: string | null) => (await render(PtFinancials, { ticker: 'BDX', periods: 8, seam }, withData({ 'fundamentals@1': fin }))).el.querySelector('.pt-lede')!.textContent;
    expect(await lede(null)).toBe('Q4 FY2026: Revenue -10.5% year over year, free cash flow 19.0% of revenue, operating margin 20.0%.');
    expect(await lede('2026-03-31')).toBe('Q4 FY2026: free cash flow 19.0% of revenue, operating margin 20.0%.');
    expect(await lede('2025-09-30')).toContain('Revenue -10.5% year over year');
  });
});
