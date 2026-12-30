import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { FocusTrap } from './focus-trap';
import { AppIcon } from './icon';

/** A yes/no question over the page. The caller decides what yes does: this only asks. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [TranslocoPipe, AppIcon, FocusTrap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'dismissed.emit()' },
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        class="absolute inset-0 bg-navy/55"
        tabindex="-1"
        [attr.aria-label]="'common.cancel' | transloco"
        (click)="dismissed.emit()"
      ></button>
      <div
        class="relative w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-lift"
        role="alertdialog"
        aria-modal="true"
        appFocusTrap
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        data-testid="confirm-dialog"
      >
        <button
          type="button"
          class="absolute top-3.5 right-3.5 flex size-11 items-center justify-center rounded-lg bg-fog text-graphite hover:text-ink"
          [attr.aria-label]="'common.close' | transloco"
          (click)="dismissed.emit()"
          data-testid="dialog-close"
        >
          <app-icon name="close" class="size-4" />
        </button>
        <h2 id="confirm-title" class="pr-12 text-lg font-bold tracking-tight">{{ title() }}</h2>
        <p id="confirm-message" class="text-graphite">{{ message() }}</p>
        <div class="flex justify-end gap-2 pt-1">
          <button
            #cancelButton
            type="button"
            class="btn btn-neutral"
            (click)="dismissed.emit()"
            data-testid="confirm-cancel"
          >
            {{ 'common.cancel' | transloco }}
          </button>
          <button
            type="button"
            class="min-h-11 rounded-full px-4 py-2 text-sm font-medium shadow-card disabled:opacity-60"
            [class]="
              danger()
                ? 'bg-negative text-white hover:opacity-90'
                : 'bg-accent text-on-accent hover:bg-accent-deep'
            "
            [disabled]="busy()"
            (click)="confirmed.emit()"
            data-testid="confirm-ok"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialog {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly danger = input(false);
  readonly busy = input(false);

  readonly confirmed = output<void>();
  readonly dismissed = output<void>();

  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  constructor() {
    // Focus starts on the safe answer: Enter must not confirm something that cannot be undone.
    effect(() => this.cancelButton()?.nativeElement.focus());
  }
}
