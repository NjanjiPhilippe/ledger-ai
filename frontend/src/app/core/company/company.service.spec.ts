import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '../config/app-config';
import { CompanyService } from './company.service';

describe('CompanyService', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { value: { apiBaseUrl: 'http://api' } } },
      ],
    });
    const service = TestBed.inject(CompanyService);
    service.remember({ userId: 'u', tenantId: 't', companyName: 'Acme' });
    return { service, http: TestBed.inject(HttpTestingController) };
  }

  it('shows the new name once the API has saved it', () => {
    const { service, http } = setup();

    service.rename('Acme SARL').subscribe();
    expect(service.name()).toBe('Acme');

    const request = http.expectOne('http://api/api/v1/company');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Acme SARL' });
    request.flush({ id: 't', name: 'Acme SARL' });
    expect(service.name()).toBe('Acme SARL');
  });

  it('keeps the old name when the API refuses', () => {
    const { service, http } = setup();

    service.rename('Other').subscribe({ error: () => undefined });
    http
      .expectOne('http://api/api/v1/company')
      .flush(null, { status: 403, statusText: 'Forbidden' });

    expect(service.name()).toBe('Acme');
  });
});
