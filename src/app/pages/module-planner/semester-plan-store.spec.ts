import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subject, of, throwError } from 'rxjs';
import { SemesterPlanStore } from './semester-plan-store';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';

const plan = { id: 100, semesterLabel: 'WiSe 2026/27', modules: [] } as unknown as SemesterPlan;

class FakeSemesterPlanApi {
  plans$: Observable<SemesterPlan[]> = of([plan]);
  startPlans$: Observable<SemesterPlan[]> = of([plan]);
  loadCount = 0;
  startPlansCount = 0;
  getAllSemesterPlans() { this.loadCount++; return this.plans$; }
  createStartPlans() { this.startPlansCount++; return this.startPlans$; }
}

// Sammelt Erfolgs- und Fehlermeldungen
class FakeMessages {
  messages: string[] = [];
  open(message: string) { this.messages.push(message); }
  showError(_err: HttpErrorResponse, message: string) { this.messages.push(message); }
}

describe('SemesterPlanStore', () => {
  let api: FakeSemesterPlanApi;
  let messages: FakeMessages;
  let store: SemesterPlanStore;

  beforeEach(() => {
    api = new FakeSemesterPlanApi();
    messages = new FakeMessages();
    TestBed.configureTestingModule({
      providers: [
        SemesterPlanStore,
        { provide: SemesterPlanApi, useValue: api },
        { provide: MatSnackBar, useValue: messages },
        { provide: ErrorSnackbar, useValue: messages },
      ],
    });
    store = TestBed.inject(SemesterPlanStore);
  });

  it('laedt die Semesterplaene', () => {
    store.loadSemesterPlans();

    expect(store.semesterPlans()).toEqual([plan]);
    expect(store.semesterPlansLoadStatus()).toBe('ok');
  });

  it('setzt den Status auf "error", wenn das Laden fehlschlaegt', () => {
    api.plans$ = throwError(() => new HttpErrorResponse({ status: 500 }));
    store.loadSemesterPlans();

    expect(store.semesterPlansLoadStatus()).toBe('error');
  });

  it('legt die Startplaene nur einmal an', () => {
    api.plans$ = of([]);
    store.loadSemesterPlans();
    expect(store.semesterPlans()).toEqual([plan]);

    store.loadSemesterPlans();
    expect(api.startPlansCount).toBe(1);
    expect(store.semesterPlans()).toEqual([]);
  });

  describe('saveChange', () => {
    it('zeigt den Ladebalken, bis nach dem Speichern neu geladen ist', () => {
      const request = new Subject<void>();
      const plans$ = new Subject<SemesterPlan[]>();
      api.plans$ = plans$;
      store.saveChange([100], request, 'Gespeichert', 'Fehler');
      expect(store.isSaving(100)).toBe(true);

      request.next();
      expect(messages.messages).toEqual(['Gespeichert']);
      expect(store.isSaving(100)).toBe(true);

      plans$.next([plan]);
      expect(store.isSaving(100)).toBe(false);
    });

    it('zeigt bei einem Fehler die Meldung und laedt nicht neu', () => {
      store.saveChange([100], throwError(() => new HttpErrorResponse({ status: 500 })), 'Gespeichert', 'Fehler');

      expect(messages.messages).toEqual(['Fehler']);
      expect(store.isSaving(100)).toBe(false);
      expect(api.loadCount).toBe(0);
    });
  });
});
