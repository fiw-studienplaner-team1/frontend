import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { SemesterOfStudy as SemesterOfStudyData } from '../../models/student';
import { StudentApi } from '../../services/student-api';
import { SemesterOfStudy } from './semester-of-study';

// Fake statt echter HTTP-Anfragen: Jeder Test legt fest, was die API liefert
class FakeStudentApi {
  semester$: Observable<SemesterOfStudyData> = of({ semesterOfStudy: 3, standardPeriod: 6 });
  getSemesterOfStudy() { return this.semester$; }
}

describe('SemesterOfStudy', () => {
  function setup(prepare?: (api: FakeStudentApi) => void) {
    const api = new FakeStudentApi();
    prepare?.(api);
    TestBed.configureTestingModule({
      imports: [SemesterOfStudy],
      providers: [{ provide: StudentApi, useValue: api }],
    });
    const fixture = TestBed.createComponent(SemesterOfStudy);
    fixture.detectChanges(); // ngOnInit
    return { fixture, text: () => fixture.nativeElement.textContent.trim() };
  }

  it('zeigt einen Ladehinweis, solange nichts geladen ist', () => {
    const { text } = setup((api) => { api.semester$ = NEVER; });
    expect(text()).toBe('Fachsemester wird geladen …');
  });

  it('zeigt nach dem Laden "Semester 3/6" und fuer Screenreader den ausgeschriebenen Text', () => {
    const { fixture } = setup();
    expect(fixture.nativeElement.querySelector('[aria-hidden="true"]').textContent.trim()).toBe('Semester 3/6');
    expect(fixture.nativeElement.querySelector('.pi-sr-only').textContent.trim())
      .toBe('3. Fachsemester von 6 Semestern Regelstudienzeit');
  });

  it('zeigt auch ein Fachsemester ueber der Regelstudienzeit', () => {
    const { text } = setup((api) => { api.semester$ = of({ semesterOfStudy: 8, standardPeriod: 6 }); });
    expect(text()).toContain('Semester 8/6');
  });

  it('zeigt eine Fehlermeldung, wenn das Laden scheitert', () => {
    const { text } = setup((api) => {
      api.semester$ = throwError(() => new HttpErrorResponse({ status: 500 }));
    });
    expect(text()).toBe('Dein Fachsemester konnte nicht geladen werden.');
  });

  it('zeigt nichts, wenn das Konto kein Studierendenprofil hat (404)', () => {
    const { text } = setup((api) => {
      api.semester$ = throwError(() => new HttpErrorResponse({ status: 404 }));
    });
    expect(text()).toBe('');
  });
});
