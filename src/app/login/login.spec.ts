import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import { Login } from './login';
import { AuthService } from '../services/auth/auth-service';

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
    register: () => of({ token: 'token' }),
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
});
