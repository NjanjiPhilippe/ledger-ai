import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountType, JournalEntryStatus } from '../../../core/api/api-types';
import { formatMoney } from '../../../shared/money/money';
import { MoneyPipe } from '../../../shared/money/money.pipe';
import { Donut, Slice } from '../../../shared/ui/donut';
import { Panel } from '../../../shared/ui/panel';
import { DashboardStore } from '../state/dashboard.store';
import { KpiCard } from '../ui/kpi-card';
import { MovementsChart } from '../ui/movements-chart';
import { RecentEntriesList } from '../ui/recent-entries-list';

const STATUS_COLORS: readonly [JournalEntryStatus, string][] = [
  ['POSTED', '#0e8f7e'],
  ['DRAFT', '#e8710a'],
  ['REVERSED', '#7c4dcc'],
];
const TYPE_COLORS: readonly [AccountType, string][] = [
  ['ASSET', '#d98e04'],
  ['EQUITY', '#0e8f7e'],
  ['REVENUE', '#7c4dcc'],
  ['EXPENSE', '#e8710a'],
  ['LIABILITY', '#0a58ca'],
];
const ASSET_COLORS = ['#0a58ca', '#e8710a', '#0e8f7e', '#7c4dcc'];

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    MoneyPipe,
    Donut,
    Panel,
    KpiCard,
    MovementsChart,
    RecentEntriesList,
  ],
  providers: [DashboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <h1 class="text-3xl font-bold tracking-tight">{{ 'dashboard.title' | transloco }}</h1>

      @let report = store.trialBalance().data;
      @let figures = store.figures();
      <section
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        [attr.aria-label]="'dashboard.kpi.label' | transloco"
      >
        <app-kpi-card
          icon="landmark"
          tone="azure"
          [label]="'dashboard.kpi.assets' | transloco"
          [value]="report && figures ? (figures.assets | money: report.currencyCode) : '–'"
        />
        <app-kpi-card
          [icon]="report && !report.balanced ? 'alertTriangle' : 'checkCircle'"
          tone="teal"
          [label]="'dashboard.kpi.debits' | transloco"
          [value]="report ? (report.totalDebits | money: report.currencyCode) : '–'"
          [hint]="
            !report
              ? ''
              : ((report.balanced ? 'dashboard.kpi.balanced' : 'dashboard.kpi.unbalanced')
                | transloco)
          "
        />
        <app-kpi-card
          icon="arrowDownLeft"
          tone="violet"
          [label]="'dashboard.kpi.credits' | transloco"
          [value]="report ? (report.totalCredits | money: report.currencyCode) : '–'"
          [hint]="
            report && figures
              ? ('dashboard.kpi.gapHint'
                | transloco: { gap: (figures.gap | money: report.currencyCode) })
              : ''
          "
        />
        <app-kpi-card
          icon="trendingUp"
          tone="amber"
          [label]="'dashboard.kpi.net' | transloco"
          [value]="report && figures ? (figures.netResult | money: report.currencyCode) : '–'"
          [hint]="'dashboard.kpi.netHint' | transloco"
        />
      </section>

      <div class="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div class="xl:col-span-7">
          <app-panel
            icon="barChart"
            [title]="'dashboard.charts.movements' | transloco"
            [status]="store.trialBalance().status"
            (retry)="store.loadTrialBalance()"
          >
            @if (report) {
              <app-movements-chart [report]="report" />
            }
          </app-panel>
        </div>
        <div class="xl:col-span-5">
          <app-panel
            icon="pie"
            [title]="'dashboard.charts.statuses' | transloco"
            [status]="store.statusCounts().status"
            (retry)="store.loadStatusCounts()"
          >
            <app-donut
              [slices]="statusSlices()"
              [center]="'' + statusTotal()"
              [caption]="'dashboard.charts.entries' | transloco"
              data-testid="status-chart"
            />
          </app-panel>
        </div>
        <div class="xl:col-span-6">
          <app-panel
            icon="pie"
            [title]="'dashboard.types.title' | transloco"
            [status]="store.accounts().status"
            (retry)="store.loadAccounts()"
          >
            <app-donut
              [slices]="typeSlices()"
              [center]="'' + store.totalAccounts()"
              [caption]="'dashboard.charts.accounts' | transloco"
              data-testid="types-chart"
            />
          </app-panel>
        </div>
        <div class="xl:col-span-6">
          <app-panel
            icon="wallet"
            [title]="'dashboard.charts.assets' | transloco"
            [status]="store.trialBalance().status"
            (retry)="store.loadTrialBalance()"
          >
            @if (assetSlices().length) {
              <app-donut
                [slices]="assetSlices()"
                [center]="assetCenter()"
                [caption]="'dashboard.charts.accounts' | transloco"
              />
            } @else {
              <p class="text-sm text-graphite">{{ 'dashboard.charts.empty' | transloco }}</p>
            }
          </app-panel>
        </div>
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
  private readonly transloco = inject(TranslocoService);
  /** Re-words the charts when the language changes. */
  private readonly language = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected readonly statusTotal = computed(() =>
    Object.values(this.store.statusCounts().data ?? {}).reduce((a, b) => a + b, 0),
  );
  protected readonly statusSlices = computed<Slice[]>(() => {
    this.language();
    const counts = this.store.statusCounts().data;
    return STATUS_COLORS.map(([status, color]) => ({
      label: this.transloco.translate(`entryStatus.${status}`),
      value: counts?.[status] ?? 0,
      display: String(counts?.[status] ?? 0),
      color,
    }));
  });
  protected readonly typeSlices = computed<Slice[]>(() => {
    this.language();
    const counts = this.store.accountsByType();
    return TYPE_COLORS.map(([type, color]) => ({
      label: this.transloco.translate(`accountType.${type}`),
      value: counts.get(type) ?? 0,
      display: String(counts.get(type) ?? 0),
      color,
    }));
  });
  /** The largest asset accounts; the figures shown are the exact balances. */
  protected readonly assetSlices = computed<Slice[]>(() => {
    const locale = this.language() === 'fr' ? 'fr-FR' : 'en-US';
    const report = this.store.trialBalance().data;
    return (report?.lines ?? [])
      .filter((l) => l.accountType === 'ASSET' && Number(l.balance) > 0)
      .sort((a, b) => Number(b.balance) - Number(a.balance))
      .slice(0, ASSET_COLORS.length)
      .map((l, i) => ({
        label: l.accountName,
        value: Number(l.balance),
        display: formatMoney(l.balance, report!.currencyCode, locale),
        color: ASSET_COLORS[i],
      }));
  });
  protected readonly assetCenter = computed(() => String(this.assetSlices().length));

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
