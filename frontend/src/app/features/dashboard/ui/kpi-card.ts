import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** One headline figure on a plain white card. Presentation only. */
@Component({
  selector: 'app-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-full flex-col gap-2 rounded-2xl border border-mist bg-white p-5 shadow-card">
      <span class="text-sm text-graphite">{{ label() }}</span>
      <p class="font-display text-2xl font-bold tabular-nums" data-testid="kpi-value">
        {{ value() }}
      </p>
      <p class="text-xs text-graphite" data-testid="kpi-hint">{{ hint() }}</p>
    </div>
  `,
})
export class KpiCard {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input('');
}
