import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';
import { AuthService } from '../../services/auth/auth-service';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  const authMock = { logout: (_reason: 'manual' | 'expired') => undefined };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([]), { provide: AuthService, useValue: authMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    authMock.logout = (_reason: 'manual' | 'expired') => undefined;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sollte ueber das Logo zur Startseite fuehren', () => {
    const logo = (fixture.nativeElement as HTMLElement).querySelector('.header-brand')!;

    expect(logo.getAttribute('href')).toBe('/'); // '/' leitet jede Rolle auf ihre eigene Startseite (startPageGuard)
    expect(logo.getAttribute('aria-label')).toBe('planIT FIW, zur Startseite');
    expect(logo.textContent!.trim()).toBe('planIT FIW');
  });

  it('sollte ueber das Personen-Symbol zu Mein Profil fuehren', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a[aria-label="Mein Profil"]')!;

    expect(link.getAttribute('href')).toBe('/profile');
  });

  it('sollte beim Abmelden den manuellen Logout ausloesen', () => {
    let reason: 'manual' | 'expired' | undefined;
    authMock.logout = (value) => { reason = value; };

    component.logout();

    expect(reason).toBe('manual');
  });
});
