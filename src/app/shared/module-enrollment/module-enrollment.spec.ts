import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { EnrollmentPrerequisites, PlannedChange } from '../../models/prerequisite';
import { ConfirmService } from '../confirm-dialog/confirm-dialog';
import { ModuleEnrollment } from './module-enrollment';
import { SNACK_BAR_CONFIG } from '../snack-bar-config/snack-bar-config';

// Stil an das Projekt angelehnt (siehe error-snackbar.spec.ts): eigene Fake-Klassen statt vi.fn()
class FakeSemesterPlanApi {
  enroll$: Observable<unknown> = of({});
  enrollCalls: [number, number][] = [];
  createEnrollment(planId: number, moduleId: number) {
    this.enrollCalls.push([planId, moduleId]);
    return this.enroll$;
  }
}

// Voraussetzungspruefung: liefert standardmaessig "keine Voraussetzungen", damit direkt eingeplant wird
class FakeModulePrerequisitesApi {
  check$: Observable<EnrollmentPrerequisites[]> = of([]);
  checkCalls: PlannedChange[][] = [];
  checkPlannedChanges(changes: PlannedChange[]) {
    this.checkCalls.push(changes);
    return this.check$;
  }
}

// Warn-Dialog: merkt sich die geoeffneten Dialoge, result$ simuliert "Trotzdem einplanen" (true) bzw. "Abbrechen" (false)
class FakeConfirmService {
  result$: Observable<boolean> = of(true);
  confirmed: unknown[] = [];
  confirm(data: unknown) {
    this.confirmed.push(data);
    return this.result$;
  }
}

// Pruefergebnis mit einer offenen notwendigen Voraussetzung, damit der Warn-Dialog erscheint
const offeneVoraussetzung: EnrollmentPrerequisites = {
  enrollmentId: null, // null = das Modul, das eingeplant werden soll
  semesterPlanId: 7,
  moduleId: 1,
  moduleNumber: 'B11',
  moduleName: 'Programmierung 1',
  ectsPrerequisites: [],
  modulePrerequisites: [
    { moduleId: 2, moduleNumber: 'B10', moduleName: 'Mathe 1', prerequisiteMode: 'NOTWENDIG', enrollmentStatus: 'OFFEN', semesterLabel: null, fulfilled: false, newlyBroken: false },
  ],
};

class FakeMatSnackBar {
  opened: unknown[][] = [];
  // Simuliert den Klick auf den Button in der Snackbar
  action = new Subject<void>();
  open(...args: unknown[]) {
    this.opened.push(args);
    return { onAction: () => this.action };
  }
}

const testModul: Module = {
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
};
const testPlan = { id: 7, semesterId: 1, semesterLabel: 'WiSe 2026/27', modules: [], locked: false, semesterPlanType: 'REGULAER' } as SemesterPlan;
// Luecke aus GET /semesterplans: Semester ohne Plan, deshalb id null
const testLuecke = { id: null, semesterId: 3, semesterLabel: 'SoSe 2026', modules: [], locked: false, semesterPlanType: 'REGULAER' } as SemesterPlan;
describe('ModuleEnrollment', () => {
  let api: FakeSemesterPlanApi;
  let prerequisitesApi: FakeModulePrerequisitesApi;
  let confirmService: FakeConfirmService;
  let snackBar: FakeMatSnackBar;
  let moduleEnrollment: ModuleEnrollment;

  beforeEach(() => {
    api = new FakeSemesterPlanApi();
    prerequisitesApi = new FakeModulePrerequisitesApi();
    confirmService = new FakeConfirmService();
    snackBar = new FakeMatSnackBar();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SemesterPlanApi, useValue: api },
        { provide: ModulePrerequisitesApi, useValue: prerequisitesApi },
        { provide: ConfirmService, useValue: confirmService },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    });
    moduleEnrollment = TestBed.inject(ModuleEnrollment);
  });

  it('plant ein, nennt den vollen Modulnamen und meldet den Erfolg', () => {
    let erfolge = 0;

    moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

    expect(api.enrollCalls).toEqual([[7, 1]]);
    expect(snackBar.opened).toEqual([['Programmierung 1 wurde in WiSe 2026/27 eingeplant.', 'OK', SNACK_BAR_CONFIG]]);
    expect(erfolge).toBe(1);
  });

  it('bietet mit showPlannerLink "Zum Modulplaner" an und navigiert beim Klick dorthin', () => {
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    moduleEnrollment.createEnrollment(testModul, testPlan, true).subscribe();
    snackBar.action.next();

    expect(snackBar.opened[0][1]).toBe('Zum Modulplaner');
    expect(navigateSpy).toHaveBeenCalledWith(['/module-planner']);
  });

  it('zeigt bei einem Fehler die Fehlermeldung und meldet keinen Erfolg', () => {
    api.enroll$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Schon eingeplant' } }));
    let erfolge = 0;

    moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

    expect(snackBar.opened).toEqual([['Schon eingeplant', 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' }]]);
    expect(erfolge).toBe(0);
  });

  it('ruft bei einer Luecke das Backend nicht auf', () => {
    let erfolge = 0;

    moduleEnrollment.createEnrollment(testModul, testLuecke).subscribe(() => erfolge++);

    expect(api.enrollCalls).toEqual([]);
    expect(snackBar.opened).toEqual([]);
    expect(erfolge).toBe(0);
  });

  describe('Voraussetzungspruefung', () => {
    it('prueft das Modul im gewaehlten Semesterplan', () => {
      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe();

      expect(prerequisitesApi.checkCalls).toEqual([[{ moduleId: 1, targetSemesterPlanId: 7 }]]);
    });

    it('warnt nicht wegen offener Voraussetzungen anderer Module', () => {
      prerequisitesApi.check$ = of([{ ...offeneVoraussetzung, enrollmentId: 5 }]);

      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe();

      expect(confirmService.confirmed).toEqual([]);
    });

    it('plant ohne Dialog ein, wenn alle Voraussetzungen erfuellt sind', () => {
      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe();

      expect(confirmService.confirmed).toEqual([]);
      expect(api.enrollCalls).toEqual([[7, 1]]);
    });

    it('zeigt bei offenen Voraussetzungen den Warn-Dialog', () => {
      prerequisitesApi.check$ = of([offeneVoraussetzung]);

      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe();

      expect(confirmService.confirmed).toHaveLength(1);
      expect((confirmService.confirmed[0] as { title: string }).title).toBe('Notwendige Voraussetzungen nicht erfüllt');
    });

    it('plant nach "Trotzdem einplanen" ein und meldet den Erfolg', () => {
      prerequisitesApi.check$ = of([offeneVoraussetzung]);
      let erfolge = 0;

      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

      expect(api.enrollCalls).toEqual([[7, 1]]);
      expect(snackBar.opened).toHaveLength(1);
      expect(erfolge).toBe(1);
    });

    it('plant nach "Abbrechen" nicht ein und meldet weder Erfolg noch Fehler', () => {
      prerequisitesApi.check$ = of([offeneVoraussetzung]);
      confirmService.result$ = of(false);
      let erfolge = 0;

      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

      expect(api.enrollCalls).toEqual([]);
      expect(snackBar.opened).toEqual([]);
      expect(erfolge).toBe(0);
    });

    it('zeigt bei einem Fehler in der Pruefung die Fehlermeldung und plant nicht ein', () => {
      prerequisitesApi.check$ = throwError(() => new HttpErrorResponse({ status: 500 }));
      let erfolge = 0;

      moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

      expect(api.enrollCalls).toEqual([]);
      expect(snackBar.opened[0][0]).toBe('Modul konnte nicht eingeplant werden.');
      expect(erfolge).toBe(0);
    });
  });
});
