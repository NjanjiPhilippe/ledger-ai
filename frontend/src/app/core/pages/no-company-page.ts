import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../auth/auth.service';
import { AppIcon } from '../../shared/ui/icon';

/**
 * Shown to a signed-in user whose account has no company. Accounts are meant to be created with one, so this is a
 * safety net. The company is in the access token: once it is fixed, the user has to sign in again to get it.
 */
@Component({
  selector: 'app-no-company-page',
  imports: [TranslocoPipe, AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <app-icon name="alertTriangle" class="size-10 text-negative" />
      <h1 class="text-2xl font-bold tracking-tight">{{ 'noCompany.title' | transloco }}</h1>
      <p class="text-graphite" role="alert">{{ 'noCompany.message' | transloco }}</p>
      <button type="button" class="btn btn-primary" (click)="auth.logout()" data-testid="logout">
        {{ 'auth.logout' | transloco }}
      </button>
    </main>
  `,
})
export class NoCompanyPage {
  protected readonly auth = inject(AuthService);
}
