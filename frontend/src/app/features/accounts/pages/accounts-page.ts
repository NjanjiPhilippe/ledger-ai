import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { finalize } from 'rxjs';
import {
  AccountResponse,
  CreateAccountRequest,
  UpdateAccountRequest,
} from '../../../core/api/api-types';
import { AuthService } from '../../../core/auth/auth.service';
import { hasRole } from '../../../core/auth/roles';
import { ToastService } from '../../../core/toast/toast.service';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog';
import { AppIcon } from '../../../shared/ui/icon';
import { Pagination } from '../../../shared/ui/pagination';
import { AccountsStore } from '../state/accounts.store';
import { AccountFormDialog } from '../ui/account-form-dialog';
import { AccountsFilters } from '../ui/accounts-filters';
import { AccountsTable } from '../ui/accounts-table';

@Component({
  selector: 'app-accounts-page',
  imports: [
    ConfirmDialog,
    Pagination,
    AccountsTable,
    AccountsFilters,
    AccountFormDialog,
    AppIcon,
    TranslocoPipe,
  ],
  providers: [AccountsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold tracking-tight">{{ 'accounts.title' | transloco }}</h1>
          @if (store.status() === 'loaded') {
            <p class="mt-1 text-graphite" data-testid="total">
              {{ 'accounts.total' | transloco: { count: store.totalElements() } }}
            </p>
          }
        </div>
        @if (canCreate()) {
          <button
            type="button"
            class="btn btn-primary"
            (click)="openCreate()"
            data-testid="new-account"
          >
            <app-icon name="plus" class="size-4" />
            {{ 'accounts.new' | transloco }}
          </button>
        }
      </header>

      <app-accounts-filters
        [filters]="store.filters()"
        [hasFilters]="store.hasFilters()"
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
            <p>{{ 'accounts.loadFailed' | transloco }}</p>
            <button type="button" class="btn btn-primary mt-2" (click)="store.load()">
              {{ 'common.retry' | transloco }}
            </button>
          </div>
        }
        @case ('loaded') {
          @if (store.accounts().length === 0) {
            <div
              class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-silver bg-white p-10 text-center text-graphite"
              data-testid="empty"
            >
              <app-icon name="inbox" class="size-8" />
              <p>
                {{ (store.hasFilters() ? 'accounts.noMatch' : 'accounts.empty') | transloco }}
              </p>
            </div>
          } @else {
            <app-accounts-table
              [accounts]="store.accounts()"
              [canEdit]="canEdit()"
              (edit)="openEdit($event)"
              (toggleActive)="toggle($event)"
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

    @if (deactivating(); as account) {
      <app-confirm-dialog
        [title]="'accounts.confirmDeactivate.title' | transloco"
        [message]="'accounts.form.activeHint' | transloco"
        [confirmLabel]="'accounts.deactivate' | transloco"
        [danger]="true"
        [busy]="saving()"
        (confirmed)="setActive(account, false)"
        (dismissed)="deactivating.set(null)"
      />
    }

    @if (dialogOpen()) {
      <app-account-form-dialog
        [account]="editing()"
        [defaultCurrency]="defaultCurrency()"
        [saving]="saving()"
        (create)="create($event)"
        (update)="update($event.id, $event.request)"
        (closed)="closeDialog()"
      />
    }
  `,
})
export class AccountsPage implements OnInit {
  protected readonly store = inject(AccountsStore);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly dialogOpen = signal(false);
  protected readonly editing = signal<AccountResponse | null>(null);
  protected readonly saving = signal(false);
  protected readonly deactivating = signal<AccountResponse | null>(null);

  // Same rules as the backend: an accountant creates accounts, only an administrator changes one.
  protected readonly canCreate = computed(() => hasRole(this.auth.appRoles(), 'accountant'));
  protected readonly canEdit = computed(() => hasRole(this.auth.appRoles(), 'admin'));
  protected readonly defaultCurrency = computed(
    () => this.store.accounts()[0]?.currencyCode ?? 'XAF',
  );

  ngOnInit(): void {
    this.store.load(0);
  }

  /** Deactivating stops new entries, so it is confirmed first; reactivating is harmless. */
  protected toggle(account: AccountResponse): void {
    if (account.active) {
      this.deactivating.set(account);
    } else {
      this.setActive(account, true);
    }
  }

  protected setActive(account: AccountResponse, active: boolean): void {
    this.update(account.id, { name: account.name, active });
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  protected openEdit(account: AccountResponse): void {
    this.editing.set(account);
    this.dialogOpen.set(true);
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
  }

  protected create(request: CreateAccountRequest): void {
    this.saving.set(true);
    this.store
      .create(request)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (account) => {
          this.toasts.success(this.transloco.translate('accounts.created', { name: account.name }));
          this.closeDialog();
        },
        // The failure is toasted by the interceptor; the dialog stays open so that nothing typed is lost.
        error: () => undefined,
      });
  }

  protected update(id: string, request: UpdateAccountRequest): void {
    this.saving.set(true);
    this.store
      .update(id, request)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (account) => {
          this.toasts.success(this.transloco.translate('accounts.updated', { name: account.name }));
          this.closeDialog();
          this.deactivating.set(null);
        },
        error: () => undefined,
      });
  }
}
