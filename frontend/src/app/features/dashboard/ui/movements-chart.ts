import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { TrialBalance } from '../../../core/api/api-types';
import { MoneyPipe } from '../../../shared/money/money.pipe';

const SHOWN = 6;

/** Debits and credits side by side, for the accounts that moved the most. Presentation only. */
@Component({
  selector: 'app-movements-chart',
  imports: [TranslocoPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-3 flex justify-end gap-4 text-sm font-semibold">
      <span class="flex items-center gap-2"
        ><span class="size-2.5 rounded-sm bg-azure"></span>{{ 'entry.debit' | transloco }}</span
      >
      <span class="flex items-center gap-2"
        ><span class="size-2.5 rounded-sm bg-[#e8710a]"></span
        >{{ 'entry.credit' | transloco }}</span
      >
    </div>
    <ul class="flex gap-2 border-b border-mist pb-3">
      @for (bar of bars(); track bar.id) {
        <li class="flex min-w-0 flex-1 flex-col items-center gap-2" data-testid="movement">
          <div class="flex h-40 items-end gap-1" aria-hidden="true">
            <div class="w-4 rounded-t-md bg-azure sm:w-5" [style.height.%]="bar.debitHeight"></div>
            <div
              class="w-4 rounded-t-md bg-[#e8710a] sm:w-5"
              [style.height.%]="bar.creditHeight"
            ></div>
          </div>
          <span class="max-w-full truncate text-sm font-bold">{{ bar.name }}</span>
          <span class="sr-only">
            {{ 'entry.debit' | transloco }} {{ bar.debit | money: report().currencyCode }},
            {{ 'entry.credit' | transloco }} {{ bar.credit | money: report().currencyCode }}
          </span>
        </li>
      }
    </ul>
  `,
})
export class MovementsChart {
  readonly report = input.required<TrialBalance>();

  protected readonly bars = computed(() => {
    // Numbers drive the geometry only; the figures that are read stay exact strings.
    const lines = [...this.report().lines]
      .map((l) => ({ line: l, size: Math.max(Number(l.totalDebits), Number(l.totalCredits)) }))
      .filter((l) => l.size > 0)
      .sort((a, b) => b.size - a.size)
      .slice(0, SHOWN);
    const largest = lines[0]?.size ?? 1;
    return lines.map(({ line }) => ({
      id: line.accountId,
      name: line.accountName,
      debit: line.totalDebits,
      credit: line.totalCredits,
      debitHeight: (Number(line.totalDebits) / largest) * 100,
      creditHeight: (Number(line.totalCredits) / largest) * 100,
    }));
  });
}
