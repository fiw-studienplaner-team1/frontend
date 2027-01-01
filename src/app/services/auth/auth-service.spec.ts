import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../api.config';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from './auth-service';
import { CurrentUser } from './current-user';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Baut ein JWT im richtigen Format, das nach "expiresInMs" ablaeuft (Signatur ist egal)
function createToken(expiresInMs: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor((Date.now() + expiresInMs) / 1000) }));
  return `header.${payload}.signature`;
}

describe('AuthService', () => {
  let service: AuthService;
  let nextToken: string;
  const navigate = vi.fn();
  // liefert das Token, das der jeweilige Test vorher in nextToken gesetzt hat
  const post = vi.fn((_url: string, _body: unknown) => of({ token: nextToken }));

  beforeEach(() => {
    localStorage.clear();
    nextToken = 'test-token';
    navigate.mockReset();
    post.mockClear();
    navigate.mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        {
          provide: HttpClient,
          useValue: { post },
        },
        { provide: Router, useValue: { navigate } },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    // Echte Uhr wieder einschalten, damit andere Tests nicht beeinflusst werden
    vi.useRealTimers();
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

  it('sollte nach der Registrierung keine Sitzung speichern', () => {
    service.logoutReason.set('manual');

    service
      .register({
        username: 'Test Studentin',
        matriculationCycle: 'WISE',
        matriculationYear: 2025,
        studyMode: 'VOLLZEIT',
        email: 'neu@studyplanner.de',
        password: 'student123',
        passwordRepeat: 'student123',
      })
      .subscribe();

    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('token')).toBeNull();
    expect(service.logoutReason()).toBeNull();
  });

  it('sollte Token und Adresse an die Endpunkte zur E-Mail-Bestaetigung schicken', () => {
    service.verifyEmail('abc').subscribe();
    service.resendVerification('neu@studyplanner.de').subscribe();

    expect(post).toHaveBeenCalledWith(`${API_URL}/auth/verify-email`, { token: 'abc' });
    expect(post).toHaveBeenCalledWith(`${API_URL}/auth/resend-verification`, { email: 'neu@studyplanner.de' });
  });

  it('sollte das Passwort zur Einladung senden, ohne einzuloggen', () => {
    const request = { token: 'abc', password: 'geheim123', passwordRepeat: 'geheim123' };
    service.acceptInvitation(request).subscribe();

    expect(post).toHaveBeenCalledWith(`${API_URL}/auth/accept-invitation`, request);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('sollte beim manuellen Logout Token und Aktivitaet loeschen', () => {
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    service.logout('manual');

    expect(service.getToken()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('token')).toBeNull();
    expect(service.logoutReason()).toBe('manual');
  });

  it('sollte beim Logout Name und Rollen leeren', () => {
    const clear = vi.spyOn(TestBed.inject(CurrentUser), 'clear');

    service.logout('manual');

    expect(clear).toHaveBeenCalled();
  });

  it('sollte nach 30 Minuten ohne Aktivitaet automatisch abmelden', () => {
    vi.useFakeTimers();
    nextToken = createToken(8 * HOUR);
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    // 29 Minuten nichts tun: Sitzung gilt noch
    vi.advanceTimersByTime(29 * MINUTE);
    expect(service.isAuthenticated()).toBe(true);

    // 2 Minuten spaeter (31 Minuten): automatisch abgemeldet
    vi.advanceTimersByTime(2 * MINUTE);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.logoutReason()).toBe('expired');
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('sollte die 30 Minuten nach einer Aktivitaet neu zaehlen', () => {
    vi.useFakeTimers();
    nextToken = createToken(8 * HOUR);
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    // Nach 20 Minuten klickt die Userin: die Inaktivitaetszeit beginnt von vorn
    vi.advanceTimersByTime(20 * MINUTE);
    document.dispatchEvent(new Event('click'));

    // 40 Minuten nach dem Login, aber nur 20 Minuten nach dem Klick: noch eingeloggt
    vi.advanceTimersByTime(20 * MINUTE);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('sollte nach 8 Stunden auch bei Aktivitaet automatisch abmelden', () => {
    vi.useFakeTimers();
    nextToken = createToken(8 * HOUR);
    service.login({ email: 'test@example.com', password: 'secret' }).subscribe();

    // 7 Stunden 50 Minuten lang alle 10 Minuten klicken: die Inaktivitaets-Regel greift nie
    for (let i = 0; i < 47; i++) {
      vi.advanceTimersByTime(10 * MINUTE);
      document.dispatchEvent(new Event('click'));
    }
    expect(service.isAuthenticated()).toBe(true);

    // 11 Minuten spaeter ist das Token (8 Stunden) abgelaufen
    vi.advanceTimersByTime(11 * MINUTE);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.logoutReason()).toBe('expired');
  });
});