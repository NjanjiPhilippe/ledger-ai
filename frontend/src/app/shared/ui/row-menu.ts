import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AppIcon } from './icon';

export interface RowAction {
  readonly id: string;
  /** Already translated. */
  readonly label: string;
  readonly danger?: boolean;
}

/** The three-dot menu of a row. Presentation only: it says which action was chosen. */
@Component({
  selector: 'app-row-menu',
  imports: [AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative inline-block text-left',
    '(document:click)': 'closeFromOutside($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button
      type="button"
      class="flex size-11 items-center justify-center rounded-lg text-graphite hover:bg-fog hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
      [attr.aria-label]="label()"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
      data-testid="row-menu"
    >
      <app-icon name="dots" class="size-5" />
    </button>
    @if (open()) {
      <div
        class="absolute top-11 right-0 z-20 w-56 rounded-xl border border-mist bg-white py-1.5 shadow-lift"
      >
        @for (action of actions(); track action.id) {
          <button
            type="button"
            class="block min-h-11 w-full px-4 text-left text-sm font-semibold hover:bg-fog"
            [class.text-negative]="action.danger"
            (click)="choose(action.id)"
            [attr.data-testid]="'action-' + action.id"
          >
            {{ action.label }}
          </button>
        }
      </div>
    }
  `,
})
export class RowMenu {
  readonly label = input.required<string>();
  readonly actions = input.required<readonly RowAction[]>();
  readonly chosen = output<string>();

  protected readonly open = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected choose(id: string): void {
    this.open.set(false);
    this.chosen.emit(id);
  }

  protected closeFromOutside(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
