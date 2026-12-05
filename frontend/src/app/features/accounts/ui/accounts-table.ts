import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ACCOUNT_TYPE_ICONS } from '../../../shared/ui/account-type-icons';
import { AppIcon, IconName } from '../../../shared/ui/icon';
import { RowMenu } from '../../../shared/ui/row-menu';
import { AccountResponse, AccountType } from '../../../core/api/api-types';

/** Presentation only: receives accounts, renders them, knows nothing about the API or the state. */
@Component({
  selector: 'app-accounts-table',
  imports: [TranslocoPipe, AppIcon, RowMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="rounded-2xl border border-mist bg-white shadow-card">
      <table class="min-w-full divide-y divide-mist text-sm">
        <thead class="text-left text-xs uppercase tracking-wider text-graphite">
          <tr>
            <th scope="col" class="px-4 py-2 font-medium">
              {{ 'accounts.columns.name' | transloco }}
            </th>
            <th scope="col" class="px-4 py-2 font-medium">
              {{ 'accounts.columns.type' | transloco }}
            </th>
            <th scope="col" class="px-4 py-2 font-medium">
              {{ 'accounts.columns.currency' | transloco }}
            </th>
            <th scope="col" class="px-4 py-2 font-medium">
              {{ 'accounts.columns.status' | transloco }}
            </th>
            @if (canEdit()) {
              <th scope="col" class="px-4 py-2 text-right font-medium">
                <span class="sr-only">{{ 'accounts.columns.actions' | transloco }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody class="divide-y divide-mist">
          @for (account of accounts(); track account.id) {
            <tr data-testid="account-row">
              <td class="px-4 py-2.5">
                <div class="flex items-center gap-3">
                  <span
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-fog text-graphite"
                  >
                    <app-icon [name]="iconOf(account.type)" class="size-4" />
                  </span>
                  <span class="font-medium">{{ account.name }}</span>
                </div>
              </td>
              <td class="px-4 py-2.5">{{ 'accountType.' + account.type | transloco }}</td>
              <td class="px-4 py-2.5 tabular-nums">{{ account.currencyCode }}</td>
              <td class="px-4 py-2.5">
                <span
                  class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
                  [class]="
                    account.active ? 'bg-positive-soft text-positive' : 'bg-fog text-graphite'
                  "
                >
                  <app-icon [name]="account.active ? 'checkCircle' : 'close'" class="size-3.5" />
                  {{
                    (account.active ? 'accounts.status.active' : 'accounts.status.inactive')
                      | transloco
                  }}
                </span>
              </td>
              @if (canEdit()) {
                <td class="px-4 py-2.5 text-right">
                  <app-row-menu
                    [label]="'common.actions' | transloco: { name: account.name }"
                    [actions]="[
                      { id: 'edit', label: ('accounts.edit' | transloco) },
                      {
                        id: 'toggle',
                        label:
                          ((account.active ? 'accounts.deactivate' : 'accounts.activate')
                          | transloco),
                        danger: account.active,
                      },
                    ]"
                    (chosen)="$event === 'edit' ? edit.emit(account) : toggleActive.emit(account)"
                  />
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AccountsTable {
  readonly accounts = input.required<readonly AccountResponse[]>();
  readonly canEdit = input(false);
  readonly edit = output<AccountResponse>();
  readonly toggleActive = output<AccountResponse>();

  protected iconOf(type: AccountType): IconName {
    return ACCOUNT_TYPE_ICONS[type];
  }
}
