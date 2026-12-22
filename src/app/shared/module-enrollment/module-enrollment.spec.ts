import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { AllPrerequisitesOfModule } from '../../models/prerequisite';
import { ModuleEnrollment } from './module-enrollment';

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
  check$: Observable<AllPrerequisitesOfModule> = of({
    id: 1,
    moduleNumber: 'B11',
    ectsPrerequisites: [],
    modulePrerequisites: [],
  });
  getCheckedPrerequisitesOfModule() {
    return this.check$;
  }
}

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
  let snackBar: FakeMatSnackBar;
  let moduleEnrollment: ModuleEnrollment;

  beforeEach(() => {
    api = new FakeSemesterPlanApi();
    snackBar = new FakeMatSnackBar();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SemesterPlanApi, useValue: api },
        { provide: ModulePrerequisitesApi, useValue: new FakeModulePrerequisitesApi() },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    });
    moduleEnrollment = TestBed.inject(ModuleEnrollment);
  });

  it('plant ein, nennt den vollen Modulnamen und meldet den Erfolg', () => {
    let erfolge = 0;

    moduleEnrollment.createEnrollment(testModul, testPlan).subscribe(() => erfolge++);

    expect(api.enrollCalls).toEqual([[7, 1]]);
    expect(snackBar.opened).toEqual([['Programmierung 1 wurde in WiSe 2026/27 eingeplant.', 'OK', { duration: 3000 }]]);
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

    expect(snackBar.opened).toEqual([['Schon eingeplant', 'Schließen', { duration: 5000 }]]);
    expect(erfolge).toBe(0);
  });

  it('ruft bei einer Luecke das Backend nicht auf', () => {
    let erfolge = 0;

    moduleEnrollment.createEnrollment(testModul, testLuecke).subscribe(() => erfolge++);

    expect(api.enrollCalls).toEqual([]);
    expect(snackBar.opened).toEqual([]);
    expect(erfolge).toBe(0);
  });
});