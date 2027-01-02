import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ChangeConfirmation } from './change-confirmation';
import { EnrollmentPrerequisites, PlannedChange } from '../../models/prerequisite';
import { Enrollment, SemesterPlan } from '../../models/semester-plan';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { ConfirmDialogData, ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';

const prog1 = { id: 1, moduleId: 11, moduleName: 'Programmierung 1' } as Enrollment;
const plan1 = { id: 100, semesterLabel: 'WiSe 2026/27', modules: [prog1] } as unknown as SemesterPlan;
const plan2 = { id: 200, semesterLabel: 'SoSe 2027', modules: [] } as unknown as SemesterPlan;
const gap = { id: null, semesterLabel: 'WiSe 2027/28', modules: [] } as unknown as SemesterPlan;
const plans = [plan1, plan2];

// Datenbanken (SoSe 2027) verliert durch die Aenderung die Voraussetzung Programmierung 1
const datenbankenBroken = {
  enrollmentId: 2, semesterPlanId: 200, moduleName: 'Datenbanken', ectsPrerequisites: [],
  modulePrerequisites: [{ moduleName: 'Programmierung 1', newlyBroken: true }],
} as unknown as EnrollmentPrerequisites;
const warning = [{
  heading: 'Dadurch fehlen notwendige Voraussetzungen für:',
  items: [{ text: 'Datenbanken (SoSe 2027)', info: 'Es fehlt dann: Programmierung 1' }],
}];

class FakePrerequisitesApi {
  check$: Observable<EnrollmentPrerequisites[]> = of([]);
  checkCalls: PlannedChange[][] = [];
  checkPlannedChanges(changes: PlannedChange[] = []) {
    this.checkCalls.push(changes);
    return this.check$;
  }
}

class FakeConfirmService {
  result$: Observable<boolean> = of(true);
  confirmed: ConfirmDialogData[] = [];
  confirm(data: ConfirmDialogData) {
    this.confirmed.push(data);
    return this.result$;
  }
}

class FakeErrorSnackbar {
  messages: string[] = [];
  showError(_err: HttpErrorResponse, message: string) { this.messages.push(message); }
}

describe('ChangeConfirmation', () => {
  let api: FakePrerequisitesApi;
  let confirmService: FakeConfirmService;
  let errorSnackbar: FakeErrorSnackbar;
  let service: ChangeConfirmation;

  beforeEach(() => {
    api = new FakePrerequisitesApi();
    confirmService = new FakeConfirmService();
    errorSnackbar = new FakeErrorSnackbar();
    TestBed.configureTestingModule({
      providers: [
        { provide: ModulePrerequisitesApi, useValue: api },
        { provide: ConfirmService, useValue: confirmService },
        { provide: ErrorSnackbar, useValue: errorSnackbar },
      ],
    });
    service = TestBed.inject(ChangeConfirmation);
  });

  // Zaehlt, wie oft die Aenderung passieren soll
  function count(result: Observable<boolean>): number {
    let values = 0;
    result.subscribe(() => values++);
    return values;
  }

  const move = (target = plan2) => service.confirmMove(prog1, 100, target, plans);
  const remove = (plan = plan1) =>
    service.confirmRemoval(plan, plan.modules, plans, { title: 'Modul entfernen', message: 'Wirklich?' });

  describe('confirmMove', () => {
    it('verschiebt ohne Dialog, wenn keine Voraussetzung verloren geht', () => {
      expect(count(move())).toBe(1);
      expect(api.checkCalls).toEqual([[{ enrollmentId: 1, targetSemesterPlanId: 200 }]]);
      expect(confirmService.confirmed).toEqual([]);
    });

    it('fragt mit Warnhinweis nach, wenn eine Voraussetzung verloren geht', () => {
      api.check$ = of([datenbankenBroken]);

      expect(count(move())).toBe(1);
      expect(confirmService.confirmed[0]).toMatchObject({ confirmText: 'Trotzdem verschieben', sections: warning });
    });

    it('liefert nichts, wenn im Dialog abgebrochen wird', () => {
      api.check$ = of([datenbankenBroken]);
      confirmService.result$ = of(false);

      expect(count(move())).toBe(0);
    });
  });

  describe('confirmRemoval', () => {
    it('fragt immer nach, ohne Warnhinweis, wenn keine Voraussetzung verloren geht', () => {
      expect(count(remove())).toBe(1);
      expect(api.checkCalls).toEqual([[{ enrollmentId: 1 }]]);
      expect(confirmService.confirmed).toEqual([
        { title: 'Modul entfernen', message: 'Wirklich?', sections: [], confirmText: 'Entfernen' },
      ]);
    });

    it('zeigt den Warnhinweis, wenn eine Voraussetzung verloren geht', () => {
      api.check$ = of([datenbankenBroken]);

      expect(count(remove())).toBe(1);
      expect(confirmService.confirmed[0]).toMatchObject({ confirmText: 'Trotzdem entfernen', sections: warning });
    });
  });

  it('meldet die betroffenen Semester waehrend der Pruefung und ignoriert einen zweiten Aufruf', () => {
    const check$ = new Subject<EnrollmentPrerequisites[]>();
    api.check$ = check$;

    move().subscribe();
    remove().subscribe();

    expect(api.checkCalls.length).toBe(1);
    expect([100, 200, 300].map((id) => service.isChecking(id))).toEqual([true, true, false]);

    check$.next([]);
    expect(service.isChecking(100)).toBe(false);
  });

  it('zeigt bei fehlgeschlagener Pruefung eine Fehlermeldung, danach ist eine neue Pruefung moeglich', () => {
    api.check$ = throwError(() => new HttpErrorResponse({ status: 500 }));

    expect(count(move())).toBe(0);
    expect(errorSnackbar.messages).toEqual(['Die Voraussetzungen konnten nicht geprüft werden. Bitte versuche es erneut.']);

    api.check$ = of([]);
    expect(count(move())).toBe(1);
  });

  it('prueft nichts bei einer Luecke (id null)', () => {
    expect(count(move(gap)) + count(remove(gap))).toBe(0);
    expect(api.checkCalls).toEqual([]);
  });
});
