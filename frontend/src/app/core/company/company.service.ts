import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { CompanyResponse, Me, NameCompanyRequest } from '../api/api-types';
import { AppConfigService } from '../config/app-config';

/** The signed-in user's company. The API takes it from the access token, so nothing here says which one it is. */
@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);
  private readonly current = signal<string | null>(null);

  /** Null until an administrator has named the company. */
  readonly name = this.current.asReadonly();

  /** Takes the name from the answer the application already waits for before it opens. */
  remember(me: Me): void {
    this.current.set(me.companyName);
  }

  rename(name: string): Observable<CompanyResponse> {
    const request: NameCompanyRequest = { name };
    return this.http
      .put<CompanyResponse>(`${this.config.value.apiBaseUrl}/api/v1/company`, request)
      .pipe(tap((company) => this.current.set(company.name)));
  }
}
