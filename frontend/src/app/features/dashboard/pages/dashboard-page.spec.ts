import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { translocoTesting } from '../../../../testing/transloco';
import { ACCOUNTS, ENTRIES, TRIAL_BALANCE } from '../../../../testing/ledger';
import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { DashboardApi } from '../data-access/dashboard.api';
import { DashboardPage } from './dashboard-page';

describe('DashboardPage', () => {
  const api = {
    trialBalance: vi.fn(),
    recentEntries: vi.fn(),
    accounts: vi.fn(),
    countEntries: vi.fn(),
  };

  async function open(roles: string[] = ['admin']) {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [DashboardPage, translocoTesting()],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: api },
        {
          provide: AuthService,
          useValue: { displayName: signal('Ada Admin'), appRoles: signal(roles) },
        },
      ],
    });
    TestBed.inject(LanguageService).initialize();
    const fixture = TestBed.createComponent(DashboardPage);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  const text = (element: HTMLElement, selector: string) =>
    element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    api.trialBalance.mockReset().mockReturnValue(of(TRIAL_BALANCE));
    api.recentEntries.mockReset().mockReturnValue(of(ENTRIES));
    api.accounts.mockReset().mockReturnValue(of(ACCOUNTS));
    api.countEntries.mockReset().mockReturnValue(of(2));
  });

  const all = (element: HTMLElement, selector: string) =>
    Array.from(element.querySelectorAll(selector)).map((e) =>
      e.textContent?.replace(/\s+/g, ' ').trim(),
    );

  it('shows the key figures', async () => {
    const { element } = await open();

    const values = all(element, '[data-testid="kpi-value"]');
    // The currency symbol and decimals come from the browser's ICU data: only check the figure.
    expect(values[0]).toMatch(/2,450,000/);
    expect(values[1]).toMatch(/2,450,000/);
    expect(values[2]).toMatch(/2,450,000/);
    expect(values[3]).toMatch(/2,450,000/);
    expect(all(element, '[data-testid="kpi-hint"]')[1]).toBe('Balanced');
  });

  it('counts the entries of each status and shows the movements by account name', async () => {
    const { element } = await open();

    expect(api.countEntries).toHaveBeenCalledTimes(3);
    expect(all(element, '[data-testid="status-chart"] [data-testid="slice"]')[0]).toMatch(
      /^Posted\s*2\s*33%$/,
    );
    expect(element.querySelectorAll('[data-testid="movement"]')).toHaveLength(2);
    expect(text(element, '[data-testid="entry-debited"]')).toBe('Cash');
    expect(text(element, '[data-testid="entry-status"]')).toBe('Posted');
    expect(element.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  });

  it('flags a ledger that is out of balance', async () => {
    api.trialBalance.mockReturnValue(of({ ...TRIAL_BALANCE, balanced: false }));

    const { element } = await open();

    expect(all(element, '[data-testid="kpi-hint"]')[1]).toBe('Out of balance');
  });

  it('shows a retry in the section that failed, and only there', async () => {
    api.trialBalance.mockReturnValueOnce(throwError(() => new Error('down')));

    const { fixture, element } = await open();

    // The movements and the asset breakdown are both drawn from the report.
    expect(element.querySelectorAll('[data-testid="panel-error"]')).toHaveLength(2);
    expect(element.querySelector('[data-testid="entry-row"]')).not.toBeNull();

    (element.querySelector('[data-testid="panel-error"] button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(element.querySelector('[data-testid="panel-error"]')).toBeNull();
    expect(element.querySelectorAll('[data-testid="movement"]')).toHaveLength(2);
  });

  it('is entirely in French when the language is French', async () => {
    const { fixture, element } = await open();

    TestBed.inject(LanguageService).set('fr');
    await fixture.whenStable();

    expect(text(element, 'h1')).toBe('Tableau de bord');
    expect(text(element, '[data-testid="entry-status"]')).toBe('Comptabilisée');
  });
});
