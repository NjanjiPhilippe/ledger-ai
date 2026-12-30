import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth/auth.guard';
import { backendGuard } from './core/auth/backend.guard';
import { Shell } from './core/layout/shell';

export const routes: Routes = [
  {
    path: 'unavailable',
    loadComponent: () => import('./core/pages/unavailable-page').then((m) => m.UnavailablePage),
  },
  {
    // Outside the shell: its guard is what sends people here, so inside it would redirect forever.
    path: 'no-company',
    loadComponent: () => import('./core/pages/no-company-page').then((m) => m.NoCompanyPage),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard, backendGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'accounts',
        loadComponent: () =>
          import('./features/accounts/pages/accounts-page').then((m) => m.AccountsPage),
      },
      {
        path: 'entries',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/entries/pages/entries-page').then((m) => m.EntriesPage),
      },
      {
        path: 'entries/new',
        canActivate: [roleGuard('accountant')],
        loadComponent: () =>
          import('./features/entries/pages/new-entry-page').then((m) => m.NewEntryPage),
      },
      {
        path: 'entries/:id',
        loadComponent: () =>
          import('./features/entries/pages/entry-detail-page').then((m) => m.EntryDetailPage),
      },
      {
        path: 'balance',
        loadComponent: () =>
          import('./features/balance/pages/balance-page').then((m) => m.BalancePage),
      },
      {
        path: 'advisor',
        loadComponent: () =>
          import('./features/advisor/pages/advisor-page').then((m) => m.AdvisorPage),
      },
      {
        path: 'users',
        canActivate: [roleGuard('admin')],
        loadComponent: () => import('./features/users/pages/users-page').then((m) => m.UsersPage),
      },
      {
        path: 'forbidden',
        loadComponent: () => import('./core/pages/forbidden-page').then((m) => m.ForbiddenPage),
      },
      {
        path: '**',
        loadComponent: () => import('./core/pages/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
