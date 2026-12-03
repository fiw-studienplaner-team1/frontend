import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Router } from '@angular/router';
import { authGuard, guestGuard } from './auth-guard';
import { AuthService } from './auth-service';

describe('authGuard', () => {
  const authMock = { hasValidSession: () => false };
  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => authGuard(...guardParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authMock },
        { provide: Router, useValue: { createUrlTree: (commands: unknown[]) => commands } },
      ],
    });
  });

  it('sollte eingeloggte Nutzer durchlassen', () => {
    authMock.hasValidSession = () => true;

    expect(executeGuard({} as never, {} as never)).toBe(true);
  });

  it('sollte ausgeloggte Nutzer zum Login schicken', () => {
    authMock.hasValidSession = () => false;

    expect(executeGuard({} as never, {} as never)).toEqual(['/login']);
  });

  it('sollte eingeloggte Besucher von der Login-Seite zur Startseite schicken', () => {
    authMock.hasValidSession = () => true;

    const executeGuestGuard: CanActivateFn = (...parameters) =>
      TestBed.runInInjectionContext(() => guestGuard(...parameters));

    expect(executeGuestGuard({} as never, {} as never)).toEqual(['/home']);
  });
});
