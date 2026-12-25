import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { translocoTesting } from '../testing/transloco';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { AppConfigService } from './core/config/app-config';

/** The real route tree: a guard tested alone cannot show that the page it redirects to is reachable. */
describe('routes', () => {
  const logout = vi.fn();

  async function openWhenApiAnswers(status: number) {
    logout.mockReset();
    TestBed.configureTestingModule({
      imports: [translocoTesting()],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isAuthenticated: signal(true), logout } },
        { provide: AppConfigService, useValue: { value: { apiBaseUrl: 'http://api' } } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    const opened = harness.navigateByUrl('/');
    const request = await vi.waitFor(() => http.expectOne('http://api/api/v1/me'));
    request.flush(null, { status, statusText: 'Refused' });
    await opened;
    http.verify(); // asked once: the page is not behind the guard that sent the user there
    return {
      url: TestBed.inject(Router).url,
      element: harness.fixture.nativeElement as HTMLElement,
    };
  }

  it('tells a user without a company, who can sign out', async () => {
    const { url, element } = await openWhenApiAnswers(403);

    expect(url).toBe('/no-company');
    expect(element.textContent).toContain('Your account is not attached to a company');
    (element.querySelector('[data-testid="logout"]') as HTMLButtonElement).click();
    expect(logout).toHaveBeenCalledOnce();
  });

  it('opens the unavailable page when the API fails', async () => {
    const { url } = await openWhenApiAnswers(503);
    expect(url).toBe('/unavailable');
  });
});
