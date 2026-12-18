import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PagedAccounts, PagedJournalEntries, TrialBalance } from '../../../core/api/api-types';
import { AppConfigService } from '../../../core/config/app-config';
import { Period } from '../../../shared/period/period';

/** The only place of the dashboard feature that knows about HTTP. */
@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);

  private url(path: string): string {
    return `${this.config.value.apiBaseUrl}/api/v1${path}`;
  }

  /** The postings within the period; with `to` alone, the position at that instant. */
  trialBalance(period: Period = {}): Observable<TrialBalance> {
    let params = new HttpParams();
    if (period.from) {
      params = params.set('from', period.from);
    }
    if (period.to) {
      params = params.set('to', period.to);
    }
    return this.http.get<TrialBalance>(this.url('/reports/trial-balance'), { params });
  }

  recentEntries(size: number): Observable<PagedJournalEntries> {
    return this.http.get<PagedJournalEntries>(this.url('/journal-entries'), {
      params: new HttpParams().set('page', 0).set('size', size),
    });
  }

  /** The latest drafts; the page total says how many there are in all. */
  draftEntries(size: number): Observable<PagedJournalEntries> {
    return this.http.get<PagedJournalEntries>(this.url('/journal-entries'), {
      params: new HttpParams().set('page', 0).set('size', size).set('status', 'DRAFT'),
    });
  }

  accounts(size: number): Observable<PagedAccounts> {
    return this.http.get<PagedAccounts>(this.url('/accounts'), {
      params: new HttpParams().set('page', 0).set('size', size),
    });
  }
}
