import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { JournalEntryStatus } from '../../core/api/api-types';
import { AppIcon, IconName } from './icon';

const CLASSES: Record<JournalEntryStatus, string> = {
  DRAFT: 'bg-accent/10 text-accent-deep',
  POSTED: 'bg-positive-soft text-positive',
  REVERSED: 'bg-neutral-soft text-graphite',
};

const ICONS: Record<JournalEntryStatus, IconName> = {
  DRAFT: 'pencil',
  POSTED: 'checkCircle',
  REVERSED: 'undo',
};

/** The status of a journal entry: icon, word and colour, the same everywhere. */
@Component({
  selector: 'app-entry-status',
  imports: [AppIcon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold"
      [class]="classes()"
      data-testid="entry-status"
    >
      <app-icon [name]="icon()" class="size-3.5" />
      {{ 'entryStatus.' + status() | transloco }}
    </span>
  `,
})
export class EntryStatus {
  readonly status = input.required<JournalEntryStatus>();

  protected icon(): IconName {
    return ICONS[this.status()];
  }

  protected classes(): string {
    return CLASSES[this.status()];
  }
}
