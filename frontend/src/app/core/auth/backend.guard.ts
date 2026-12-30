import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { HANDLE_ERRORS_LOCALLY } from '../api/api-error.interceptor';
import { HttpContext } from '@angular/common/http';
import { Me } from '../api/api-types';
import { CompanyService } from '../company/company.service';
import { AppConfigService } from '../config/app-config';

/**
 * Signing in with Keycloak proves who someone is; it does not mean the application can serve them. Before the
 * application opens, ask the API who this is: if it does not answer, show an "unavailable" page instead of an
 * empty shell where every section fails. This is a convenience for people: the API validates every token itself.
 */
export const backendGuard: CanActivateFn = () => {
  const http = inject(HttpClient);
  const router = inject(Router);
  const company = inject(CompanyService);
  const { apiBaseUrl } = inject(AppConfigService).value;
  return http
    .get<Me>(`${apiBaseUrl}/api/v1/me`, {
      context: new HttpContext().set(HANDLE_ERRORS_LOCALLY, true),
    })
    .pipe(
      map((me) => {
        company.remember(me);
        return true;
      }),
      catchError((error: unknown) => {
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        // 401 is handled by the auth interceptor path elsewhere; 403 means signed in without a company.
        if (status === 403) {
          return of(router.createUrlTree(['/no-company']));
        }
        return of(router.createUrlTree(['/unavailable']));
      }),
    );
};
