import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AppIcon } from './icon';
import { pageItems } from './page-items';

/** Centered page numbers between two chevrons. Pages are 0-based, as in the API; people see them from 1. */
@Component({
  selector: 'app-pagination',
  imports: [AppIcon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <nav
      class="flex flex-wrap items-center justify-center gap-1.5"
      [attr.aria-label]="'common.pagination' | transloco"
    >
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-lg text-graphite hover:bg-white disabled:opacity-40"
        [disabled]="page() === 0"
        [attr.aria-label]="'common.previous' | transloco"
        (click)="pageChange.emit(page() - 1)"
        data-testid="page-previous"
      >
        <app-icon name="chevronLeft" class="size-4" />
      </button>
      @for (item of items(); track $index) {
        @if (item === null) {
          <span class="px-1 text-graphite" aria-hidden="true">…</span>
        } @else {
          <button
            type="button"
            class="h-11 min-w-11 rounded-lg px-2 text-sm font-bold"
            [class]="item === page() ? 'bg-azure text-white' : 'hover:bg-white'"
            [attr.aria-current]="item === page() ? 'page' : null"
            (click)="pageChange.emit(item)"
            data-testid="page-number"
          >
            {{ item + 1 }}
          </button>
        }
      }
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-lg text-graphite hover:bg-white disabled:opacity-40"
        [disabled]="page() + 1 >= total()"
        [attr.aria-label]="'common.next' | transloco"
        (click)="pageChange.emit(page() + 1)"
        data-testid="page-next"
      >
        <app-icon name="chevronRight" class="size-4" />
      </button>
    </nav>
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly items = computed(() => pageItems(this.page(), this.total()));
}
