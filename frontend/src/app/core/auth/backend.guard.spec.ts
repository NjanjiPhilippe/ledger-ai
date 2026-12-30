import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { CompanyService } from '../company/company.service';
import { AppConfigService } from '../config/app-config';
import { backendGuard } from './backend.guard';

describe('backendGuard', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { createUrlTree: (c: string[]) => c.join('/') as unknown } },
        { provide: AppConfigService, useValue: { value: { apiBaseUrl: 'http://api' } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      backendGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;

  function answer(status: number): Promise<boolean | UrlTree> {
    const result = new Promise<boolean | UrlTree>((resolve) => run().subscribe(resolve));
    const request = http.expectOne('http://api/api/v1/me');
    if (status === 200) {
      request.flush({ userId: 'u', tenantId: 't', companyName: 'Acme' });
    } else {
      request.error(new ProgressEvent('error'), { status } as HttpErrorResponse);
    }
    return result;
  }

  it('lets the user in when the API answers', async () => {
    expect(await answer(200)).toBe(true);
    expect(TestBed.inject(CompanyService).name()).toBe('Acme');
  });

  it('shows the unavailable page when the API does not answer', async () => {
    expect(await answer(0)).toBe('/unavailable');
  });

  it('shows the unavailable page on a server error', async () => {
    expect(await answer(503)).toBe('/unavailable');
  });

  it('sends a signed-in user without a company to the page that says so', async () => {
    expect(await answer(403)).toBe('/no-company');
  });
});
