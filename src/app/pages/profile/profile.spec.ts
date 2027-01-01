import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Role, User } from '../../models/user';
import { NEVER } from 'rxjs';
import { CurrentUser } from '../../services/auth/current-user';
import { StudentApi } from '../../services/student-api';
import { Profile } from './profile';

describe('Profile', () => {
  // Oeffnet die Profilseite mit diesem Konto
  function openProfile(user: User | null): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        { provide: CurrentUser, useValue: { user: signal(user) } },
        // Das Fachsemester im Studentinnen-Abschnitt laedt selbst. NEVER: Hier geht es nur um die Abschnitte
        { provide: StudentApi, useValue: { getSemesterOfStudy: () => NEVER } },
      ],
    });
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it.each<[Role[], string[]]>([
    [['STUDENT'], ['app-user-info', 'app-student-profile']],
    [['LECTURER'], ['app-user-info', 'app-lecturer-profile']],
    [['ADMIN'], ['app-user-info']],
    [['STUDENT', 'LECTURER'], ['app-user-info', 'app-student-profile', 'app-lecturer-profile']],
  ])('sollte mit %j die Abschnitte %j zeigen', (roles, sections) => {
    const page = openProfile({ username: 'Test', roles });

    const shown = page.querySelectorAll('app-user-info, app-student-profile, app-lecturer-profile');
    expect(Array.from(shown).map((section) => section.localName)).toEqual(sections);
    expect(page.textContent).toContain('Diese Seite folgt bald.');
  });

  it('sollte ohne geladenes Konto nur Titel und Hinweis zeigen', () => {
    const page = openProfile(null);

    expect(page.querySelector('h1')!.textContent).toBe('Mein Profil');
    expect(page.querySelector('app-user-info')).toBeNull();
  });
});
