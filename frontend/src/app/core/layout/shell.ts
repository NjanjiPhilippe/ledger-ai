import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, finalize, map } from 'rxjs';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { AppIcon, IconName } from '../../shared/ui/icon';
import { AuthService } from '../auth/auth.service';
import { hasRole, Role } from '../auth/roles';
import { CompanyNameDialog } from '../company/company-name-dialog';
import { CompanyService } from '../company/company.service';
import { AppConfigService } from '../config/app-config';
import { LanguageSwitcher } from '../i18n/language-switcher';
import { ToastService } from '../toast/toast.service';

interface NavItem {
  readonly path: string;
  readonly labelKey: string;
  readonly icon: IconName;
  readonly exact: boolean;
  /** Shown only to this role and above (the backend enforces it anyway). */
  readonly role?: Role;
}

/** The frame of every signed-in screen: a sidebar (a drawer on small screens) and the outlet of the current page. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    LanguageSwitcher,
    AppIcon,
    ConfirmDialog,
    CompanyNameDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header
        class="sticky top-0 z-30 flex items-center gap-3 border-b border-mist bg-white px-4 py-3 lg:hidden"
      >
        <button
          type="button"
          class="rounded-lg p-2 text-ink hover:bg-fog focus-visible:outline-2 focus-visible:outline-focus"
          [attr.aria-label]="'nav.openMenu' | transloco"
          [attr.aria-expanded]="menuOpen()"
          aria-controls="sidebar"
          (click)="menuOpen.set(true)"
        >
          <app-icon name="menu" class="size-5" />
        </button>
        <span class="font-bold tracking-tight">{{ 'app.name' | transloco }}</span>
      </header>

      @if (menuOpen()) {
        <button
          type="button"
          class="fixed inset-0 z-30 bg-navy/55 lg:hidden"
          [attr.aria-label]="'nav.closeMenu' | transloco"
          (click)="menuOpen.set(false)"
        ></button>
      }

      <div
        id="sidebar"
        class="fixed inset-y-0 left-0 z-40 w-60 max-w-[90vw] transition-transform lg:sticky lg:top-0 lg:h-screen lg:max-w-none lg:translate-x-0"
        [class.-translate-x-full]="!menuOpen()"
      >
        <aside
          class="flex h-full flex-col overflow-y-auto border-r border-mist bg-fog p-4 text-ink"
          [attr.aria-label]="'nav.main' | transloco"
        >
          <div class="space-y-6">
            <div class="flex items-center justify-between gap-3 px-2 pt-1">
              <a routerLink="/" class="flex items-center gap-3" (click)="menuOpen.set(false)">
                <span class="text-xl font-bold tracking-tight" data-testid="brand"
                  >Ledger<span class="text-accent">AI</span></span
                >
              </a>
              <button
                type="button"
                class="rounded-lg p-1.5 text-graphite hover:bg-mist lg:hidden"
                [attr.aria-label]="'nav.closeMenu' | transloco"
                (click)="menuOpen.set(false)"
              >
                <app-icon name="close" class="size-5" />
              </button>
            </div>

            @if (canNameCompany()) {
              <button
                type="button"
                class="-mt-4 flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-graphite hover:bg-mist hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
                (click)="menuOpen.set(false); naming.set(true)"
                data-testid="company-edit"
              >
                <span class="truncate" [title]="company.name() ?? ''" data-testid="company">{{
                  company.name() ?? ('company.unnamed' | transloco)
                }}</span>
                <app-icon name="pencil" class="size-3.5" />
                <span class="sr-only">{{ 'company.edit' | transloco }}</span>
              </button>
            } @else if (company.name(); as name) {
              <p
                class="-mt-4 truncate px-2 text-sm font-semibold text-graphite"
                [title]="name"
                data-testid="company"
              >
                {{ name }}
              </p>
            }

            <nav
              class="space-y-1.5 text-sm font-semibold"
              [attr.aria-label]="'nav.main' | transloco"
            >
              @for (item of visibleItems(); track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive
                  #active="routerLinkActive"
                  [routerLinkActiveOptions]="{ exact: item.exact }"
                  [attr.aria-current]="active.isActive ? 'page' : null"
                  class="flex min-h-11 items-center rounded-lg px-3 focus-visible:outline-2 focus-visible:outline-focus"
                  [class]="
                    active.isActive ? 'bg-pale text-azure-deep' : 'text-graphite hover:bg-mist'
                  "
                  (click)="menuOpen.set(false)"
                >
                  {{ item.labelKey | transloco }}
                </a>
              }
            </nav>
          </div>
        </aside>
      </div>

      <div class="min-w-0">
        <!-- Sticky under the small-screen header (61px tall), at the very top on large screens. -->
        <div
          class="sticky top-[61px] z-20 flex items-center gap-3 border-b border-mist bg-white px-4 py-2 sm:px-8 lg:top-0 lg:py-3"
        >
          @if (parentPath(); as parent) {
            <button
              type="button"
              class="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-graphite hover:bg-fog hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
              (click)="back(parent)"
              data-testid="back"
            >
              <app-icon name="chevronLeft" class="size-4" />
              {{ 'nav.back' | transloco }}
            </button>
          }
          <app-language-switcher class="ml-auto" />
          <div class="relative">
            <button
              type="button"
              class="flex min-h-11 items-center gap-2.5 rounded-full bg-fog py-1 pr-3 pl-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-focus"
              [attr.aria-label]="'user.menu' | transloco"
              [attr.aria-expanded]="userOpen()"
              (click)="userOpen.set(!userOpen())"
              data-testid="user-menu"
            >
              <span
                class="flex size-8 items-center justify-center rounded-full bg-azure text-white uppercase"
                aria-hidden="true"
                >{{ (auth.username() ?? '?').charAt(0) }}</span
              >
              <span data-testid="user-login">{{ auth.username() }}</span>
              <app-icon name="chevronDown" class="size-4" />
            </button>
            @if (userOpen()) {
              <button
                type="button"
                class="fixed inset-0 z-20 cursor-default"
                tabindex="-1"
                [attr.aria-label]="'common.close' | transloco"
                (click)="userOpen.set(false)"
              ></button>
              <div
                class="absolute top-13 right-0 z-30 w-64 rounded-xl border border-mist bg-white py-1.5 text-sm font-semibold shadow-lift"
              >
                <div class="border-b border-mist px-4 py-2.5">
                  <p class="truncate font-bold" data-testid="user-name">{{ auth.displayName() }}</p>
                  <p class="truncate text-xs text-graphite" data-testid="user-role">
                    @for (role of auth.appRoles(); track role; let last = $last) {
                      {{ 'roles.' + role | transloco }}{{ last ? '' : ', ' }}
                    } @empty {
                      {{ 'dashboard.noRoles' | transloco }}
                    }
                  </p>
                </div>
                <a class="flex min-h-11 items-center px-4 hover:bg-fog" [href]="accountUrl">{{
                  'user.profile' | transloco
                }}</a>
                <a
                  class="flex min-h-11 items-center px-4 hover:bg-fog"
                  [href]="accountUrl + '/account-security/signing-in'"
                  >{{ 'user.password' | transloco }}</a
                >
                <button
                  type="button"
                  class="min-h-11 w-full border-t border-mist px-4 text-left font-bold text-negative hover:bg-fog"
                  (click)="userOpen.set(false); leaving.set(true)"
                  data-testid="sign-out"
                >
                  {{ 'auth.logout' | transloco }}
                </button>
              </div>
            }
          </div>
        </div>
        <main class="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
          <div class="mx-auto max-w-6xl">
            <router-outlet />
          </div>
        </main>
      </div>
    </div>

    @if (naming()) {
      <app-company-name-dialog
        [name]="company.name()"
        [saving]="savingName()"
        (save)="nameCompany($event)"
        (closed)="naming.set(false)"
      />
    }

    @if (leaving()) {
      <app-confirm-dialog
        [title]="'auth.confirmLogout.title' | transloco"
        [message]="'auth.confirmLogout.message' | transloco"
        [confirmLabel]="'auth.logout' | transloco"
        [danger]="true"
        (confirmed)="auth.logout()"
        (dismissed)="leaving.set(false)"
      />
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly company = inject(CompanyService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  protected readonly menuOpen = signal(false);
  protected readonly userOpen = signal(false);
  protected readonly leaving = signal(false);
  protected readonly naming = signal(false);
  protected readonly savingName = signal(false);
  protected readonly canNameCompany = computed(() => hasRole(this.auth.appRoles(), 'admin'));
  /** Profile and password are managed by Keycloak's own account console. */
  protected readonly accountUrl = `${inject(AppConfigService).value.keycloak.issuer}/account`;

  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** On a page under a section (an entry, a new entry), the section it belongs to; null on a section itself. */
  protected readonly parentPath = computed(() => {
    const segments = this.path().split(/[?#]/)[0].split('/').filter(Boolean);
    return segments.length > 1 ? '/' + segments.slice(0, -1).join('/') : null;
  });

  /**
   * Back where the user came from, like the browser's button, when they came from inside the app;
   * opened from a link or a bookmark, there is no such page: the section is the way up.
   */
  protected back(parent: string): void {
    const state = this.location.getState() as { navigationId?: number } | null;
    if ((state?.navigationId ?? 1) > 1) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(parent);
    }
  }

  protected nameCompany(name: string): void {
    this.savingName.set(true);
    this.company
      .rename(name)
      .pipe(finalize(() => this.savingName.set(false)))
      .subscribe({
        next: () => {
          this.toasts.success(this.transloco.translate('company.saved'));
          this.naming.set(false);
        },
        // The failure is toasted by the interceptor; the dialog stays open so that nothing typed is lost.
        error: () => undefined,
      });
  }

  protected readonly items: readonly NavItem[] = [
    { path: '/', labelKey: 'nav.dashboard', icon: 'dashboard', exact: true },
    { path: '/accounts', labelKey: 'nav.accounts', icon: 'landmark', exact: false },
    { path: '/entries', labelKey: 'nav.entries', icon: 'book', exact: true },
    { path: '/balance', labelKey: 'nav.balance', icon: 'barChart', exact: true },
    { path: '/advisor', labelKey: 'nav.advisor', icon: 'sparkles', exact: true },
    { path: '/users', labelKey: 'nav.users', icon: 'users', exact: true, role: 'admin' },
  ];

  protected readonly visibleItems = computed(() =>
    this.items.filter((item) => !item.role || hasRole(this.auth.appRoles(), item.role)),
  );
}
