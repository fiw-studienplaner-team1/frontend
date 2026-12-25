import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Dashboard } from './dashboard';
import { User } from '../../models/user';
import { Module } from '../../models/module';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { SemesterPlan, SemesterPlanType } from '../../models/semester-plan';
import { API_URL } from '../../services/api.config';

// Die vier Anfragen, die das Dashboard beim Oeffnen stellt
const USER_URL = `${API_URL}/users/me`;
const MODULES_URL = `${API_URL}/modules`;
const OVERVIEWS_URL = `${API_URL}/exam-attempts/by-module`;
const PLANS_URL = `${API_URL}/semesterplans`;

// ---------- Testdaten ----------

// Angemeldete Studentin (wie GET /users/me sie liefert, mit Rollen seit PR #46)
const LEA: User = { username: 'Lea', roles: ['STUDENT'] };

const MODULES: Module[] = [
  {
    id: 1,
    name: 'Programmierung 1',
    moduleNumber: 'B11',
    shortName: 'Prog1',
    ects: 6,
    weeklyHours: 6,
    moduleType: 'PFLICHT',
    cycle: 'WISE',
    moduleForm: 'SL',
    gradable: true,
  },
  {
    id: 2,
    name: 'Mathematik 1',
    moduleNumber: 'B12',
    shortName: 'Mathe1',
    ects: 5,
    weeklyHours: 4,
    moduleType: 'PFLICHT',
    cycle: 'WISE',
    moduleForm: 'SL',
    gradable: true,
  },
];

// B11 im zweiten Versuch mit 2,3 bestanden (der erste Versuch 5,0 zaehlt nicht), B12 noch offen
const OVERVIEWS: ModuleExamOverview[] = [
  {
    moduleNumber: 'B11',
    moduleName: 'Programmierung 1',
    gradable: true,
    usedAttempts: 2,
    remainingAttempts: 2,
    moduleExamStatus: 'BESTANDEN',
    critical: false,
    examAttempts: [
      {
        id: 1,
        enrollmentId: 1,
        attemptNumber: 1,
        grade: 5.0,
        passed: false,
        status: 'NICHT_BESTANDEN',
      },
      { id: 2, enrollmentId: 1, attemptNumber: 2, grade: 2.3, passed: true, status: 'BESTANDEN' },
    ],
  },
  {
    moduleNumber: 'B12',
    moduleName: 'Mathematik 1',
    gradable: true,
    usedAttempts: 0,
    remainingAttempts: 4,
    moduleExamStatus: 'NOCH_NICHT_BESTANDEN',
    critical: false,
    examAttempts: [],
  },
];

function plan(
  id: number | null,
  semesterLabel: string,
  semesterPlanType: SemesterPlanType = 'REGULAER',
): SemesterPlan {
  return { id, semesterId: id ?? 99, semesterLabel, modules: [], locked: false, semesterPlanType };
}

// Vier Eintraege: drei echte Plaene und eine Luecke (id null)
const PLANS: SemesterPlan[] = [
  plan(10, 'WiSe 2024/25'),
  plan(null, 'SoSe 2025'),
  plan(11, 'WiSe 2025/26'),
  plan(12, 'SoSe 2026'),
];

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let httpMock: HttpTestingController;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  // Beantwortet die drei Anfragen fuer Semester-Leiste und Kacheln (forkJoin)
  function flushStats(plans: SemesterPlan[] = PLANS) {
    httpMock.expectOne(MODULES_URL).flush(MODULES);
    httpMock.expectOne(OVERVIEWS_URL).flush(OVERVIEWS);
    httpMock.expectOne(PLANS_URL).flush(plans);
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Dashboard);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges(); // startet ngOnInit und damit alle Anfragen
  });

  // Prueft nach jedem Test, dass keine unerwartete Anfrage offen geblieben ist
  afterEach(() => httpMock.verify());

  // ---------- Begruessung ----------

  it('sollte beim Oeffnen das angemeldete Konto per GET laden', () => {
    const req = httpMock.expectOne(USER_URL);
    expect(req.request.method).toBe('GET');
    req.flush(LEA);
    flushStats();
  });

  it('sollte waehrend des Ladens "Hallo!" ohne Namen zeigen', () => {
    expect(text()).toContain('Hallo!');
    httpMock.expectOne(USER_URL);
    flushStats();
  });

  it('sollte nach dem Laden den Namen in der Begruessung zeigen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats();

    expect(text()).toContain('Hallo Lea!');
    expect(fixture.componentInstance.status()).toBe('ok');
  });

  it('sollte bei einem Fehler weiter "Hallo!" zeigen und den Status auf error setzen', () => {
    httpMock.expectOne(USER_URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    flushStats();

    expect(text()).toContain('Hallo!');
    expect(fixture.componentInstance.status()).toBe('error');
  });

  // ---------- Kacheln ----------

  it('sollte Module, Pruefungsstand und Semesterplaene per GET laden', () => {
    httpMock.expectOne(USER_URL).flush(LEA);

    expect(httpMock.expectOne(MODULES_URL).request.method).toBe('GET');
    expect(httpMock.expectOne(OVERVIEWS_URL).request.method).toBe('GET');
    expect(httpMock.expectOne(PLANS_URL).request.method).toBe('GET');
  });

  it('sollte aus den geladenen Daten die Werte fuer die Kacheln berechnen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats();

    const dashboard = fixture.componentInstance;
    expect(dashboard.statsStatus()).toBe('ok');
    expect(dashboard.completedModules()).toBe(1); // nur B11
    expect(dashboard.earnedEcts()).toBe(6); // ECTS von B11
    expect(dashboard.gradeAverage()).toBe(2.3); // 5,0 aus dem ersten Versuch zaehlt nicht
  });

  it('sollte die Werte in den Kacheln anzeigen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats();

    expect(text()).toContain('2,3');
    expect(text()).toContain('/ 180');
    expect(text()).toContain('1 Module');
  });

  it('sollte bei einem Fehler den Ladezustand der Kacheln auf error setzen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    httpMock.expectOne(MODULES_URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    // Schlaegt eine Anfrage fehl, bricht forkJoin die anderen beiden ab. match() nimmt sie aus der
    // Liste der offenen Anfragen, sonst meldet verify() sie als vergessen.
    const cancelled = [...httpMock.match(OVERVIEWS_URL), ...httpMock.match(PLANS_URL)];
    expect(cancelled.every((req) => req.cancelled)).toBe(true);

    expect(fixture.componentInstance.statsStatus()).toBe('error');
    expect(text()).toContain('Dein Studienstand konnte nicht geladen werden.');
    expect(fixture.nativeElement.querySelector('app-ects-card')).toBeNull();
  });

  it('sollte waehrend des Ladens einen Hinweis statt der Kacheln zeigen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    fixture.detectChanges();

    expect(text()).toContain('Dein Studienstand wird geladen');
    expect(fixture.nativeElement.querySelector('app-ects-card')).toBeNull();
    flushStats();
  });

  // ---------- Semester-Leiste ----------

  it('sollte Luecken (id null) nicht als Semester zaehlen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats();

    const items = fixture.componentInstance.semesterProgress();
    expect(items.map((item) => item.termLabel)).toEqual([
      'WiSe 2024/25',
      'WiSe 2025/26',
      'SoSe 2026',
    ]);
    expect(items.map((item) => item.semesterNumber)).toEqual([1, 2, 3]);
  });

  it('sollte Urlaubssemester nicht als Fachsemester zaehlen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats([
      plan(10, 'WiSe 2024/25'),
      plan(11, 'WiSe 2025/26', 'URLAUB'),
      plan(12, 'SoSe 2026'),
    ]);

    const items = fixture.componentInstance.semesterProgress();
    expect(items.map((item) => item.termLabel)).toEqual(['WiSe 2024/25', 'SoSe 2026']);
  });

  it('sollte Auslandssemester als Fachsemester zaehlen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats([
      plan(10, 'WiSe 2024/25'),
      plan(11, 'WiSe 2025/26', 'AUSLAND'),
      plan(12, 'SoSe 2026'),
    ]);

    expect(fixture.componentInstance.semesterProgress()).toHaveLength(3);
  });

  it('sollte die Semester-Leiste auf der Seite anzeigen', () => {
    httpMock.expectOne(USER_URL).flush(LEA);
    flushStats();

    const semesters = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'app-semester-progress-card li.semester',
    );
    expect(semesters).toHaveLength(3);
  });
});
