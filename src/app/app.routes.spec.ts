import { routes } from './app.routes';

describe('App routes', () => {
  it('sollte Login als oeffentliche Gast-Seite registrieren', () => {
    const login = routes.find((route) => route.path === 'login');

    expect(login).toBeTruthy();
    expect(login?.component).toBeTruthy();
  });

  it('sollte geschuetzte Seiten unter dem Layout buendeln', () => {
    const layout = routes.find((route) => route.path === '');

    expect(layout?.canActivate).toBeTruthy();
    expect(layout?.children?.map((route) => route.path)).toEqual([
      'home',
      'module',
      'module/:id',
      'module/:id/:slug',
      'moduleplanner',
      '',
    ]);
  });

  it('sollte unbekannte Pfade zur geschuetzten Start-Route umleiten', () => {
    const wildcard = routes.find((route) => route.path === '**');

    expect(wildcard?.redirectTo).toBe('');
  });
});
