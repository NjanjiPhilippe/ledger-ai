import { computed, inject, Injectable, signal, WritableSignal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import {
  AccountType,
  PagedAccounts,
  PagedJournalEntries,
  TrialBalance,
} from '../../../core/api/api-types';
import {
  abs,
  parseDecimal,
  subtract,
  sum,
  toDecimalString,
  ZERO,
} from '../../../shared/money/decimal';
import { DashboardApi } from '../data-access/dashboard.api';
import { Period } from '../../../shared/period/period';

export type LoadStatus = 'loading' | 'loaded' | 'error';

export interface Loadable<T> {
  readonly status: LoadStatus;
  readonly data: T | null;
}

const LOADING = { status: 'loading', data: null } as const;
const RECENT_ENTRIES = 5;
const ACCOUNTS_SHOWN = 100;

/**
 * The sections of the dashboard load independently: one that fails (an unavailable report, a role that
 * cannot see it) shows its own retry and does not take the others down. Errors are already toasted by the interceptor.
 */
@Injectable()
export class DashboardStore {
  private readonly api = inject(DashboardApi);
  /** The last request of each section. */
  private readonly requests = new Map<unknown, Subscription>();

  /** The period the figures cover; empty means the whole ledger. */
  readonly period = signal<Period>({});
  /** The postings within the period. */
  readonly trialBalance = signal<Loadable<TrialBalance>>(LOADING);
  /** The position at the end of the period: assets are a stock, not a flow. Only loaded when a period starts. */
  private readonly position = signal<Loadable<TrialBalance>>(LOADING);
  private readonly positionReport = computed(() =>
    this.period().from ? this.position() : this.trialBalance(),
  );
  readonly entries = signal<Loadable<PagedJournalEntries>>(LOADING);
  readonly accounts = signal<Loadable<PagedAccounts>>(LOADING);

  /** Id to name: the dashboard shows people's words, never identifiers. */
  readonly accountNames = computed(() => {
    const names = new Map<string, string>();
    this.accounts().data?.content.forEach((a) => names.set(a.id, a.name));
    this.trialBalance().data?.lines.forEach((l) => names.set(l.accountId, l.accountName));
    return names;
  });

  readonly drafts = signal<Loadable<PagedJournalEntries>>(LOADING);

  /** The headline figures, computed exactly from the trial balance (balances are on each type's normal side). */
  readonly figures = computed(() => {
    const report = this.trialBalance().data;
    if (!report) {
      return null;
    }
    const dec = (value: string) => parseDecimal(value) ?? ZERO;
    const of = (r: TrialBalance, type: AccountType) =>
      sum(r.lines.filter((l) => l.accountType === type).map((l) => dec(l.balance)));
    const position = this.positionReport().data;
    return {
      assets: position ? toDecimalString(of(position, 'ASSET')) : null,
      netResult: toDecimalString(subtract(of(report, 'REVENUE'), of(report, 'EXPENSE'))),
      gap: toDecimalString(abs(subtract(dec(report.totalDebits), dec(report.totalCredits)))),
    };
  });

  loadDrafts(): void {
    this.fetch(this.api.draftEntries(RECENT_ENTRIES), this.drafts);
  }

  load(): void {
    this.loadDrafts();
    this.loadTrialBalance();
    this.loadEntries();
    this.loadAccounts();
  }

  /** Both reports follow the period. */
  loadTrialBalance(): void {
    const period = this.period();
    this.fetch(this.api.trialBalance(period), this.trialBalance);
    if (period.from) {
      this.fetch(this.api.trialBalance(period.to ? { to: period.to } : {}), this.position);
    }
  }

  setPeriod(period: Period): void {
    if (period.from === this.period().from && period.to === this.period().to) {
      return;
    }
    this.period.set(period);
    this.loadTrialBalance();
  }

  loadEntries(): void {
    this.fetch(this.api.recentEntries(RECENT_ENTRIES), this.entries);
  }

  loadAccounts(): void {
    this.fetch(this.api.accounts(ACCOUNTS_SHOWN), this.accounts);
  }

  private fetch<T>(source: Observable<T>, target: WritableSignal<Loadable<T>>): void {
    // Only the last request counts: a slower, older answer or failure must not replace it.
    this.requests.get(target)?.unsubscribe();
    target.set(LOADING);
    this.requests.set(
      target,
      source.subscribe({
        next: (data) => target.set({ status: 'loaded', data }),
        error: () => target.set({ status: 'error', data: null }),
      }),
    );
  }
}
