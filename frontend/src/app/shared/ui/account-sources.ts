import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { TrialBalance } from '../../core/api/api-types';
import { parseDecimal, sum, toDecimalString, ZERO } from '../money/decimal';
import { MoneyPipe } from '../money/money.pipe';

const SHOWN = 4;

/**
 * Where one side (debits or credits) comes from: the largest accounts, then the rest together.
 * Given {@link entriesLink}, each account opens its journal entries, filtered with those parameters too.
 */
@Component({
  selector: 'app-account-sources',
  imports: [NgTemplateOutlet, RouterLink, TranslocoPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="space-y-1.5">
      @for (row of rows(); track row.id) {
        <li data-testid="source">
          @if (entriesLink() && row.name) {
            <a
              class="-mx-2 block rounded-xl px-2 py-1.5 transition-colors hover:bg-fog focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              routerLink="/entries"
              [queryParams]="linkParams(row.id)"
              [attr.aria-label]="'dashboard.sources.open' | transloco: { name: row.name }"
              data-testid="source-link"
            >
              <ng-container *ngTemplateOutlet="content; context: { $implicit: row }" />
            </a>
          } @else {
            <div class="py-1.5">
              <ng-container *ngTemplateOutlet="content; context: { $implicit: row }" />
            </div>
          }
        </li>
      } @empty {
        <li class="text-sm text-graphite">{{ 'dashboard.sources.empty' | transloco }}</li>
      }
    </ul>

    <ng-template #content let-row>
      <div class="flex justify-between gap-3 text-sm">
        <span class="truncate">{{ row.name ?? ('dashboard.sources.others' | transloco) }}</span>
        <strong class="whitespace-nowrap tabular-nums">{{
          row.amount | money: report().currencyCode
        }}</strong>
      </div>
      <div class="mt-1.5 h-2.5 rounded-full bg-fog" aria-hidden="true">
        <div
          class="h-2.5 rounded-full"
          [class]="side() === 'debit' ? 'bg-azure' : 'bg-accent'"
          [style.width.%]="row.width"
        ></div>
      </div>
    </ng-template>
  `,
})
export class AccountSources {
  readonly report = input.required<TrialBalance>();
  readonly side = input.required<'debit' | 'credit'>();
  /** Extra query parameters of the link to an account's entries; null, the rows are not links. */
  readonly entriesLink = input<Record<string, string> | null>(null);

  protected linkParams(accountId: string): Record<string, string> {
    return { ...this.entriesLink(), accountId };
  }

  protected readonly rows = computed(() => {
    const key = this.side() === 'debit' ? 'totalDebits' : 'totalCredits';
    // Numbers order the rows and size the bars only; the figures that are read stay exact.
    const lines = this.report()
      .lines.filter((l) => Number(l[key]) > 0)
      .sort((a, b) => Number(b[key]) - Number(a[key]));
    const rows: { id: string; name: string | null; amount: string }[] = lines
      .slice(0, SHOWN)
      .map((l) => ({ id: l.accountId, name: l.accountName, amount: l[key] }));
    const rest = lines.slice(SHOWN);
    if (rest.length) {
      const total = sum(rest.map((l) => parseDecimal(l[key]) ?? ZERO));
      rows.push({ id: 'others', name: null, amount: toDecimalString(total) });
    }
    const largest = Math.max(...rows.map((r) => Number(r.amount)));
    return rows.map((r) => ({ ...r, width: (Number(r.amount) / largest) * 100 }));
  });
}
