import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { JournalEntry } from '../../../core/api/api-types';
import { ShortDatePipe } from '../../../shared/date/short-date.pipe';
import { AppIcon } from '../../../shared/ui/icon';
import { EntryStatus } from '../../../shared/ui/entry-status';
import { RowAction, RowMenu } from '../../../shared/ui/row-menu';

interface Row {
  readonly entry: JournalEntry;
  readonly debited: string;
  readonly credited: string;
}

/** Journal entries as rows: description, the accounts debited and credited by name, date and status. */
@Component({
  selector: 'app-entries-table',
  imports: [RouterLink, ShortDatePipe, AppIcon, EntryStatus, RowMenu, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="divide-y divide-mist rounded-2xl border border-mist bg-white shadow-card">
      @for (row of rows(); track row.entry.id) {
        <li class="flex items-center pr-3" data-testid="entry-row">
          <a
            [routerLink]="['/entries', row.entry.id]"
            class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-fog focus-visible:outline-2 focus-visible:outline-focus"
          >
            <span
              class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-fog text-graphite"
            >
              <app-icon name="book" class="size-[18px]" />
            </span>
            <span class="min-w-0 flex-1 basis-56">
              <span class="block truncate font-medium" data-testid="entry-description">{{
                row.entry.description
              }}</span>
              <span class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-graphite">
                <span data-testid="entry-debited">{{ row.debited }}</span>
                <app-icon name="arrowUpRight" class="size-3" />
                <span data-testid="entry-credited">{{ row.credited }}</span>
              </span>
            </span>
            <span class="text-xs text-graphite">{{
              row.entry.postedAt ?? row.entry.createdAt | shortDate
            }}</span>
            <app-entry-status [status]="row.entry.status" />
          </a>
          <app-row-menu
            [label]="'common.actions' | transloco: { name: row.entry.description }"
            [actions]="actionsFor(row.entry)"
            (chosen)="choose($event, row.entry)"
          />
        </li>
      }
    </ul>
  `,
})
export class EntriesTable {
  readonly entries = input.required<readonly JournalEntry[]>();
  readonly accountNames = input.required<ReadonlyMap<string, string>>();
  readonly unknownAccount = input.required<string>();

  readonly canPost = input(false);
  readonly canReverse = input(false);
  readonly post = output<JournalEntry>();
  readonly reverse = output<JournalEntry>();

  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  protected actionsFor(entry: JournalEntry): RowAction[] {
    const t = (key: string) => this.transloco.translate(key);
    const actions: RowAction[] = [{ id: 'view', label: t('entries.view') }];
    if (entry.status === 'DRAFT' && this.canPost()) {
      actions.push({ id: 'post', label: t('entries.post') });
    }
    if (entry.status === 'POSTED' && this.canReverse()) {
      actions.push({ id: 'reverse', label: t('entries.reverse'), danger: true });
    }
    return actions;
  }

  protected choose(action: string, entry: JournalEntry): void {
    if (action === 'view') {
      void this.router.navigate(['/entries', entry.id]);
    } else if (action === 'post') {
      this.post.emit(entry);
    } else {
      this.reverse.emit(entry);
    }
  }

  protected readonly rows = computed<Row[]>(() => {
    const names = this.accountNames();
    const side = (entry: JournalEntry, type: 'DEBIT' | 'CREDIT') =>
      Array.from(
        new Set(
          entry.lines
            .filter((l) => l.entryType === type)
            .map((l) => names.get(l.accountId) ?? this.unknownAccount()),
        ),
      ).join(', ');
    return this.entries().map((entry) => ({
      entry,
      debited: side(entry, 'DEBIT'),
      credited: side(entry, 'CREDIT'),
    }));
  });
}
