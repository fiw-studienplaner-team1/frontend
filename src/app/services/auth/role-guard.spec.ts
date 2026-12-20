import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, delay, of, throwError } from 'rxjs';
import { Role, User } from '../../models/user';
import { routes } from '../../app.routes';
import { UserApi } from '../user-api';
import { AuthService } from './auth-service';

// Prueft den Zugriff mit den echten Routen. Nur Anmeldung und Backend sind nachgestellt.
describe('roleGuard', () => {
  let response: Observable<User>; // Antwort von GET /users/me
  let loggedIn: boolean;

  beforeEach(() => {
    loggedIn = true;
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: UserApi, useValue: { getCurrentUser: () => response } },
        {
          provide: AuthService,
          useValue: { hasValidSession: () => loggedIn, logoutReason: () => null },
        },
      ],
    });
  });

  // Oeffnet die Adresse direkt, wie nach dem Neuladen, und liefert die Adresse, auf der man landet
  async function open(url: string, ...roles: Role[]): Promise<string> {
    response = of({ username: 'Test', roles }).pipe(delay(10)); // Rollen kommen erst spaeter an
    await RouterTestingHarness.create(url);
    return TestBed.inject(Router).url;
  }

  it.each<[string, Role]>([
    ['/home', 'STUDENT'],
    ['/statistics', 'LECTURER'],
    ['/manage-modules', 'ADMIN'],
  ])('sollte %s mit der Rolle %s oeffnen', async (url, role) => {
    expect(await open(url, role)).toBe(url);
  });

  it.each<[string, Role[]]>([
    ['/home', ['LECTURER', 'ADMIN']],
    ['/statistics', ['STUDENT']],
    ['/statistics', ['ADMIN']],
    ['/manage-modules', ['STUDENT']],
    ['/manage-modules', ['LECTURER']],
  ])('sollte bei %s mit %j "Kein Zugriff" zeigen', async (url, roles) => {
    expect(await open(url, ...roles)).toBe('/no-access');
  });

  it.each(['/statistics', '/manage-modules'])('sollte %s mit zwei Rollen oeffnen', async (url) => {
    expect(await open(url, 'LECTURER', 'ADMIN')).toBe(url);
  });

  it.each<Role>(['STUDENT', 'LECTURER', 'ADMIN'])('sollte /profile mit %s oeffnen', async (role) => {
    expect(await open('/profile', role)).toBe('/profile');
  });

  it('sollte ohne Anmeldung zur Anmeldeseite leiten', async () => {
    loggedIn = false;

    expect(await open('/manage-modules', 'ADMIN')).toBe('/login');
  });

  it('sollte bei einem Ladefehler nicht "Kein Zugriff", sondern die Fehlermeldung zeigen', async () => {
    response = throwError(() => new Error('Server nicht erreichbar'));

    const harness = await RouterTestingHarness.create('/manage-modules');

    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
  });
});
