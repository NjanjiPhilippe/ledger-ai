import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { JournalEntry } from '../../../core/api/api-types';
import { ShortDatePipe } from '../../../shared/date/short-date.pipe';
import { EntryStatus } from '../../../shared/ui/entry-status';

/** Drafts waiting for someone: each one opens its entry. */
@Component({
  selector: 'app-drafts-list',
  imports: [RouterLink, TranslocoPipe, ShortDatePipe, EntryStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="divide-y divide-mist">
      @for (entry of entries(); track entry.id) {
        <li class="flex flex-wrap items-center gap-3 py-2" data-testid="draft">
          <span class="min-w-0 flex-1 basis-52 truncate font-medium">{{ entry.description }}</span>
          <span class="text-xs text-graphite">{{ entry.createdAt | shortDate }}</span>
          <app-entry-status status="DRAFT" />
          <a class="btn btn-soft" [routerLink]="['/entries', entry.id]">{{
            'dashboard.drafts.review' | transloco
          }}</a>
        </li>
      } @empty {
        <li class="py-2 text-sm text-graphite">{{ 'dashboard.drafts.empty' | transloco }}</li>
      }
    </ul>
  `,
})
export class DraftsList {
  readonly entries = input.required<readonly JournalEntry[]>();
}
