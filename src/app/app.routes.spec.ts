import { routes } from './app.routes';
import { Home } from './pages/home/home';
import { ManageModules } from './pages/manage-modules/manage-modules';
import { NoAccess } from './pages/no-access/no-access';
import { Profile } from './pages/profile/profile';
import { Statistics } from './pages/statistics/statistics';
import { VerifyEmail } from './pages/verify-email/verify-email';
import { startPageGuard } from './services/auth/start-page-guard';

describe('App routes', () => {
  it('sollte Login als oeffentliche Gast-Seite registrieren', () => {
    const login = routes.find((route) => route.path === 'login');

    expect(login).toBeTruthy();
    expect(login?.loadComponent).toBeTruthy();
    expect(login?.canActivate).toBeTruthy(); // guestGuard
  });

  it('sollte die Bestaetigungsseite ohne Login erreichbar machen', async () => {
    const verifyEmail = routes.find((route) => route.path === 'verify-email');

    expect(await verifyEmail?.loadComponent?.()).toBe(VerifyEmail);
    expect(verifyEmail?.canActivate).toBeUndefined();
  });

  it('sollte geschuetzte Seiten unter dem Layout buendeln', () => {
    const layout = routes.find((route) => route.path === '');

    expect(layout?.canActivate).toBeTruthy(); // authGuard
    expect(layout?.children?.map((route) => route.path)).toEqual([
      'home',
      'module',
      'module-planner',
      'module/:id',
      'module/:id/:slug',
      'exam-attempts',
      'statistics',
      'manage-modules',
      'profile',
      'no-access',
      '',
      '**',
    ]);
  });

  it.each([
    ['home', Home], // auch die Startseite lazy, sonst ist das Start-Bundle zu gross
    ['statistics', Statistics],
    ['manage-modules', ManageModules],
    ['profile', Profile],
    ['no-access', NoAccess],
  ])('sollte unter /%s die passende Seite laden', async (path, page) => {
    const children = routes.find((route) => route.path === '')?.children ?? [];

    expect(await children.find((route) => route.path === path)?.loadComponent?.()).toBe(page);
  });

  it.each(['home', 'exam-attempts', 'statistics', 'manage-modules'])(
    'sollte /%s nur mit passender Rolle oeffnen (roleGuard)',
    (path) => {
      const children = routes.find((route) => route.path === '')?.children ?? [];

      expect(children.find((route) => route.path === path)?.canActivate).toHaveLength(1);
    }
  );

  it('sollte die leere Adresse im Layout ueber den startPageGuard umleiten', () => {
    const layout = routes.find((route) => route.path === '');
    const emptyPath = layout?.children?.find((route) => route.path === '');

    expect(emptyPath?.canActivate).toEqual([startPageGuard]);
    expect(emptyPath?.pathMatch).toBe('full');
  });

  it('sollte unbekannte Pfade im Layout auf die NotFound-Seite leiten (als letzte Route)', () => {
    const children = routes.find((route) => route.path === '')?.children ?? [];
    const wildcard = children[children.length - 1];

    expect(wildcard.path).toBe('**');
    expect(wildcard.loadComponent).toBeTruthy();
  });

  it('sollte ausserhalb des Layouts keine Wildcard-Route haben', () => {
    expect(routes.find((route) => route.path === '**')).toBeUndefined();
  });
});
