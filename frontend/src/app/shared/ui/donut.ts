import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Slice {
  /** Already translated. */
  readonly label: string;
  /** Drives the geometry only: the figure people read is `display`. */
  readonly value: number;
  readonly display: string;
  readonly color: string;
}

const RADIUS = 62;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** A ring chart with its legend: every slice is named with its figure and share, so colour is never alone. */
@Component({
  selector: 'app-donut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap items-center justify-center gap-6' },
  template: `
    <div class="relative size-40 shrink-0">
      <svg viewBox="0 0 160 160" class="size-full -rotate-90" aria-hidden="true">
        <circle cx="80" cy="80" [attr.r]="radius" fill="none" stroke="#e4e9f2" stroke-width="22" />
        @for (arc of arcs(); track arc.label) {
          <circle
            cx="80"
            cy="80"
            [attr.r]="radius"
            fill="none"
            stroke-width="22"
            [attr.stroke]="arc.color"
            [attr.stroke-dasharray]="arc.dash"
            [attr.stroke-dashoffset]="arc.offset"
          />
        }
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <span class="font-display text-xl font-bold">{{ center() }}</span>
        <span class="text-xs text-graphite">{{ caption() }}</span>
      </div>
    </div>
    <ul class="min-w-0 flex-1 basis-48 space-y-3 text-sm">
      @for (arc of legend(); track arc.label) {
        <li class="flex items-center gap-2.5" data-testid="slice">
          <span class="size-2.5 shrink-0 rounded-sm" [style.background]="arc.color"></span>
          <span class="min-w-0 flex-1 truncate">{{ arc.label }}</span>
          <span class="font-bold whitespace-nowrap tabular-nums">{{ arc.display }}</span>
          <span class="w-10 text-right text-graphite tabular-nums">{{ arc.percent }}%</span>
        </li>
      }
    </ul>
  `,
})
export class Donut {
  readonly slices = input.required<readonly Slice[]>();
  readonly center = input.required<string>();
  readonly caption = input('');

  protected readonly radius = RADIUS;

  protected readonly legend = computed(() => {
    const total = this.slices().reduce((sum, s) => sum + Math.max(0, s.value), 0);
    let start = 0;
    return this.slices().map((slice) => {
      const share = total > 0 ? Math.max(0, slice.value) / total : 0;
      const length = share * CIRCUMFERENCE;
      const arc = {
        ...slice,
        share,
        percent: Math.round(share * 100),
        dash: `${Math.max(length - 3, 1)} ${CIRCUMFERENCE}`,
        offset: -start,
      };
      start += length;
      return arc;
    });
  });

  protected readonly arcs = computed(() => this.legend().filter((arc) => arc.share > 0));
}
