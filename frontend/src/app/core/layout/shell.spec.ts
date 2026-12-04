import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { translocoTesting } from '../../../testing/transloco';
import { AuthService } from '../auth/auth.service';
import { AppConfigService } from '../config/app-config';
import { LanguageService } from '../i18n/language.service';
import { Shell } from './shell';

describe('Shell', () => {
  const logout = vi.fn();

  async function render(roles: string[] = ['viewer']) {
    logout.mockReset();
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Shell, translocoTesting()],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            displayName: signal('Vera Viewer'),
            username: signal('vera'),
            appRoles: signal(roles),
            logout,
          },
        },
        {
          provide: AppConfigService,
          useValue: { value: { keycloak: { issuer: 'http://kc/realms/ledgerai' } } },
        },
      ],
    });
    TestBed.inject(LanguageService).initialize();
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  const links = (element: HTMLElement) =>
    Array.from(element.querySelectorAll('aside nav a')).map((a) => a.textContent?.trim());

  const click = async (fixture: { whenStable(): Promise<unknown> }, el: Element, id: string) => {
    (el.querySelector(`[data-testid="${id}"]`) as HTMLElement).click();
    await fixture.whenStable();
  };

  it('shows the brand, the navigation and who is signed in', async () => {
    const { fixture, element } = await render();

    expect(element.querySelector('[data-testid="brand"]')?.textContent?.trim()).toBe('LedgerAI');
    expect(links(element)).toEqual([
      'Dashboard',
      'Accounts',
      'Journal entries',
      'Trial balance',
      'AI advisor',
    ]);
    expect(element.querySelector('[data-testid="user-login"]')?.textContent).toBe('vera');

    await click(fixture, element, 'user-menu');
    expect(element.querySelector('[data-testid="user-name"]')?.textContent?.trim()).toBe(
      'Vera Viewer',
    );
    expect(element.querySelector('[data-testid="user-role"]')?.textContent?.trim()).toBe('Viewer');
  });

  it('offers recording only to an accountant, and user management only to an administrator', async () => {
    const viewer = (await render(['viewer'])).element;
    expect(viewer.querySelector('[data-testid="sidebar-new-entry"]')).toBeNull();
    expect(links(viewer)).not.toContain('Users');
  });

  it('shows both to an administrator', async () => {
    const { element } = await render(['admin']);
    expect(element.querySelector('[data-testid="sidebar-new-entry"]')).not.toBeNull();
    expect(links(element)).toContain('Users');
  });

  it('opens and closes the menu on small screens', async () => {
    const { fixture, element } = await render();
    const sidebar = element.querySelector('#sidebar') as HTMLElement;
    const open = element.querySelector('header button') as HTMLButtonElement;

    expect(sidebar.classList).toContain('-translate-x-full');
    expect(open.getAttribute('aria-expanded')).toBe('false');

    open.click();
    await fixture.whenStable();
    expect(sidebar.classList).not.toContain('-translate-x-full');
    expect(open.getAttribute('aria-expanded')).toBe('true');

    (element.querySelector('aside nav a') as HTMLAnchorElement).click();
    await fixture.whenStable();
    expect(sidebar.classList).toContain('-translate-x-full');
  });

  it('signs the user out only once confirmed', async () => {
    const { fixture, element } = await render();

    await click(fixture, element, 'user-menu');
    await click(fixture, element, 'sign-out');
    await click(fixture, element, 'confirm-cancel');
    expect(logout).not.toHaveBeenCalled();

    await click(fixture, element, 'user-menu');
    await click(fixture, element, 'sign-out');
    await click(fixture, element, 'confirm-ok');
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('switches the whole interface to French from the language switcher', async () => {
    const { fixture, element } = await render();

    (element.querySelector('button[lang="fr"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(links(element)).toEqual([
      'Tableau de bord',
      'Comptes',
      'Écritures',
      'Balance',
      'Conseiller IA',
    ]);
    (element.querySelector('[data-testid="user-menu"]') as HTMLElement).click();
    await fixture.whenStable();
    expect(element.querySelector('[data-testid="user-role"]')?.textContent?.trim()).toBe('Lecteur');
    expect(element.querySelector('button[lang="fr"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('button[lang="en"]')?.getAttribute('aria-pressed')).toBe('false');
  });
});
