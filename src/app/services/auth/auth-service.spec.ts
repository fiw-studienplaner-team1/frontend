import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from './auth-service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        {
          provide: HttpClient,
          useValue: {
            post: (_url: string, _body: unknown) => of({ token: 'test-token' }),
          },
        },
        {
          provide: Router,
          useValue: { navigate: (_commands: unknown[]) => Promise.resolve(true) },
        },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('sollte einen Login speichern und den Service als authentifiziert markieren', () => {
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    expect(service.getToken()).toBe('test-token');
    expect(service.isAuthenticated()).toBe(true);
    expect(localStorage.getItem('token')).toBe('test-token');
  });

  it('sollte beim manuellen Logout Token und Aktivitaet loeschen', () => {
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    service.logout('manual');

    expect(service.getToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('token')).toBeNull();
    expect(service.logoutReason()).toBe('manual');
  });
});
