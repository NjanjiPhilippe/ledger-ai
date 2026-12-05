import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { AppIcon, IconName } from '../../shared/ui/icon';
import { AuthService } from '../auth/auth.service';
import { hasRole, Role } from '../auth/roles';
import { AppConfigService } from '../config/app-config';
import { LanguageSwitcher } from '../i18n/language-switcher';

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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header
        class="sticky top-0 z-30 flex items-center gap-3 border-b border-mist bg-white px-4 py-3 lg:hidden"
      >
        <button
          type="button"
          class="rounded-lg p-2 text-ink hover:bg-fog focus-visible:outline-2 focus-visible:outline-sky"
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
          class="flex h-full flex-col justify-between overflow-y-auto bg-navy p-4 text-white"
          [attr.aria-label]="'nav.main' | transloco"
        >
          <div class="space-y-8">
            <div class="flex items-center justify-between gap-3 px-2 pt-1">
              <a routerLink="/" class="flex items-center gap-3" (click)="menuOpen.set(false)">
                <span class="h-7 w-3.5 rounded bg-accent" aria-hidden="true"></span>
                <span class="text-xl font-bold tracking-tight" data-testid="brand">{{
                  'app.name' | transloco
                }}</span>
              </a>
              <button
                type="button"
                class="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden"
                [attr.aria-label]="'nav.closeMenu' | transloco"
                (click)="menuOpen.set(false)"
              >
                <app-icon name="close" class="size-5" />
              </button>
            </div>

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
                  class="flex min-h-11 items-center gap-3 rounded-xl px-3.5 focus-visible:outline-2 focus-visible:outline-sky"
                  [class]="
                    active.isActive ? 'bg-azure text-white' : 'text-[#c5d3ee] hover:bg-white/10'
                  "
                  (click)="menuOpen.set(false)"
                >
                  <app-icon [name]="item.icon" class="size-[18px]" />
                  <span class="flex-1">{{ item.labelKey | transloco }}</span>
                </a>
              }
            </nav>
            @if (canRecord()) {
              <a
                routerLink="/entries/new"
                class="btn btn-soft w-full"
                (click)="menuOpen.set(false)"
                data-testid="sidebar-new-entry"
              >
                <app-icon name="plus" class="size-4" />
                {{ 'nav.newEntry' | transloco }}
              </a>
            }
          </div>

          <div class="rounded-xl bg-white p-2 text-ink">
            <app-language-switcher />
          </div>
        </aside>
      </div>

      <div class="min-w-0">
        <div class="flex justify-end border-b border-mist bg-white px-4 py-2 sm:px-8 lg:py-3">
          <div class="relative">
            <button
              type="button"
              class="flex min-h-11 items-center gap-2.5 rounded-full bg-fog py-1 pr-3 pl-1.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-sky"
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
  protected readonly menuOpen = signal(false);
  protected readonly userOpen = signal(false);
  protected readonly leaving = signal(false);
  protected readonly canRecord = computed(() => hasRole(this.auth.appRoles(), 'accountant'));
  /** Profile and password are managed by Keycloak's own account console. */
  protected readonly accountUrl = `${inject(AppConfigService).value.keycloak.issuer}/account`;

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
