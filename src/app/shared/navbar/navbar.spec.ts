import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role, User } from '../../models/user';
import { CurrentUser } from '../../services/auth/current-user';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;
  const user = signal<User | null>(null);

  beforeEach(() => {
    user.set(null);
    TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: CurrentUser, useValue: { user } },
      ],
    });
    fixture = TestBed.createComponent(Navbar);
  });

  // Meldet ein Konto mit diesen Rollen an und liest die Navigation als { Ueberschrift: Links }
  async function menuFor(...roles: Role[]): Promise<Record<string, (string | null)[]>> {
    user.set({ username: 'Test', roles });
    await fixture.whenStable();
    return readMenu();
  }

  function readMenu(): Record<string, (string | null)[]> {
    const menu: Record<string, (string | null)[]> = {};
    (fixture.nativeElement as HTMLElement).querySelectorAll('h2').forEach((title) => {
      const links = title.nextElementSibling!.querySelectorAll('a');
      menu[title.textContent!.trim()] = Array.from(links).map((link) => link.getAttribute('href'));
    });
    return menu;
  }

  it('sollte ueber das Logo zur Startseite fuehren', async () => {
    await fixture.whenStable();
    const logo = (fixture.nativeElement as HTMLElement).querySelector('.menu-brand')!;

    expect(logo.getAttribute('href')).toBe('/'); // '/' leitet jede Rolle auf ihre eigene Startseite (startPageGuard)
    expect(logo.getAttribute('aria-label')).toBe('planIT FIW, zur Startseite');
  });

  it('sollte fuer Studentinnen den Abschnitt Studium zeigen', async () => {
    expect(await menuFor('STUDENT')).toEqual({
      Studium: ['/home', '/module-planner', '/module', '/exam-attempts'],
    });
    expect(fixture.nativeElement.textContent).toContain('Home');
    expect(fixture.nativeElement.textContent).toContain('Prüfungsversuche');
  });

  it('sollte fuer Lehrende den Abschnitt Lehre zeigen', async () => {
    expect(await menuFor('LECTURER')).toEqual({ Lehre: ['/statistics', '/module-planner', '/module'] });
    expect(fixture.nativeElement.textContent).toContain('Statistiken');
  });

  it('sollte fuer Admins die Abschnitte Lehre und Verwaltung zeigen', async () => {
    expect(await menuFor('ADMIN')).toEqual({
      Lehre: ['/module-planner', '/module'],
      Verwaltung: ['/manage-modules', '/manage-users'],
    });
    expect(fixture.nativeElement.textContent).toContain('Module verwalten');
    expect(fixture.nativeElement.textContent).toContain('Benutzer & Rollen');
  });

  it('sollte bei zwei Rollen beide Abschnitte und gemeinsame Menuepunkte nur einmal zeigen', async () => {
    expect(await menuFor('LECTURER', 'ADMIN')).toEqual({
      Lehre: ['/statistics', '/module-planner', '/module'],
      Verwaltung: ['/manage-modules', '/manage-users'],
    });
  });

  it('sollte leere Abschnitte weglassen', async () => {
    expect(await menuFor('STUDENT', 'ADMIN')).toEqual({
      Studium: ['/home', '/module-planner', '/module', '/exam-attempts'],
      Verwaltung: ['/manage-modules', '/manage-users'],
    });
  });

  it('sollte ohne geladene Rollen keine Menuepunkte zeigen', async () => {
    await menuFor('ADMIN');

    user.set(null);
    await fixture.whenStable();

    expect(readMenu()).toEqual({});
  });

  it('sollte nach einem Kontowechsel die Navigation des neuen Kontos zeigen', async () => {
    await menuFor('ADMIN');

    expect(Object.keys(await menuFor('STUDENT'))).toEqual(['Studium']);
  });

  it('markiert nur die aktuelle Seite', async () => {
    await menuFor('STUDENT');
    await TestBed.inject(Router).navigateByUrl('/module-planner');
    await fixture.whenStable();
    fixture.detectChanges();

    const current = (fixture.nativeElement as HTMLElement).querySelectorAll('a[aria-current=page]');
    expect(Array.from(current).map((link) => link.getAttribute('href'))).toEqual(['/module-planner']);
  });
});
