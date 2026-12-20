import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, delay, of, throwError } from 'rxjs';
import { Role, User } from '../../models/user';
import { routes } from '../../app.routes';
import { UserApi } from '../user-api';
import { AuthService } from './auth-service';

// Prueft die Weiterleitung mit den echten Routen. Nur Anmeldung und Backend sind nachgestellt.
describe('startPageGuard', () => {
  let response: Observable<User>; // Antwort von GET /users/me, legt jeder Test selbst fest
  let requests: number;

  beforeEach(() => {
    requests = 0;
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: UserApi, useValue: { getCurrentUser: () => (requests++, response) } },
        { provide: AuthService, useValue: { hasValidSession: () => true } },
      ],
    });
  });

  function userWith(...roles: Role[]): User {
    return { username: 'Test', roles };
  }

  it.each<[Role[], string]>([
    [['STUDENT'], '/home'],
    [['LECTURER'], '/statistics'],
    [['ADMIN'], '/manage-modules'],
    [['ADMIN', 'LECTURER'], '/statistics'],
  ])('sollte mit %j von / nach %s leiten', async (roles, startPage) => {
    response = of(userWith(...roles));

    await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe(startPage);
  });

  it('sollte Angemeldete auch von /login zur Startseite leiten', async () => {
    response = of(userWith('ADMIN'));

    await RouterTestingHarness.create('/login');

    expect(TestBed.inject(Router).url).toBe('/manage-modules');
  });

  it('sollte warten, bis die Rollen geladen sind', async () => {
    response = of(userWith('LECTURER')).pipe(delay(20));

    await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe('/statistics');
  });

  it('sollte nach einem Ladefehler ueber "Erneut versuchen" zur Startseite leiten', async () => {
    response = throwError(() => new Error('Server nicht erreichbar'));
    const harness = await RouterTestingHarness.create('/');
    const router = TestBed.inject(Router);
    expect(router.url).toBe('/');
    expect(requests).toBe(1);

    response = of(userWith('STUDENT'));
    const retry = harness.fixture.nativeElement.querySelector('[role="alert"] button');
    retry.click();
    await harness.fixture.whenStable();

    expect(router.url).toBe('/home');
  });
});
