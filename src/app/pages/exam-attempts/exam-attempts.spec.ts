import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { Module } from '../../models/module';
import { API_URL } from '../../services/api.config';
import { ExamAttempts } from './exam-attempts';

const module: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: null, ects: 5, weeklyHours: 4,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true, recommendedSemester: 1,
};
const overview: ModuleExamOverview = {
  moduleNumber: 'B11', moduleName: 'Programmierung 1', gradable: true, usedAttempts: 1, remainingAttempts: 3,
  moduleExamStatus: 'NOCH_NICHT_BESTANDEN', critical: false, examAttempts: [],
};

describe('ExamAttempts', () => {
  let fixture: ComponentFixture<ExamAttempts>;
  let httpMock: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;
  const tiles = () => Array.from(el().querySelectorAll('li.tile'));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ExamAttempts);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function load(modules: Module[], overviews: ModuleExamOverview[]): void {
    httpMock.expectOne(`${API_URL}/modules`).flush(modules);
    httpMock.expectOne(`${API_URL}/exam-attempts/by-module`).flush(overviews);
    fixture.detectChanges();
  }

  it('zeigt den Banner und waehrend des Ladens einen Hinweis', () => {
    expect(el().querySelector('.pi-banner h1')!.textContent).toContain('Prüfungsversuche');
    expect(el().textContent).toContain('Module werden geladen');
    load([], []);
  });

  it('zeigt eine Fehlermeldung, wenn das Laden fehlschlaegt', () => {
    httpMock.expectOne(`${API_URL}/exam-attempts/by-module`);
    httpMock.expectOne(`${API_URL}/modules`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(el().textContent).toContain('konnten nicht geladen werden');
  });

  it('zeigt jedes Modul als Kachel, sortiert nach Modulnummer', () => {
    load([{ ...module, id: 2, moduleNumber: 'B20' }, module, { ...module, id: 3, moduleNumber: 'B3' }], []);

    expect(tiles().map((tile) => tile.querySelector('.pi-mod-code')!.textContent)).toEqual(['B3', 'B11', 'B20']);
    expect(tiles()[1].textContent).toContain('Programmierung 1');
    expect(tiles()[1].textContent).toContain('1. Fachsemester');
  });

  it('ordnet den Stand ueber die Modulnummer zu', () => {
    load([module, { ...module, id: 2, moduleNumber: 'B20' }], [overview]);

    expect(tiles()[0].textContent).toContain('Noch 3 Versuche');
    expect(tiles()[1].textContent).toContain('Noch kein Versuch');
  });

  const cases: [string, string, Partial<ModuleExamOverview>][] = [
    ['Bestanden', 'success', { moduleExamStatus: 'BESTANDEN' }],
    ['Endgültig nicht bestanden', 'error', { moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN' }],
    ['Letzter Versuch', 'warning', { remainingAttempts: 1, critical: true }],
    ['Noch nicht bestanden', 'info', { gradable: false, remainingAttempts: null }],
  ];
  for (const [label, style, changes] of cases) {
    it(`zeigt den Stand "${label}"`, () => {
      load([module], [{ ...overview, ...changes }]);

      expect(tiles()[0].querySelector(`.pi-chip--${style}`)!.textContent!.trim()).toBe(label);
    });
  }
});
