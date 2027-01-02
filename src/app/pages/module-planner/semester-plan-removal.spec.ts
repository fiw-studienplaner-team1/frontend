import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, of, throwError } from 'rxjs';
import { ChangeConfirmation } from './change-confirmation';
import { SemesterPlanRemoval } from './semester-plan-removal';
import { SemesterPlanStore } from './semester-plan-store';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import {
  ClearSemesterPlanDialogResult, ClearSemesterPlanDialogService,
} from '../../shared/clear-semester-plan-dialog/clear-semester-plan-dialog';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';

function createPlan(id: number | null, moduleCount: number, locked = false): SemesterPlan {
  const modules = Array.from({ length: moduleCount }, (_, i) => ({ id: i + 1, hasExamAttempt: false }));
  return { id, semesterLabel: `Semester ${id}`, locked, modules } as unknown as SemesterPlan;
}

// Merkt sich die Aufrufe ans Backend in ihrer Reihenfolge
class FakeSemesterPlanApi {
  calls: string[] = [];
  deleteEnrollment$: Observable<void> = of(undefined);
  deleteEnrollmentById(planId: number, id: number) { this.calls.push(`Modul ${planId}/${id}`); return this.deleteEnrollment$; }
  deleteSemesterPlanById(id: number) { this.calls.push(`Semester ${id}`); return of(undefined); }
  clearEnrollments() { this.calls.push('alle leeren'); return of({ removedCount: 1 }); }
  getAllSemesterPlans() { this.calls.push('laden'); return of([createPlan(1, 0)]); }
}

describe('SemesterPlanRemoval', () => {
  let api: FakeSemesterPlanApi;
  let store: SemesterPlanStore;
  let removal: SemesterPlanRemoval;
  let confirmed$: Observable<boolean>;
  let dialogResult: ClearSemesterPlanDialogResult;

  beforeEach(() => {
    api = new FakeSemesterPlanApi();
    confirmed$ = of(true);
    dialogResult = 'enrollmentsOnly';
    TestBed.configureTestingModule({
      providers: [
        SemesterPlanStore,
        SemesterPlanRemoval,
        { provide: SemesterPlanApi, useValue: api },
        { provide: MatSnackBar, useValue: { open: () => undefined } },
        { provide: ErrorSnackbar, useValue: { showError: () => undefined } },
        { provide: ConfirmService, useValue: { confirm: () => confirmed$ } },
        { provide: ChangeConfirmation, useValue: { confirmRemoval: () => confirmed$ } },
        { provide: ClearSemesterPlanDialogService, useValue: { confirm: () => of(dialogResult) } },
      ],
    });
    store = TestBed.inject(SemesterPlanStore);
    removal = TestBed.inject(SemesterPlanRemoval);
  });

  function setPlans(...plans: SemesterPlan[]): SemesterPlan[] {
    store.semesterPlans.set(plans);
    return plans;
  }

  it('entscheidet je nach Semester, was der Muelleimer tut', () => {
    const actions = (...plans: SemesterPlan[]) => setPlans(...plans).map((plan) => removal.getTrashAction(plan));

    expect(actions(createPlan(1, 1), createPlan(2, 0), createPlan(3, 1)))
      .toEqual(['clearSemesterPlan', 'disabled', 'clearAndOrDeleteSemesterPlan']);
    expect(actions(createPlan(1, 1, true), createPlan(null, 0), createPlan(3, 0)))
      .toEqual(['disabled', 'disabled', 'deleteSemesterPlan']);
  });

  it('leert ein Semester Modul fuer Modul und laedt danach neu', () => {
    const [first] = setPlans(createPlan(1, 2), createPlan(2, 0));
    removal.onTrashClick(first);

    expect(api.calls).toEqual(['Modul 1/1', 'Modul 1/2', 'laden']);
    expect(store.isSaving(1)).toBe(false);
  });

  it('leert und loescht das letzte Semester, wenn beides gewaehlt wurde', () => {
    dialogResult = 'enrollmentsAndSemesterPlan';
    const [last] = setPlans(createPlan(1, 1));
    removal.onTrashClick(last);

    expect(api.calls).toEqual(['Modul 1/1', 'Semester 1', 'laden']);
  });

  it('loescht das Semester nicht, wenn das Leeren fehlschlaegt', () => {
    dialogResult = 'enrollmentsAndSemesterPlan';
    api.deleteEnrollment$ = throwError(() => new HttpErrorResponse({ status: 500 }));
    const [last] = setPlans(createPlan(1, 1));
    removal.onTrashClick(last);

    expect(api.calls).toEqual(['Modul 1/1', 'laden']);
  });

  it('leert alle Semester mit einer Anfrage', () => {
    setPlans(createPlan(1, 1));
    removal.confirmClearEnrollments();

    expect(api.calls).toEqual(['alle leeren', 'laden']);
    expect(removal.isClearingAll()).toBe(false);
  });
});
