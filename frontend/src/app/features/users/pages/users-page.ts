import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AppIcon } from '../../../shared/ui/icon';

/**
 * Users are created by an administrator, in Keycloak. The backend has no endpoint for it yet, so the page says so
 * instead of showing made-up users; it already explains what each role can do.
 */
@Component({
  selector: 'app-users-page',
  imports: [TranslocoPipe, AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <h1 class="text-3xl font-bold tracking-tight">{{ 'users.title' | transloco }}</h1>
        <button type="button" class="btn btn-primary" disabled aria-describedby="users-unavailable">
          <app-icon name="plus" class="size-4" />
          {{ 'users.new' | transloco }}
        </button>
      </header>

      <div
        id="users-unavailable"
        class="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-silver bg-white p-10 text-center text-graphite"
        data-testid="users-unavailable"
      >
        <app-icon name="users" class="size-8" />
        <p class="max-w-lg">{{ 'users.unavailable' | transloco }}</p>
      </div>

      <section class="rounded-2xl border border-mist bg-white p-5">
        <h2 class="mb-4 text-base font-bold">{{ 'users.rolesTitle' | transloco }}</h2>
        <ul class="grid grid-cols-1 gap-3 md:grid-cols-3">
          @for (role of roles; track role) {
            <li class="rounded-xl bg-fog p-4" data-testid="role">
              <p class="font-bold">{{ 'roles.' + role | transloco }}</p>
              <p class="mt-1.5 text-sm text-graphite">{{ 'users.can.' + role | transloco }}</p>
            </li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class UsersPage {
  protected readonly roles = ['viewer', 'accountant', 'admin'] as const;
}
