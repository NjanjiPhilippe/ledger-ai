import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { translocoTesting } from '../../../../testing/transloco';
import { ACCOUNTS, DRAFT_ENTRY, ENTRIES, TRIAL_BALANCE } from '../../../../testing/ledger';
import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { DashboardApi } from '../data-access/dashboard.api';
import { DashboardPage } from './dashboard-page';

describe('DashboardPage', () => {
  const api = {
    trialBalance: vi.fn(),
    recentEntries: vi.fn(),
    accounts: vi.fn(),
    draftEntries: vi.fn(),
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
    api.draftEntries
      .mockReset()
      .mockReturnValue(of({ ...ENTRIES, content: [DRAFT_ENTRY], totalElements: 2 }));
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
    expect(values[3]).toBe('2');
    expect(all(element, '[data-testid="kpi-hint"]')[2]).toBe('Balanced');
  });

  it('lists the drafts and the sources of each side by account name', async () => {
    const { element } = await open();

    expect(element.querySelectorAll('[data-testid="draft"]')).toHaveLength(1);
    expect(element.querySelectorAll('[data-testid="source"]')).toHaveLength(2);
    expect(text(element, '[data-testid="entry-debited"]')).toBe('Cash');
    expect(element.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  });

  it('offers a new entry to accountants only', async () => {
    const { element } = await open(['viewer']);

    expect(element.querySelector('[data-testid="new-entry"]')).toBeNull();
  });

  it('flags a ledger that is out of balance', async () => {
    api.trialBalance.mockReturnValue(of({ ...TRIAL_BALANCE, balanced: false }));

    const { element } = await open();

    expect(all(element, '[data-testid="kpi-hint"]')[2]).toMatch(/^Out of balance/);
  });

  it('shows a retry in the section that failed, and only there', async () => {
    api.trialBalance.mockReturnValueOnce(throwError(() => new Error('down')));

    const { fixture, element } = await open();

    // Both source panels are drawn from the report.
    expect(element.querySelectorAll('[data-testid="panel-error"]')).toHaveLength(2);
    expect(element.querySelector('[data-testid="entry-row"]')).not.toBeNull();

    (element.querySelector('[data-testid="panel-error"] button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(element.querySelector('[data-testid="panel-error"]')).toBeNull();
    expect(element.querySelectorAll('[data-testid="source"]')).toHaveLength(2);
  });

  it('is entirely in French when the language is French', async () => {
    const { fixture, element } = await open();

    TestBed.inject(LanguageService).set('fr');
    await fixture.whenStable();

    expect(text(element, 'h1')).toBe('Tableau de bord');
    expect(text(element, '[data-testid="entry-row"] [data-testid="entry-status"]')).toBe(
      'Comptabilisée',
    );
  });

  it('links each source to its entries, over the chosen period', async () => {
    const { fixture, element } = await open();
    const link = () =>
      element.querySelector('[data-testid="source-link"]')?.getAttribute('href') ?? '';

    expect(link()).toContain('/entries?accountId=');
    expect(link()).not.toContain('createdFrom');

    (element.querySelector('[data-testid="period-thisYear"]') as HTMLElement).click();
    await fixture.whenStable();

    expect(api.trialBalance).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.stringMatching(/-01-01T00:00:00Z$/) }),
    );
    expect(link()).toMatch(/createdFrom=\d{4}-01-01T00:00:00Z/);
  });
});
