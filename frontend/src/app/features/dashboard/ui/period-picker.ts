import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Period, PERIOD_PRESETS, periodOf, PeriodPreset } from '../../../shared/period/period';

/** The period the dashboard covers: a few presets, or two days. Emits the range, never loads by itself. */
@Component({
  selector: 'app-period-picker',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-wrap items-end gap-3">
      <div
        class="flex flex-wrap gap-1 rounded-full border border-mist bg-white p-1"
        role="group"
        [attr.aria-label]="'dashboard.period.label' | transloco"
      >
        @for (preset of presets; track preset) {
          <button
            type="button"
            class="min-h-9 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors"
            [class]="
              preset === selected()
                ? 'bg-azure text-white'
                : 'text-graphite hover:bg-fog hover:text-ink'
            "
            [attr.aria-pressed]="preset === selected()"
            (click)="choose(preset)"
            [attr.data-testid]="'period-' + preset"
          >
            {{ 'dashboard.period.' + preset | transloco }}
          </button>
        }
      </div>
      @if (selected() === 'custom') {
        <div class="space-y-1">
          <label for="period-from" class="block text-xs font-medium text-graphite">
            {{ 'dashboard.period.from' | transloco }}
          </label>
          <input
            id="period-from"
            type="date"
            class="min-h-11 rounded-full border border-silver bg-white px-4 py-2 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
            [value]="custom().from ?? ''"
            (change)="customChange({ from: $any($event.target).value || undefined })"
            data-testid="period-from"
          />
        </div>
        <div class="space-y-1">
          <label for="period-to" class="block text-xs font-medium text-graphite">
            {{ 'dashboard.period.to' | transloco }}
          </label>
          <input
            id="period-to"
            type="date"
            class="min-h-11 rounded-full border border-silver bg-white px-4 py-2 text-sm focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus"
            [value]="custom().to ?? ''"
            (change)="customChange({ to: $any($event.target).value || undefined })"
            data-testid="period-to"
          />
        </div>
      }
    </div>
  `,
})
export class PeriodPicker {
  /** Today, to place the presets; a parameter so that tests can fix it. */
  readonly today = input<Date>(new Date());
  readonly periodChange = output<Period>();

  protected readonly presets = PERIOD_PRESETS;
  protected readonly selected = signal<PeriodPreset>('all');
  protected readonly custom = signal<{ from?: string; to?: string }>({});

  protected choose(preset: PeriodPreset): void {
    this.selected.set(preset);
    this.periodChange.emit(periodOf(preset, this.today(), this.custom()));
  }

  protected customChange(change: { from?: string; to?: string }): void {
    this.custom.update((days) => ({ ...days, ...change }));
    this.periodChange.emit(periodOf('custom', this.today(), this.custom()));
  }
}
