import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { finalize } from 'rxjs';
import { EntryFilters, JournalEntry } from '../../../core/api/api-types';
import { ToastService } from '../../../core/toast/toast.service';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog';
import { AuthService } from '../../../core/auth/auth.service';
import { hasRole } from '../../../core/auth/roles';
import { AppIcon } from '../../../shared/ui/icon';
import { Pagination } from '../../../shared/ui/pagination';
import { EntriesListStore } from '../state/entries-list.store';
import { EntriesFilters } from '../ui/entries-filters';
import { EntriesTable } from '../ui/entries-table';

@Component({
  selector: 'app-entries-page',
  imports: [
    ConfirmDialog,
    Pagination,
    RouterLink,
    TranslocoPipe,
    AppIcon,
    EntriesFilters,
    EntriesTable,
  ],
  providers: [EntriesListStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold tracking-tight">{{ 'entries.title' | transloco }}</h1>
          @if (store.status() === 'loaded') {
            <p class="mt-1 text-graphite" data-testid="total">
              {{ 'entries.total' | transloco: { count: store.totalElements() } }}
            </p>
          }
        </div>
        @if (canCreate()) {
          <a routerLink="/entries/new" class="btn btn-primary" data-testid="new-entry">
            <app-icon name="plus" class="size-4" />
            {{ 'nav.newEntry' | transloco }}
          </a>
        }
      </header>

      <app-entries-filters
        [filters]="store.filters()"
        [hasFilters]="store.hasFilters()"
        [accounts]="store.accounts()"
        (filterChange)="store.filter($event)"
        (clear)="store.clearFilters()"
      />

      @switch (store.status()) {
        @case ('error') {
          <div
            class="rounded-2xl bg-negative-soft p-4 text-negative"
            role="alert"
            data-testid="error"
          >
            <p>{{ 'entries.loadFailed' | transloco }}</p>
            <button type="button" class="btn btn-soft mt-2" (click)="store.load()">
              {{ 'common.retry' | transloco }}
            </button>
          </div>
        }
        @case ('loaded') {
          @if (store.entries().length === 0) {
            <div
              class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-silver bg-white p-10 text-center text-graphite"
              data-testid="empty"
            >
              <app-icon name="book" class="size-8" />
              <p>{{ (store.hasFilters() ? 'entries.noMatch' : 'entries.empty') | transloco }}</p>
            </div>
          } @else {
            <app-entries-table
              [entries]="store.entries()"
              [accountNames]="store.accountNames()"
              [unknownAccount]="'common.unknownAccount' | transloco"
              [canPost]="canCreate()"
              [canReverse]="canReverse()"
              (post)="asking.set({ action: 'post', entry: $event })"
              (reverse)="asking.set({ action: 'reverse', entry: $event })"
            />
            <app-pagination
              [page]="store.pageIndex()"
              [total]="store.totalPages()"
              (pageChange)="store.load($event)"
            />
          }
        }
        @default {
          <p class="text-graphite" role="status" data-testid="loading">
            {{ 'common.loading' | transloco }}
          </p>
        }
      }
    </div>

    @if (asking(); as question) {
      <app-confirm-dialog
        [title]="
          (question.action === 'post'
            ? 'entries.confirmPost.title'
            : 'entries.confirmReverse.title'
          ) | transloco
        "
        [message]="
          (question.action === 'post'
            ? 'entries.confirmPost.message'
            : 'entries.confirmReverse.message'
          ) | transloco
        "
        [confirmLabel]="
          (question.action === 'post' ? 'entries.post' : 'entries.reverse') | transloco
        "
        [danger]="question.action === 'reverse'"
        [busy]="busy()"
        (confirmed)="confirm(question.action, question.entry)"
        (dismissed)="asking.set(null)"
      />
    }
  `,
})
export class EntriesPage implements OnInit {
  protected readonly store = inject(EntriesListStore);
  private readonly auth = inject(AuthService);

  protected readonly canCreate = computed(() => hasRole(this.auth.appRoles(), 'accountant'));

  protected readonly canReverse = computed(() => hasRole(this.auth.appRoles(), 'admin'));
  protected readonly asking = signal<{ action: 'post' | 'reverse'; entry: JournalEntry } | null>(
    null,
  );
  protected readonly busy = signal(false);

  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected confirm(action: 'post' | 'reverse', entry: JournalEntry): void {
    this.busy.set(true);
    const call = action === 'post' ? this.store.post(entry.id) : this.store.reverse(entry.id);
    call
      .pipe(
        finalize(() => {
          this.busy.set(false);
          this.asking.set(null);
        }),
      )
      .subscribe({
        next: () => {
          const key = action === 'post' ? 'entries.postedToast' : 'entries.reversedToast';
          this.toasts.success(this.transloco.translate(key, { description: entry.description }));
        },
        // Toasted by the interceptor.
        error: () => undefined,
      });
  }

  private readonly route = inject(ActivatedRoute);

  /** The dashboard links here with filters in the address: an account and a period. */
  ngOnInit(): void {
    this.store.loadAccountNames();
    const params = this.route.snapshot.queryParamMap;
    const given: Partial<EntryFilters> = {
      accountId: params.get('accountId') ?? undefined,
      createdFrom: params.get('createdFrom') ?? undefined,
      createdTo: params.get('createdTo') ?? undefined,
      text: params.get('q') ?? undefined,
    };
    if (Object.values(given).some(Boolean)) {
      this.store.filter(given);
    } else {
      this.store.load(0);
    }
  }
}
