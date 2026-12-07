import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../auth/auth.service';
import { AppIcon } from '../../shared/ui/icon';

/** Shown instead of the application when the API cannot be reached: nothing to show, so nothing is opened. */
@Component({
  selector: 'app-unavailable-page',
  imports: [TranslocoPipe, AppIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <app-icon name="alertTriangle" class="size-10 text-negative" />
      <h1 class="text-2xl font-bold tracking-tight">{{ 'unavailable.title' | transloco }}</h1>
      <p class="text-graphite" role="alert">{{ 'unavailable.message' | transloco }}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <button type="button" class="btn btn-primary" (click)="retry()" data-testid="retry">
          <app-icon name="refresh" class="size-4" />
          {{ 'common.retry' | transloco }}
        </button>
        <button type="button" class="btn btn-neutral" (click)="auth.logout()">
          {{ 'auth.logout' | transloco }}
        </button>
      </div>
    </main>
  `,
})
export class UnavailablePage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected retry(): void {
    void this.router.navigateByUrl('/');
  }
}
