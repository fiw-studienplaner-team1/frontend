import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ExamAttempts } from './exam-attempts';
import { Observable, of } from 'rxjs';
import { ExamAttempt, ModuleExamOverview } from '../../models/exam-attempt';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { API_URL } from '../../services/api.config';
import { ConfirmDialogData, ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  ExamAttemptDialogData,
  ExamAttemptDialogResult,
  ExamAttemptDialogService,
} from './exam-attempt-dialog/exam-attempt-dialog';

const URL = `${API_URL}/exam-attempts/by-module`;

const open: ModuleExamOverview = {
  moduleNumber: 'B11', moduleName: 'Programmierung 1', gradable: true, usedAttempts: 1, remainingAttempts: 3,
  moduleExamStatus: 'NOCH_NICHT_BESTANDEN', critical: false, examAttempts: [],
};
const critical: ModuleExamOverview = {
  ...open, moduleNumber: 'B12', usedAttempts: 3, remainingAttempts: 1, critical: true,
};
const passed: ModuleExamOverview = { ...open, moduleNumber: 'B13', moduleExamStatus: 'BESTANDEN' };
const failed: ModuleExamOverview = {
  ...open, moduleNumber: 'B14', usedAttempts: 4, remainingAttempts: 0,
  moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN',
};
const ungraded: ModuleExamOverview = { ...passed, moduleNumber: 'B15', gradable: false, remainingAttempts: null };

const attempt: ExamAttempt = {
  id: 7, enrollmentId: 42, attemptNumber: 2, grade: 5, passed: false, status: 'NICHT_BESTANDEN',
};
const plannedModule: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: null, ects: 5, weeklyHours: 4,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true,
};
const unplannedModule: Module = { ...plannedModule, id: 2, moduleNumber: 'B20' };
// Katalog bewusst unsortiert, B20 hat nie einen Versuch
const catalog: Module[] = [
  unplannedModule,
  ...['B15', 'B14', 'B13', 'B12'].map((moduleNumber, i) => ({ ...plannedModule, id: 10 + i, moduleNumber })),
  plannedModule,
];
const plans: SemesterPlan[] = [
  {
    id: 3, semesterId: 1, semesterLabel: 'WiSe 2026/27',
    modules: [{ id: 42, semesterPlanId: 3, moduleId: 1, moduleName: 'Programmierung 1', ects: 5, weeklyHours: 4 }],
  },
  { id: 4, semesterId: 2, semesterLabel: 'SoSe 2027', modules: [] },
];
const request = { grade: 1.3, passed: null };

class FakeExamAttemptDialog {
  result$: Observable<ExamAttemptDialogResult | undefined> = of(undefined);
  opened: ExamAttemptDialogData[] = [];

  open(data: ExamAttemptDialogData) {
    this.opened.push(data);
    return this.result$;
  }
}

class FakeConfirmService {
  answer = true;
  asked: ConfirmDialogData[] = [];

  confirm(data: ConfirmDialogData) {
    this.asked.push(data);
    return of(this.answer);
  }
}

class FakeSnackBar {
  messages: string[] = [];

  open(message: string) {
    this.messages.push(message);
  }
}

describe('ExamAttempts', () => {
  let fixture: ComponentFixture<ExamAttempts>;
  let httpMock: HttpTestingController;
  let dialog: FakeExamAttemptDialog;
  let confirmService: FakeConfirmService;
  let snackBar: FakeSnackBar;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const shownModules = () => fixture.componentInstance.filteredEntries().map((entry) => entry.module.moduleNumber);

  beforeEach(() => {
    dialog = new FakeExamAttemptDialog();
    confirmService = new FakeConfirmService();
    snackBar = new FakeSnackBar();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ExamAttemptDialogService, useValue: dialog },
        { provide: ConfirmService, useValue: confirmService },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    });
    fixture = TestBed.createComponent(ExamAttempts);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function load(overviews: ModuleExamOverview[]): void {
    httpMock.expectOne(URL).flush(overviews);
    httpMock.expectOne(`${API_URL}/modules`).flush(catalog);
    httpMock.expectOne(`${API_URL}/semesterplans`).flush(plans);
    httpMock.expectOne(`${API_URL}/grades`).flush([1.3, 5]);
    fixture.detectChanges();
  }

  it('zeigt waehrend des Ladens einen Ladehinweis', () => {
    expect(text()).toContain('Prüfungsversuche werden geladen');
    load([]);
  });

  it('zeigt eine Fehlermeldung, wenn das Laden fehlschlaegt', () => {
    httpMock.expectOne(`${API_URL}/modules`);
    httpMock.expectOne(`${API_URL}/semesterplans`);
    httpMock.expectOne(`${API_URL}/grades`);
    httpMock.expectOne(URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('konnten nicht geladen werden');
  });

  it('zeigt ohne Versuche einen Hinweis und trotzdem alle Module', () => {
    load([]);

    expect(text()).toContain('noch keine Prüfungsversuche');
    expect(el().querySelectorAll('app-module-exam-row').length).toBe(catalog.length);
  });

  it('sortiert kritische Module nach oben und Module ohne Versuch nach unten', () => {
    load([passed, open, critical]);

    expect(shownModules()).toEqual(['B12', 'B11', 'B13', 'B14', 'B15', 'B20']);
  });

  it('zeigt bei benoteten Modulen ohne Versuch die Anzahl aus den anderen Modulen', () => {
    load([open]);

    const entry = fixture.componentInstance.entries().find((e) => e.module.moduleNumber === 'B20')!;
    expect(entry.overview.remainingAttempts).toBe(4);
  });

  it('nennt die Anzahl der Versuche aus den Daten', () => {
    load([ungraded, open]);

    expect(text()).toContain('Pro benotetem Modul hast du 4 Versuche.');
  });

  it('nennt keine Anzahl, wenn es nur unbenotete Module gibt', () => {
    load([ungraded]);

    expect(text()).not.toContain('Pro benotetem Modul');
  });

  it('filtert nach Stand, kritische Module zaehlen auch als offen', () => {
    load([open, critical, passed, failed]);
    const { selectedFilter } = fixture.componentInstance;

    selectedFilter.set('OPEN');
    expect(shownModules()).toEqual(['B12', 'B11', 'B15', 'B20']);
    selectedFilter.set('CRITICAL');
    expect(shownModules()).toEqual(['B12']);
    selectedFilter.set('PASSED');
    expect(shownModules()).toEqual(['B13']);
    selectedFilter.set('FAILED');
    expect(shownModules()).toEqual(['B14']);
  });

  it('zeigt einen Hinweis, wenn kein Modul zum Filter passt', () => {
    load([open]);
    fixture.componentInstance.selectedFilter.set('PASSED');
    fixture.detectChanges();

    expect(text()).toContain('Keine Module mit diesem Stand');
  });

  it('filtert ueber die Auswahl im Banner', () => {
    load([open, passed]);
    const select = el().querySelector('select')!;

    select.value = 'PASSED';
    select.dispatchEvent(new Event('change'));

    expect(shownModules()).toEqual(['B13']);
  });

  it('warnt oben mit Namen, wenn ein Modul nur noch einen Versuch hat', () => {
    load([open, { ...critical, moduleName: 'Mathematik' }]);

    expect(el().querySelector('[role=alert]')!.textContent).toContain('Mathematik: letzter Versuch.');
  });

  it('zeigt keine Warnung, wenn kein Modul kritisch ist', () => {
    load([open, passed]);

    expect(el().querySelector('[role=alert]')).toBeNull();
  });

  describe('Eintragen', () => {
    const createUrl = `${API_URL}/semesterplans/3/enrollments/42/exam-attempts`;

    it('traegt fuer ein eingeplantes Modul zur vorhandenen Belegung ein und laedt neu', () => {
      load([open]);
      dialog.result$ = of({ semesterPlanId: null, request });

      fixture.componentInstance.addAttempt(plannedModule);
      expect(dialog.opened[0].isPlanned).toBe(true);

      const req = httpMock.expectOne(createUrl);
      expect(req.request.body).toEqual(request);
      req.flush(attempt);
      load([passed]);
      expect(shownModules()[0]).toBe('B13');
      expect(snackBar.messages).toEqual(['Versuch wurde eingetragen.']);
    });

    it('bietet nicht eingeplanten Modulen nur Semester an, die zum Turnus passen', () => {
      load([]);

      fixture.componentInstance.addAttempt(unplannedModule);

      expect(dialog.opened[0].isPlanned).toBe(false);
      expect(dialog.opened[0].assignableSemesterPlans.map((plan) => plan.id)).toEqual([3]);
    });

    it('plant ein nicht eingeplantes Modul zuerst ein', () => {
      load([]);
      dialog.result$ = of({ semesterPlanId: 3, request });

      fixture.componentInstance.addAttempt(unplannedModule);
      const enrollReq = httpMock.expectOne(`${API_URL}/semesterplans/3/enrollments`);
      expect(enrollReq.request.body).toEqual({ moduleId: 2 });
      enrollReq.flush({ id: 99 });

      httpMock.expectOne(`${API_URL}/semesterplans/3/enrollments/99/exam-attempts`).flush(attempt);
      load([open]);
    });

    it('sagt, dass das Modul eingeplant wurde, wenn danach der Versuch scheitert', () => {
      load([]);
      dialog.result$ = of({ semesterPlanId: 3, request });

      fixture.componentInstance.addAttempt(unplannedModule);
      httpMock.expectOne(`${API_URL}/semesterplans/3/enrollments`).flush({ id: 99 });
      httpMock
        .expectOne(`${API_URL}/semesterplans/3/enrollments/99/exam-attempts`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      expect(snackBar.messages[0]).toContain('Das Modul wurde eingeplant, aber');
      load([]);
    });

    it('speichert nichts, wenn der Dialog abgebrochen wird', () => {
      load([open]);
      fixture.componentInstance.addAttempt(plannedModule);
      httpMock.expectNone(createUrl);
    });
  });

  it('korrigiert einen Versuch', () => {
    load([open]);
    dialog.result$ = of({ semesterPlanId: null, request });

    fixture.componentInstance.editAttempt(plannedModule, attempt);

    expect(dialog.opened[0].attempt).toEqual(attempt);
    httpMock.expectOne(`${API_URL}/exam-attempts/7`).flush(attempt);
    load([open]);
    expect(snackBar.messages).toEqual(['Versuch wurde geändert.']);
  });

  it('zeigt die Meldung des Backends und behaelt den alten Stand, wenn eine Aenderung abgelehnt wird', () => {
    load([open]);
    dialog.result$ = of({ semesterPlanId: null, request });

    fixture.componentInstance.editAttempt(plannedModule, attempt);
    httpMock
      .expectOne(`${API_URL}/exam-attempts/7`)
      .flush({ message: 'Unmoegliche Reihenfolge.' }, { status: 400, statusText: 'Bad Request' });

    expect(snackBar.messages).toEqual(['Unmoegliche Reihenfolge.']);
    expect(shownModules()[0]).toBe('B11');
  });

  it('loescht einen Versuch erst nach der Sicherheitsabfrage', () => {
    load([open]);
    confirmService.answer = false;
    fixture.componentInstance.confirmDeleteAttempt(plannedModule, attempt);
    expect(confirmService.asked[0].message).toBe('Versuch 2 von Programmierung 1 wirklich löschen?');
    httpMock.expectNone(`${API_URL}/exam-attempts/7`);

    confirmService.answer = true;
    fixture.componentInstance.confirmDeleteAttempt(plannedModule, attempt);
    httpMock.expectOne(`${API_URL}/exam-attempts/7`).flush(null);
    load([]);
  });
});
