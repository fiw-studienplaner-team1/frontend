import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { AppLayout } from './app-layout';
import { LoadStatus } from '../../models/load-status';
import { AuthService } from '../../services/auth/auth-service';
import { CurrentUser } from '../../services/auth/current-user';

describe('AppLayout', () => {
  let component: AppLayout;
  let fixture: ComponentFixture<AppLayout>;
  const status = signal<LoadStatus>('ok');
  const load = vi.fn();
  const loadIfNeeded = vi.fn();

  beforeEach(async () => {
    status.set('ok');
    load.mockReset();
    loadIfNeeded.mockReset();
    await TestBed.configureTestingModule({
      imports: [AppLayout],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { logout: () => undefined },
        },
        { provide: CurrentUser, useValue: { user: signal(null), status, load, loadIfNeeded } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sollte Navbar, Header und Router-Outlet darstellen', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-navbar')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-header')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
  });

  it('sollte beim Aufbau Name und Rollen laden', () => {
    expect(loadIfNeeded).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('sollte bei einem Fehler eine Meldung zeigen und erneut laden koennen', async () => {
    status.set('error');
    await fixture.whenStable();

    const alert: HTMLElement = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('Deine Rollen konnten nicht geladen werden.');

    alert.querySelector('button')!.click();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
