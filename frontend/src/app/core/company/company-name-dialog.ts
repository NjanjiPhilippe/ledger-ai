import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { FocusTrap } from '../../shared/ui/focus-trap';

/** Asks for the company's name. Presentation only: it emits what to save. */
@Component({
  selector: 'app-company-name-dialog',
  imports: [ReactiveFormsModule, TranslocoPipe, FocusTrap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        class="absolute inset-0 bg-navy/55"
        tabindex="-1"
        [attr.aria-label]="'common.close' | transloco"
        (click)="closed.emit()"
      ></button>
      <form
        class="relative w-full max-w-md space-y-5 rounded-3xl bg-white p-6 shadow-lift"
        role="dialog"
        aria-modal="true"
        appFocusTrap
        aria-labelledby="company-name-title"
        [formGroup]="form"
        (ngSubmit)="submit()"
        data-testid="company-form"
      >
        <h2 id="company-name-title" class="text-lg font-bold tracking-tight">
          {{ 'company.title' | transloco }}
        </h2>
        <div class="space-y-1.5">
          <label for="company-name" class="text-sm font-medium text-graphite">
            {{ 'company.name' | transloco }}
          </label>
          <input
            #nameInput
            id="company-name"
            type="text"
            formControlName="name"
            maxlength="120"
            autocomplete="organization"
            class="w-full rounded-lg border border-silver bg-white px-3.5 py-2.5 focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
            [attr.aria-invalid]="showError()"
            [attr.aria-describedby]="showError() ? 'company-name-error' : null"
          />
          @if (showError()) {
            <p id="company-name-error" class="text-sm text-negative" data-testid="company-error">
              {{ 'company.nameRequired' | transloco }}
            </p>
          }
        </div>
        <footer class="flex justify-end gap-2 pt-1">
          <button type="button" class="btn btn-neutral" (click)="closed.emit()">
            {{ 'common.cancel' | transloco }}
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            [disabled]="saving()"
            data-testid="company-save"
          >
            {{ 'company.save' | transloco }}
          </button>
        </footer>
      </form>
    </div>
  `,
})
export class CompanyNameDialog {
  readonly name = input<string | null>(null);
  readonly saving = input(false);

  readonly save = output<string>();
  readonly closed = output<void>();

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
  });

  constructor() {
    effect(() => this.form.reset({ name: this.name() ?? '' }));
    effect(() => this.nameInput()?.nativeElement.focus());
  }

  protected showError(): boolean {
    const control = this.form.controls.name;
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.saving() || this.form.invalid) {
      return;
    }
    this.save.emit(this.form.getRawValue().name.trim());
  }
}
