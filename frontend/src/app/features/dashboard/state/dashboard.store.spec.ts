import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ACCOUNTS, ENTRIES, TRIAL_BALANCE } from '../../../../testing/ledger';
import { endOfDay, startOfDay } from '../../../shared/period/period';
import { DashboardApi } from '../data-access/dashboard.api';
import { DashboardStore } from './dashboard.store';

describe('DashboardStore', () => {
  const api = {
    trialBalance: vi.fn(),
    recentEntries: vi.fn(),
    accounts: vi.fn(),
    draftEntries: vi.fn(),
  };

  function create(): DashboardStore {
    TestBed.configureTestingModule({
      providers: [DashboardStore, { provide: DashboardApi, useValue: api }],
    });
    return TestBed.inject(DashboardStore);
  }

  beforeEach(() => {
    api.trialBalance.mockReset().mockReturnValue(of(TRIAL_BALANCE));
    api.recentEntries.mockReset().mockReturnValue(of(ENTRIES));
    api.accounts.mockReset().mockReturnValue(of(ACCOUNTS));
    api.draftEntries.mockReset().mockReturnValue(of(ENTRIES));
  });

  it('starts every section as loading', () => {
    const store = create();

    expect(store.trialBalance().status).toBe('loading');
    expect(store.entries().status).toBe('loading');
    expect(store.accounts().status).toBe('loading');
  });

  it('loads the three sections', () => {
    const store = create();
    store.load();

    expect(store.trialBalance()).toEqual({ status: 'loaded', data: TRIAL_BALANCE });
    expect(store.entries().data).toBe(ENTRIES);
    expect(api.recentEntries).toHaveBeenCalledWith(5);
    expect(api.accounts).toHaveBeenCalledWith(100);
  });

  it('loads the drafts and derives the headline figures', () => {
    const store = create();
    store.load();

    expect(api.draftEntries).toHaveBeenCalledWith(5);
    expect(store.drafts().data).toBe(ENTRIES);
    expect(store.figures()?.gap).toMatch(/^0(\.0+)?$/);
  });

  it('maps account ids to names, from the accounts and from the trial balance', () => {
    const store = create();
    api.accounts.mockReturnValue(throwError(() => new Error('down')));
    store.load();

    expect(store.accountNames().get(TRIAL_BALANCE.lines[0].accountId)).toBe('Cash');
  });

  it('keeps a failing section isolated and lets it be retried', () => {
    api.trialBalance.mockReturnValueOnce(throwError(() => new Error('403')));
    const store = create();
    store.load();

    expect(store.trialBalance()).toEqual({ status: 'error', data: null });
    expect(store.entries().status).toBe('loaded');
    expect(store.accounts().status).toBe('loaded');

    store.loadTrialBalance();
    expect(store.trialBalance().status).toBe('loaded');
  });

  it('goes back to loading while a retry is in flight', () => {
    const pending = new Subject<typeof TRIAL_BALANCE>();
    const store = create();
    store.load();
    api.trialBalance.mockReturnValueOnce(pending);

    store.loadTrialBalance();

    expect(store.trialBalance().status).toBe('loading');
    pending.next(TRIAL_BALANCE);
    expect(store.trialBalance().status).toBe('loaded');
  });

  it('loads the period, and the position at its end for the assets', () => {
    const store = create();
    store.load();
    const position = {
      ...TRIAL_BALANCE,
      lines: TRIAL_BALANCE.lines.map((l) =>
        l.accountType === 'ASSET' ? { ...l, balance: '9000000.00' } : l,
      ),
    };
    api.trialBalance.mockImplementation((period: { from?: string }) =>
      of(period.from ? TRIAL_BALANCE : position),
    );

    store.setPeriod({ from: '2026-09-01T00:00:00Z', to: '2026-09-30T23:59:59.999999Z' });

    expect(api.trialBalance).toHaveBeenCalledWith({
      from: '2026-09-01T00:00:00Z',
      to: '2026-09-30T23:59:59.999999Z',
    });
    expect(api.trialBalance).toHaveBeenCalledWith({ to: '2026-09-30T23:59:59.999999Z' });
    expect(store.figures()?.assets).toBe('9000000.00');
  });

  describe('when the period changes before the first one is answered', () => {
    const september = { from: startOfDay('2026-09-01'), to: endOfDay('2026-09-30') };
    const october = { from: startOfDay('2026-10-01'), to: endOfDay('2026-10-31') };
    const withAssets = (balance: string) => ({
      ...TRIAL_BALANCE,
      lines: TRIAL_BALANCE.lines.map((l) => (l.accountType === 'ASSET' ? { ...l, balance } : l)),
    });

    /** Each period asks for its postings, then for the position at its end. */
    function chooseBoth() {
      const requests = Array.from({ length: 4 }, () => new Subject<typeof TRIAL_BALANCE>());
      requests.forEach((request) => api.trialBalance.mockReturnValueOnce(request));
      const store = create();
      store.setPeriod(september);
      store.setPeriod(october);
      const [olderPostings, olderPosition, postings, position] = requests;
      return { store, olderPostings, olderPosition, postings, position };
    }

    it('keeps the figures of the last period when the older answers arrive after them', () => {
      const { store, olderPostings, olderPosition, postings, position } = chooseBoth();
      const current = withAssets('10.00');

      postings.next(current);
      position.next(withAssets('20.00'));
      olderPostings.next(withAssets('1.00'));
      olderPosition.next(withAssets('2.00'));

      expect(store.trialBalance()).toEqual({ status: 'loaded', data: current });
      expect(store.figures()?.assets).toBe('20.00');
    });

    it('is not put in error by an older request that fails late', () => {
      const { store, olderPostings, olderPosition, postings, position } = chooseBoth();
      const current = withAssets('10.00');

      postings.next(current);
      position.next(withAssets('20.00'));
      olderPostings.error(new Error('timeout'));
      olderPosition.error(new Error('timeout'));

      expect(store.trialBalance()).toEqual({ status: 'loaded', data: current });
      expect(store.figures()?.assets).toBe('20.00');
    });
  });

  it('does not reload when the period has not changed', () => {
    const store = create();
    store.load();
    api.trialBalance.mockClear();

    store.setPeriod({});

    expect(api.trialBalance).not.toHaveBeenCalled();
  });
});
