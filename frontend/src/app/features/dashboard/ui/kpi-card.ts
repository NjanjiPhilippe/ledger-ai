import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AppIcon, IconName } from '../../../shared/ui/icon';

export type KpiTone = 'azure' | 'teal' | 'violet' | 'amber';

const COLORS: Record<KpiTone, string> = {
  azure: '#0a58ca',
  teal: '#0e8f7e',
  violet: '#7c4dcc',
  amber: '#b45309',
};

/** One headline figure on white with a light tint of its colour. Presentation only. */
@Component({
  selector: 'app-kpi-card',
  imports: [AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex h-full flex-col justify-between gap-3 rounded-2xl border p-5"
      [style.border-color]="color() + '33'"
      [style.background]="'linear-gradient(135deg, #fff 40%, ' + color() + '24)'"
    >
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm font-bold">{{ label() }}</span>
        <span
          class="flex size-9 shrink-0 items-center justify-center rounded-xl"
          [style.background]="color() + '1f'"
          [style.color]="color()"
        >
          <app-icon [name]="icon()" class="size-[18px]" />
        </span>
      </div>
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
  readonly icon = input.required<IconName>();
  readonly tone = input<KpiTone>('azure');

  protected readonly color = computed(() => COLORS[this.tone()]);
}
