import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../../../core/auth/auth.service';
import { hasRole } from '../../../core/auth/roles';
import { MoneyPipe } from '../../../shared/money/money.pipe';
import { AppIcon } from '../../../shared/ui/icon';
import { Panel } from '../../../shared/ui/panel';
import { DashboardStore } from '../state/dashboard.store';
import { AccountSources } from '../../../shared/ui/account-sources';
import { DraftsList } from '../ui/drafts-list';
import { KpiCard } from '../ui/kpi-card';
import { PeriodPicker } from '../ui/period-picker';
import { RecentEntriesList } from '../ui/recent-entries-list';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    MoneyPipe,
    AppIcon,
    Panel,
    KpiCard,
    PeriodPicker,
    AccountSources,
    DraftsList,
    RecentEntriesList,
  ],
  providers: [DashboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-3xl font-bold tracking-tight">{{ 'dashboard.title' | transloco }}</h1>
        @if (canRecord()) {
          <a routerLink="/entries/new" class="btn btn-primary" data-testid="new-entry">
            <app-icon name="plus" class="size-4" />
            {{ 'nav.newEntry' | transloco }}
          </a>
        }
      </div>

      <app-period-picker (periodChange)="store.setPeriod($event)" />

      @let report = store.trialBalance().data;
      @let figures = store.figures();
      <section
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        [attr.aria-label]="'dashboard.kpi.label' | transloco"
      >
        <app-kpi-card
          [label]="'dashboard.kpi.assets' | transloco"
          [value]="
            report && figures?.assets ? (figures!.assets! | money: report.currencyCode) : '–'
          "
          [hint]="store.period().to ? ('dashboard.kpi.assetsHint' | transloco) : ''"
        />
        <app-kpi-card
          [label]="'dashboard.kpi.net' | transloco"
          [value]="report && figures ? (figures.netResult | money: report.currencyCode) : '–'"
          [hint]="'dashboard.kpi.netHint' | transloco"
        />
        <app-kpi-card
          [label]="'dashboard.kpi.debits' | transloco"
          [value]="report ? (report.totalDebits | money: report.currencyCode) : '–'"
          [hint]="
            !report
              ? ''
              : report.balanced
                ? ('dashboard.kpi.balanced' | transloco)
                : ('dashboard.kpi.unbalanced' | transloco) +
                  ' · ' +
                  ('dashboard.kpi.gapHint'
                    | transloco: { gap: (figures?.gap ?? '0' | money: report.currencyCode) })
          "
        />
        <app-kpi-card
          [label]="'dashboard.kpi.drafts' | transloco"
          [value]="'' + (store.drafts().data?.totalElements ?? '–')"
          [hint]="'dashboard.kpi.draftsHint' | transloco"
        />
      </section>

      <app-panel
        icon="inbox"
        [title]="'dashboard.drafts.title' | transloco"
        [status]="store.drafts().status"
        (retry)="store.loadDrafts()"
      >
        @if (store.drafts().data; as drafts) {
          <app-drafts-list [entries]="drafts.content" />
        }
      </app-panel>

      <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
        @for (side of sides; track side) {
          <app-panel
            icon="barChart"
            [title]="'dashboard.sources.' + side | transloco"
            [status]="store.trialBalance().status"
            (retry)="store.loadTrialBalance()"
          >
            @if (report) {
              <app-account-sources [report]="report" [side]="side" [entriesLink]="entriesLink()" />
            }
          </app-panel>
        }
      </div>

      <app-panel
        icon="clock"
        [title]="'dashboard.entries.title' | transloco"
        [status]="entriesStatus()"
        (retry)="retryEntries()"
      >
        <a panel-actions routerLink="/entries" class="btn btn-soft" data-testid="view-all">
          {{ 'dashboard.entries.viewAll' | transloco }}
        </a>
        @if (store.entries().data; as page) {
          <app-recent-entries-list
            [entries]="page.content"
            [accountNames]="store.accountNames()"
            [unknownAccount]="'common.unknownAccount' | transloco"
          />
        }
      </app-panel>
    </div>
  `,
})
export class DashboardPage implements OnInit {
  protected readonly store = inject(DashboardStore);
  private readonly auth = inject(AuthService);
  protected readonly canRecord = computed(() => hasRole(this.auth.appRoles(), 'accountant'));
  protected readonly sides = ['debit', 'credit'] as const;

  /**
   * An account's entries over the same days. The journal filters on the day an entry was created,
   * the figures on the day it was posted: the two are usually the same day.
   */
  protected readonly entriesLink = computed(() => {
    const { from, to } = this.store.period();
    return {
      ...(from ? { createdFrom: from } : {}),
      ...(to ? { createdTo: to } : {}),
    };
  });

  ngOnInit(): void {
    this.store.load();
  }

  /** Entries are worded with account names: the page waits for the accounts too before showing them. */
  protected entriesStatus() {
    const entries = this.store.entries().status;
    const accounts = this.store.accounts().status;
    if (entries === 'error') {
      return 'error';
    }
    return entries === 'loaded' && accounts !== 'loading' ? 'loaded' : 'loading';
  }

  protected retryEntries(): void {
    this.store.loadEntries();
    if (this.store.accounts().status === 'error') {
      this.store.loadAccounts();
    }
  }
}
