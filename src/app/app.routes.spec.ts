import { routes } from './app.routes';

describe('App routes', () => {
  it('sollte Login als oeffentliche Gast-Seite registrieren', () => {
    const login = routes.find((route) => route.path === 'login');

    expect(login).toBeTruthy();
    expect(login?.component).toBeTruthy();
    expect(login?.canActivate).toBeTruthy(); // guestGuard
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
      '',
      '**',
    ]);
  });

  it('sollte die leere Adresse im Layout zur Startseite (home) umleiten', () => {
    const layout = routes.find((route) => route.path === '');
    const emptyPath = layout?.children?.find((route) => route.path === '');

    expect(emptyPath?.redirectTo).toBe('home');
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
