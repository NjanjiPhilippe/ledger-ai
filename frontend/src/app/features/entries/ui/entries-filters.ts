import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AccountResponse, EntryFilters, JournalEntryStatus } from '../../../core/api/api-types';
import { endOfDay, startOfDay } from '../../../shared/period/period';
import { AppIcon } from '../../../shared/ui/icon';

const STATUSES: readonly JournalEntryStatus[] = ['DRAFT', 'POSTED', 'REVERSED'];

/** Text, account, status and creation dates. Emits the change; the dates are whole days, in UTC. */
@Component({
  selector: 'app-entries-filters',
  imports: [TranslocoPipe, AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-wrap items-end gap-3">
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <app-icon
          name="search"
          class="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-steel"
        />
        <input
          type="search"
          class="min-h-11 w-full rounded-full border border-silver bg-white py-2.5 pl-10 pr-4 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
          [value]="filters().text ?? ''"
          [attr.aria-label]="'entries.filters.search' | transloco"
          [placeholder]="'entries.filters.search' | transloco"
          (input)="searchInput($any($event.target).value)"
          data-testid="search"
        />
      </div>
      <div class="space-y-1">
        <label for="entries-account" class="block text-xs font-medium text-graphite">
          {{ 'entries.filters.account' | transloco }}
        </label>
        <select
          id="entries-account"
          class="min-h-11 max-w-56 rounded-full border border-silver bg-white px-4 py-2.5 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
          (change)="accountChange($any($event.target).value)"
          data-testid="account-filter"
        >
          <option value="" [selected]="!filters().accountId">
            {{ 'entries.filters.allAccounts' | transloco }}
          </option>
          @for (account of accounts(); track account.id) {
            <option [value]="account.id" [selected]="filters().accountId === account.id">
              {{ account.name }}
            </option>
          }
        </select>
      </div>
      <div class="space-y-1">
        <label for="entries-status" class="block text-xs font-medium text-graphite">
          {{ 'entries.filters.status' | transloco }}
        </label>
        <select
          id="entries-status"
          class="min-h-11 rounded-full border border-silver bg-white px-4 py-2.5 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
          (change)="statusChange($any($event.target).value)"
          data-testid="status-filter"
        >
          <option value="" [selected]="!filters().status">
            {{ 'entries.filters.allStatuses' | transloco }}
          </option>
          @for (status of statuses; track status) {
            <option [value]="status" [selected]="filters().status === status">
              {{ 'entryStatus.' + status | transloco }}
            </option>
          }
        </select>
      </div>
      <div class="space-y-1">
        <label for="entries-from" class="block text-xs font-medium text-graphite">
          {{ 'entries.filters.from' | transloco }}
        </label>
        <input
          id="entries-from"
          type="date"
          class="min-h-11 rounded-full border border-silver bg-white px-4 py-2 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
          [value]="day(filters().createdFrom)"
          (change)="fromChange($any($event.target).value)"
          data-testid="from-filter"
        />
      </div>
      <div class="space-y-1">
        <label for="entries-to" class="block text-xs font-medium text-graphite">
          {{ 'entries.filters.to' | transloco }}
        </label>
        <input
          id="entries-to"
          type="date"
          class="min-h-11 rounded-full border border-silver bg-white px-4 py-2 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
          [value]="day(filters().createdTo)"
          (change)="toChange($any($event.target).value)"
          data-testid="to-filter"
        />
      </div>
      @if (hasFilters()) {
        <button
          type="button"
          class="min-h-11 rounded-full px-3 py-2 text-sm font-medium text-graphite hover:bg-white hover:text-ink"
          (click)="clear.emit()"
          data-testid="clear-filters"
        >
          {{ 'entries.filters.clear' | transloco }}
        </button>
      }
    </div>
  `,
})
export class EntriesFilters {
  readonly filters = input.required<EntryFilters>();
  readonly hasFilters = input(false);
  /** The accounts to filter on. */
  readonly accounts = input<readonly AccountResponse[]>([]);
  readonly filterChange = output<Partial<EntryFilters>>();
  readonly clear = output<void>();

  protected readonly statuses = STATUSES;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // A search typed just before leaving the screen must not fire on a screen that is gone.
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Waits for a pause in typing so that every keystroke does not trigger a request. */
  protected searchInput(value: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.filterChange.emit({ text: value }), 300);
  }

  protected accountChange(value: string): void {
    this.filterChange.emit({ accountId: value || undefined });
  }

  /** "2026-10-08T00:00:00Z" back to "2026-10-08", what a date input shows. */
  protected day(instant: string | undefined): string {
    return instant ? instant.slice(0, 10) : '';
  }

  protected statusChange(value: string): void {
    this.filterChange.emit({ status: (value || undefined) as JournalEntryStatus | undefined });
  }

  protected fromChange(date: string): void {
    this.filterChange.emit({ createdFrom: date ? startOfDay(date) : undefined });
  }

  protected toChange(date: string): void {
    this.filterChange.emit({ createdTo: date ? endOfDay(date) : undefined });
  }
}
