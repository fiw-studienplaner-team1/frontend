import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Login } from './login';
import { AuthService } from '../../services/auth/auth-service';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  const authMock: {
    logoutReason: () => 'manual' | 'expired' | null;
    login: (request: unknown) => Observable<unknown>;
    register: (request: unknown) => Observable<unknown>;
  } = {
    logoutReason: () => null,
    login: () => of({ token: 'token' }),
    register: () => of(undefined),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sollte zwischen Login und Registrierung wechseln', () => {
    component.switchMode('register');
    expect(component.mode()).toBe('register');

    component.switchMode('login');
    expect(component.mode()).toBe('login');
  });

  it('sollte ungueltige Login-Eingaben nicht senden', () => {
    let sent = false;
    authMock.login = () => {
      sent = true;
      return of({ token: 'token' });
    };

    component.onLogin();

    expect(sent).toBe(false);
    expect(component.loginForm.controls.email.touched).toBe(true);
  });

  it('sollte nach erfolgreichem Login eine Meldung zeigen und zur Startseite navigieren', () => {
    authMock.login = () => of({ token: 'token' });
    const snackBar = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.loginForm.setValue({ email: 'test@studyplanner.de', password: 'test1234' });

    component.onLogin();

    expect(snackBar).toHaveBeenCalledWith(
      'Du hast dich erfolgreich eingeloggt.',
      'OK',
      SNACK_BAR_CONFIG,
    );
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('sollte nach der Registrierung auf das Postfach hinweisen statt einzuloggen', () => {
    authMock.register = () => of(undefined);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.switchMode('register');
    component.registerForm.setValue({
      username: 'Test Studentin',
      semester: { label: 'WiSe 2025/26', cycle: 'WISE', year: 2025 },
      studyMode: 'VOLLZEIT',
      email: 'neu@studyplanner.de',
      password: 'student123',
      passwordRepeat: 'student123',
    });

    component.onRegister();

    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Prüfe dein Postfach');
    expect(page.textContent).toContain('neu@studyplanner.de');
    expect(page.querySelector<HTMLButtonElement>('app-resend-verification button')!.disabled).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(component.registerForm.value.password).toBe('');

    // Zurueck zum Login: Adresse ist schon eingetragen
    component.switchMode('login');
    expect(component.loginForm.value.email).toBe('neu@studyplanner.de');
  });

  it.each([
    [403, 'noch nicht bestätigt', true],
    [401, 'Ungültige Zugangsdaten.', false],
  ])('sollte bei Status %i den Grund zeigen und erneutes Senden nur bei 403 anbieten', (status, text, canResend) => {
    authMock.login = () => throwError(() => new HttpErrorResponse({ status }));
    component.loginForm.setValue({ email: 'neu@studyplanner.de', password: 'student123' });

    component.onLogin();
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain(text);
    expect(page.querySelector('app-resend-verification') !== null).toBe(canResend);
  });

  it('sollte ohne Studienform nicht registrieren und die Fehlermeldung zeigen', () => {
    const register = vi.fn(() => of(undefined));
    authMock.register = register;
    component.switchMode('register');
    component.registerForm.patchValue({
      username: 'Test Studentin',
      semester: { label: 'WiSe 2025/26', cycle: 'WISE', year: 2025 },
      email: 'neu@studyplanner.de',
      password: 'student123',
      passwordRepeat: 'student123',
    });

    component.onRegister();
    fixture.detectChanges();

    expect(component.registerForm.invalid).toBe(true);
    expect(register).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Bitte wähle Vollzeit oder Teilzeit.');
  });

  it('sollte die gewaehlte Studienform mitschicken', () => {
    const register = vi.fn(() => of(undefined));
    authMock.register = register;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.registerForm.setValue({
      username: 'Test Studentin',
      semester: { label: 'WiSe 2025/26', cycle: 'WISE', year: 2025 },
      studyMode: 'TEILZEIT',
      email: 'neu@studyplanner.de',
      password: 'student123',
      passwordRepeat: 'student123',
    });

    component.onRegister();

    expect(register).toHaveBeenCalledWith(expect.objectContaining({ studyMode: 'TEILZEIT' }));
  });
});