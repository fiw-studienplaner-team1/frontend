import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { ModulePlanner } from './module-planner';
import { SemesterPlanApi, ClearEnrollmentsResponse } from '../../services/semester-plan-api';
import { ModuleApi } from '../../services/module-api';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleExamOverview, ModuleExamStatus } from '../../models/exam-attempt';
import { Enrollment, SemesterPlan, SemesterPlanType } from '../../models/semester-plan';
import { Module } from '../../models/module';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ClearSemesterPlanDialogService, ClearSemesterPlanDialogResult } from '../../shared/clear-semester-plan-dialog/clear-semester-plan-dialog';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { CDK_DROP_LIST_GROUP, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ModuleCatalog } from './module-catalog/module-catalog';
import { SemesterPlanCard } from './semester-plan-card/semester-plan-card';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { EnrollmentPrerequisites, PlannedChange } from '../../models/prerequisite';

const katalog: Module[] = [
  { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6, moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true },
  { id: 2, name: 'Datenbanken', moduleNumber: 'B63', shortName: 'DB', ects: 5, weeklyHours: 4, moduleType: 'PFLICHT', cycle: 'SOSE', moduleForm: 'PÜ', gradable: true },
  { id: 3, name: 'AWE-Modul', moduleNumber: 'B99', shortName: null, ects: 2, weeklyHours: 2, moduleType: null, cycle: null, moduleForm: null, gradable: true },
];

const plaene = [
  {
    id: 100,
    semesterLabel: 'Semester 1',
    modules: [{ id: 10, moduleId: 1, moduleName: 'Programmierung 1', ects: 6, weeklyHours: 6 }],
    semesterPlanType: 'REGULAER',
  },
  { id: 200, semesterLabel: 'Semester 2', modules: [], semesterPlanType: 'REGULAER' },
] as unknown as SemesterPlan[];

const planLeerMitte = { id: 400, semesterLabel: 'Semester A', modules: [], semesterPlanType: 'REGULAER' } as unknown as SemesterPlan;
const planMitModulenMitte = {
  id: 401,
  semesterLabel: 'Semester B',
  modules: [{ id: 20, moduleId: 1, moduleName: 'Modul B1', ects: 5, weeklyHours: 4 }],
  semesterPlanType: 'REGULAER',
} as unknown as SemesterPlan;
const planLeerLetztes = { id: 402, semesterLabel: 'Semester C', modules: [], semesterPlanType: 'REGULAER' } as unknown as SemesterPlan;
const planMitZweiModulenLetztes = {
  id: 403,
  semesterLabel: 'Semester D',
  modules: [
    { id: 21, moduleId: 1, moduleName: 'Modul D1', ects: 5, weeklyHours: 4 },
    { id: 22, moduleId: 2, moduleName: 'Modul D2', ects: 4, weeklyHours: 4 },
  ],
  semesterPlanType: 'REGULAER',
} as unknown as SemesterPlan;

// "as unknown as" wie oben, damit nicht
// jedes bestehende Fixture um locked/hasExamAttempt ergaenzt werden muss.
const planGesperrtLeer = { id: 404, semesterLabel: 'Semester E', modules: [], locked: true, semesterPlanType: 'REGULAER' } as unknown as SemesterPlan;
const planGesperrtMitModulen = {
  id: 405,
  semesterLabel: 'Semester F',
  locked: true,
  semesterPlanType: 'REGULAER',
  modules: [{ id: 23, moduleId: 1, moduleName: 'Modul F1', ects: 5, weeklyHours: 4, hasExamAttempt: false }],
} as unknown as SemesterPlan;
const planUngesperrtOhneEntfernbareModule = {
  id: 406,
  semesterLabel: 'Semester G',
  locked: false,
  semesterPlanType: 'REGULAER',
  modules: [{ id: 24, moduleId: 2, moduleName: 'Modul G1', ects: 5, weeklyHours: 4, hasExamAttempt: true }],
} as unknown as SemesterPlan;
const planUngesperrtMitEntfernbaremModul = {
  id: 407,
  semesterLabel: 'Semester H',
  locked: false,
  semesterPlanType: 'REGULAER',
  modules: [{ id: 25, moduleId: 1, moduleName: 'Modul H1', ects: 5, weeklyHours: 4, hasExamAttempt: false }],
} as unknown as SemesterPlan;

// Fixtures fuer die Semestertyp-Tests (frueher per SemesterPlanTypeStorage im Browser, jetzt vom Backend)
const planUrlaubLeer = { id: 408, semesterLabel: 'Semester I', modules: [], locked: false, semesterPlanType: 'URLAUB' } as unknown as SemesterPlan;
const planAuslandLeer = { id: 409, semesterLabel: 'Semester J', modules: [], locked: false, semesterPlanType: 'AUSLAND' } as unknown as SemesterPlan;

class FakeApi {
  modules$: Observable<Module[]> = of(katalog);
  plans$: Observable<SemesterPlan[]> = of(plaene);
  enroll$: Observable<unknown> = of({});
  enrollCalls: [number, number][] = [];
  semesterPlanLoads = 0;

  update$: Observable<unknown> = of({});
  delete$: Observable<void> = of(undefined);
  moveCalls: [number, number, number][] = []; // [sourcePlanId, enrollmentId, targetPlanId]
  deleteCalls: [number, number][] = []; // [planId, enrollmentId]
  // Steuert, der wievielte deleteEnrollmentById-Aufruf insgesamt fehlschlaegt (fuer clearEnrollments)
  deleteFailsAtCall?: number;
  private deleteCallCount = 0;

  examOverviews$: Observable<ModuleExamOverview[]> = of([]);

  getAllModules() { return this.modules$; }
  getAllExamAttemptsByModule() { return this.examOverviews$; }
  getAllSemesterPlans() { this.semesterPlanLoads++; return this.plans$; }

  // ANGEPASST: war addEnrollModule
  createEnrollment(planId: number, moduleId: number) {
    this.enrollCalls.push([planId, moduleId]);
    return this.enroll$;
  }

  moveEnrollment(sourcePlanId: number, enrollmentId: number, targetPlanId: number) {
    this.moveCalls.push([sourcePlanId, enrollmentId, targetPlanId]);
    return this.update$;
  }

  // ANGEPASST: zaehlt Aufrufe global mit, damit clearEnrollments() bei einem bestimmten Aufruf
  // mittendrin fehlschlagen kann (Teilfehler-Szenario, siehe "Module eines Semesters entfernen").
  deleteEnrollmentById(planId: number, enrollmentId: number) {
    this.deleteCallCount++;
    this.deleteCalls.push([planId, enrollmentId]);
    if (this.deleteCallCount === this.deleteFailsAtCall) {
      return throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Fehler beim Entfernen' } }));
    }
    return this.delete$;
  }

  // Semester hinzufuegen / entfernen
  createSemesterPlan$: Observable<SemesterPlan> = of({ id: 300, semesterLabel: 'Semester 3', modules: [] } as unknown as SemesterPlan);
  createSemesterPlanCalls = 0;
  deleteSemesterPlan$: Observable<void> = of(undefined);
  deleteSemesterPlanCalls: number[] = []; // [planId]

  createSemesterPlan() {
    this.createSemesterPlanCalls++;
    return this.createSemesterPlan$;
  }

  // Startplaene: liefert wie das Backend danach alle Plaene
  createStartPlans$: Observable<SemesterPlan[]> = of(plaene);
  createStartPlansCalls = 0;
  createStartPlans() {
    this.createStartPlansCalls++;
    return this.createStartPlans$;
  }
  deleteSemesterPlanById(planId: number) {
    this.deleteSemesterPlanCalls.push(planId);
    return this.deleteSemesterPlan$;
  }

  // Sperren/Entsperren und globales Leeren
  setLocked$: Observable<SemesterPlan> = of({ id: 100, semesterLabel: 'Semester 1', modules: [], locked: true } as unknown as SemesterPlan);
  setLockedCalls: [number, boolean][] = [];
  setLocked(planId: number, locked: boolean) {
    this.setLockedCalls.push([planId, locked]);
    return this.setLocked$;
  }

  // Semestertyp aendern (frueher SemesterPlanTypeStorage im Browser, jetzt im Backend)
  setSemesterPlanType$: Observable<SemesterPlan> = of({ id: 100, semesterLabel: 'Semester 1', modules: [], semesterPlanType: 'URLAUB' } as unknown as SemesterPlan);
  setSemesterPlanTypeCalls: [number, SemesterPlanType][] = [];
  setSemesterPlanType(planId: number, semesterPlanType: SemesterPlanType) {
    this.setSemesterPlanTypeCalls.push([planId, semesterPlanType]);
    return this.setSemesterPlanType$;
  }

  clearEnrollments$: Observable<ClearEnrollmentsResponse> = of({ removedCount: 0 });
  clearEnrollmentsCalls = 0;
  clearEnrollments() {
    this.clearEnrollmentsCalls++;
    return this.clearEnrollments$;
  }
}

// Voraussetzungspruefung vor dem Einplanen: liefert "keine Voraussetzungen", damit direkt eingeplant wird
class FakeModulePrerequisitesApi {
  check$: Observable<EnrollmentPrerequisites[]> = of([]);
  checkCalls: PlannedChange[][] = [];

  checkPlannedChanges(changes: PlannedChange[] = []): Observable<EnrollmentPrerequisites[]> {
    this.checkCalls.push(changes);
    return this.check$;
  }
}

class FakeSnackBar {
  messages: string[] = [];
  open(message: string) { this.messages.push(message); }
}

class FakeConfirmService {
  result$: Observable<boolean> = of(true);
  confirmed: unknown[] = [];

  confirm(data: unknown) {
    this.confirmed.push(data);
    return this.result$;
  }
}

// Fake fuer den neuen Drei-Wege-Dialog (letztes Semester mit Modulen).
class FakeClearSemesterPlanDialogService {
  result$: Observable<ClearSemesterPlanDialogResult> = of('enrollmentsOnly');
  confirmed: unknown[] = [];

  confirm(data: unknown) {
    this.confirmed.push(data);
    return this.result$;
  }
}

describe('ModulePlanner', () => {
  let api: FakeApi;
  let snack: FakeSnackBar;
  let confirmService: FakeConfirmService;
  let clearDialog: FakeClearSemesterPlanDialogService;
  let prerequisitesApi: FakeModulePrerequisitesApi;

  function setup(
    prepareApi?: (a: FakeApi) => void,
    prepareConfirm?: (c: FakeConfirmService) => void,
    prepareClearDialog?: (c: FakeClearSemesterPlanDialogService) => void,
    preparePrerequisites?: (p: FakeModulePrerequisitesApi) => void,
  ) {
    api = new FakeApi();
    snack = new FakeSnackBar();
    confirmService = new FakeConfirmService();
    clearDialog = new FakeClearSemesterPlanDialogService();
    prepareApi?.(api);
    prepareConfirm?.(confirmService);
    prepareClearDialog?.(clearDialog);
    prerequisitesApi = new FakeModulePrerequisitesApi();
    preparePrerequisites?.(prerequisitesApi);
    TestBed.configureTestingModule({
      imports: [ModulePlanner],
      providers: [
        { provide: SemesterPlanApi, useValue: api },
        { provide: ModulePrerequisitesApi, useValue: prerequisitesApi },
        // Der Fake liefert auch den Modulkatalog (getAllModules), deshalb steht er auch fuer ModuleApi
        { provide: ModuleApi, useValue: api },
        { provide: ExamAttemptApi, useValue: api },
        { provide: MatSnackBar, useValue: snack },
        { provide: ConfirmService, useValue: confirmService },
        { provide: ClearSemesterPlanDialogService, useValue: clearDialog },
        // Modulnamen sind Links (routerLink) zur Moduldetailseite, dafuer braucht der Test einen Router
        provideRouter([]),
      ],
    });
    const fixture = TestBed.createComponent(ModulePlanner);
    fixture.detectChanges(); // ngOnInit
    return { fixture, component: fixture.componentInstance };
  }

  it('should create', () => {
    const { component } = setup();
    expect(component).toBeTruthy();
  });

  describe('Laden', () => {
    it('setzt beide Status auf "ok" nach erfolgreichem Laden', () => {
      const { component } = setup();
      expect(component.semesterPlansLoadStatus()).toBe('ok');
      expect(component.modulesLoadStatus()).toBe('ok');
      expect(component.modules().length).toBe(3);
      expect(component.semesterPlans().length).toBe(2);
    });

    it('zeigt Ladehinweise, solange nichts geladen ist', () => {
      const { fixture } = setup((a) => { a.modules$ = NEVER; a.plans$ = NEVER; });
      const text = fixture.nativeElement.textContent;
      expect(text).toContain('Semesterpläne werden geladen');
      expect(text).toContain('Modulkatalog wird geladen');
    });

    it('setzt Status auf "fehler", wenn die Anfragen scheitern', () => {
      const { component, fixture } = setup((a) => {
        a.modules$ = throwError(() => new Error('x'));
        a.plans$ = throwError(() => new Error('x'));
      });
      fixture.detectChanges();
      expect(component.semesterPlansLoadStatus()).toBe('error');
      expect(component.modulesLoadStatus()).toBe('error');
      expect(fixture.nativeElement.textContent).toContain('konnten nicht geladen werden');
    });
  });

  describe('Anzeige', () => {
    it('zeigt bei eingeplanten Modulen die Modulnummer aus dem Katalog statt der internen ID', () => {
      const { fixture } = setup();
      const eingeplant = fixture.nativeElement.querySelector('.semester-plan-range .module-link').textContent;
      expect(eingeplant).toContain('B11 Programmierung 1');
    });

    it('zeigt Modulnummer und Namen in Semester und Katalog', () => {
      const { fixture } = setup();
      const semesterLink: HTMLElement = fixture.nativeElement.querySelector('.semester-plan-range .module-link');
      const catalogItem: HTMLElement = fixture.nativeElement.querySelector('.module-list-range .catalog-item');

      expect(semesterLink.querySelector('.module-name')?.textContent).toBe('Programmierung 1');
      // Im Katalog steht Datenbanken zuerst, weil Programmierung 1 eingeplant und dort ausgeblendet ist.
      // Die Nummer steht im Kaestchen vor dem Link, der Link enthaelt den Namen.
      expect(catalogItem.querySelector('.pi-mod-code')?.textContent).toBe('B63');
      expect(catalogItem.querySelector('.module-link')?.textContent).toBe('Datenbanken');
    });

    it('verlinkt Module in Semester und Katalog mit Slug, damit "Zurueck" zum Modulplaner fuehrt', () => {
      const { fixture } = setup();
      const semesterLink: HTMLElement = fixture.nativeElement.querySelector('.semester-plan-range .module-link');
      const catalogLink: HTMLElement = fixture.nativeElement.querySelector('.module-list-range .module-link');

      expect(semesterLink.getAttribute('href')).toBe('/module/1/b11-programmierung-1');
      expect(catalogLink.getAttribute('href')).toBe('/module/2/b63-datenbanken');
    });

    it('verlinkt eingeplante Module ohne Slug, solange der Modulkatalog noch laedt', () => {
      const { fixture } = setup((a) => (a.modules$ = NEVER));
      const semesterLink: HTMLElement = fixture.nativeElement.querySelector('.semester-plan-range .module-link');

      expect(semesterLink.getAttribute('href')).toBe('/module/1');
    });

    it('zeigt Semesterlabels und ECTS-Summe', () => {
      const { fixture } = setup();
      const text = fixture.nativeElement.textContent;
      expect(text).toContain('Semester 1');
      expect(text).toContain('6 / 30 ECTS');
      expect(text).toContain('0 / 30 ECTS');
    });

    it('zeigt Drop-Hinweis bei leerem Semester', () => {
      const { fixture } = setup();
      expect(fixture.nativeElement.textContent).toContain('Noch keine Module geplant.');
    });

    it('blendet eingeplante Module im Katalog aus', () => {
      const { fixture } = setup();
      const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.module-list-range .catalog-item'));

      expect(items.length).toBeGreaterThan(0);
      expect(items.some(item => item.textContent?.includes('Programmierung 1'))).toBe(false);
      expect(items.every(item => item.querySelector('button')?.textContent?.includes('Einplanen'))).toBe(true);
    });
  });

  // Hilfsmethoden der Semesterkachel (ECTS-Summe, Modulnummer, Semestertyp, Muelleimer-Texte)
  // testet semester-plan-card/semester-plan-card.spec.ts

  // Die Suche testet module-catalog/module-catalog.spec.ts

  describe('Modulkatalog', () => {
    // Programmierung 1 (id 1, B11) liegt in Semester 1, mit oder ohne Versuch
    function setupWiederholung(hasExamAttempt: boolean, moduleExamStatus: ModuleExamStatus) {
      return setup((a) => {
        a.plans$ = of([
          { ...plaene[0], modules: [{ ...plaene[0].modules[0], hasExamAttempt }] },
          plaene[1],
        ]);
        a.examOverviews$ = of([{ moduleNumber: 'B11', moduleExamStatus } as ModuleExamOverview]);
      });
    }

    it('blendet eingeplante Module aus', () => {
      const { component } = setup();
      expect(component.plannedModuleIds().has(1)).toBe(true);
    });

    it('zeigt ein nicht bestandenes Modul wieder an, damit man die Wiederholung einplanen kann', () => {
      const { component } = setupWiederholung(true, 'NOCH_NICHT_BESTANDEN');
      expect(component.plannedModuleIds().has(1)).toBe(false);
    });

    it('blendet es aus, solange eine Belegung noch keinen Versuch hat', () => {
      const { component } = setupWiederholung(false, 'NOCH_NICHT_BESTANDEN');
      expect(component.plannedModuleIds().has(1)).toBe(true);
    });

    it.each<ModuleExamStatus>(['BESTANDEN', 'ENDGUELTIG_NICHT_BESTANDEN'])('blendet es bei %s aus', (status) => {
      const { component } = setupWiederholung(true, status);
      expect(component.plannedModuleIds().has(1)).toBe(true);
    });

    it('plant ueber "Einplanen" im Katalog selbst ein, mit Ladebalken und gesperrtem Button bis nach dem Neuladen', () => {
      const enroll$ = new Subject<unknown>();
      const { component, fixture } = setup((a) => { a.enroll$ = enroll$; });
      const catalog: ModuleCatalog = fixture.debugElement.query(By.directive(ModuleCatalog)).componentInstance;
      const vorher = api.semesterPlanLoads;

      catalog.enroll.emit({ module: katalog[1], plan: plaene[1] });
      fixture.detectChanges();

      expect(api.enrollCalls).toEqual([[200, 2]]);
      expect(component.isSaving(plaene[1])).toBe(true);
      expect(catalog.savingModuleIds().has(2)).toBe(true);

      enroll$.next({});
      enroll$.complete();
      fixture.detectChanges();

      expect(api.semesterPlanLoads).toBe(vorher + 1);
      expect(component.isSaving(plaene[1])).toBe(false);
      expect(catalog.savingModuleIds().has(2)).toBe(false);
    });

    // Drag-and-Drop vom Katalog in die Semester klappt nur, wenn alle Ablageflaechen in derselben
    // cdkDropListGroup des Modulplaners liegen - auch die im Modulkatalog (eigene Komponente).
    it('haengt die Ablageflaechen von Semestern und Katalog an dieselbe cdkDropListGroup', () => {
      const { fixture } = setup();
      const group = fixture.debugElement.query(By.directive(CdkDropListGroup)).injector.get(CdkDropListGroup);
      const dropLists = fixture.debugElement.queryAll(By.directive(CdkDropList));
      const catalogDropList = fixture.debugElement.query(By.css('app-module-catalog')).query(By.directive(CdkDropList));

      expect(catalogDropList).toBeTruthy();
      // CdkDropList sucht seine Gruppe bei den Elementen darueber (auf dem eigenen Element ist sie bewusst leer)
      expect(dropLists.length).toBe(3); // 2 Semester + Katalog
      expect(dropLists.every((el) => el.parent!.injector.get(CDK_DROP_LIST_GROUP, null) === group)).toBe(true);
    });
  });

  describe('Semesterkachel', () => {
    const cards = (fixture: ReturnType<typeof setup>['fixture']): SemesterPlanCard[] =>
      fixture.debugElement.queryAll(By.directive(SemesterPlanCard)).map((el) => el.componentInstance);

    it('verschiebt, wenn eine Semesterkachel "Verschieben" meldet', () => {
      const { fixture } = setup();
      const enrollment = plaene[0].modules[0];

      cards(fixture)[0].moveEnrollment.emit({ enrollment, targetPlan: plaene[1] });

      expect(api.moveCalls).toEqual([[100, 10, 200]]);
    });

    it('fragt nach und entfernt, wenn eine Semesterkachel "Entfernen" meldet', () => {
      const { fixture } = setup();

      cards(fixture)[0].deleteEnrollment.emit(plaene[0].modules[0]);

      expect(confirmService.confirmed.length).toBe(1);
      expect(api.deleteCalls).toEqual([[100, 10]]);
    });

    // vier moegliche Zustaende (siehe getTrashAction)
    it('gibt jeder Kachel mit, welche Muelleimer-Aktion gilt, ihre Fachsemester-Nummer und ihren Stand', () => {
      const { fixture } = setup();
      // Semester 1 hat ein Modul und ist nicht das letzte -> clearSemesterPlan
      // Semester 2 ist leer und das letzte -> deleteSemesterPlan
      expect(cards(fixture).map((card) => card.deleteSemesterPlanAction())).toEqual(['clearSemesterPlan', 'deleteSemesterPlan']);
      expect(cards(fixture).map((card) => card.semesterNumber())).toEqual([1, 2]);
      expect(cards(fixture).map((card) => card.status())).toEqual(['FUTURE', 'FUTURE']);
    });

    // deleteSemesterPlan meldet jetzt generisch nur noch "geklickt", statt direkt zu loeschen
    it('ruft onTrashClick auf, wenn eine Semesterkachel "deleteSemesterPlan" meldet', () => {
      const { component, fixture } = setup();
      const spy = vi.spyOn(component.removal, 'onTrashClick');

      cards(fixture)[1].deleteSemesterPlan.emit();

      expect(spy).toHaveBeenCalledWith(plaene[1]);
    });

    // Schloss-Icon der Kachel meldet toggleLocked an den Modulplaner
    it('ruft toggleLocked auf, wenn eine Semesterkachel "toggleLocked" meldet', () => {
      const { component, fixture } = setup();
      const spy = vi.spyOn(component, 'toggleLocked');

      cards(fixture)[0].toggleLocked.emit();

      expect(spy).toHaveBeenCalledWith(plaene[0]);
    });

    // Typ-Menue der Kachel meldet setSemesterPlanType an den Modulplaner
    it('ruft setSemesterPlanType auf, wenn eine Semesterkachel "setSemesterPlanType" meldet', () => {
      const { component, fixture } = setup();
      const spy = vi.spyOn(component, 'setSemesterPlanType');

      cards(fixture)[0].setSemesterPlanType.emit('URLAUB');

      expect(spy).toHaveBeenCalledWith(plaene[0], 'URLAUB');
    });
  });

  describe('Einplanen', () => {
    // ANGEPASST: war "component.createEnrollment(...)" in allen drei Tests dieses Blocks
    it('createEnrollment ruft die API auf, zeigt Snackbar und lädt Pläne neu', () => {
      const { component } = setup();
      const vorher = api.semesterPlanLoads;
      component.createEnrollment(katalog[1], plaene[1]);

      expect(api.enrollCalls).toEqual([[200, 2]]);
      expect(snack.messages.length).toBe(1);
      expect(snack.messages[0]).toContain('Datenbanken');
      expect(snack.messages[0]).toContain('Semester 2');
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('createEnrollment zeigt Backend-Fehlermeldung', () => {
      const { component } = setup((a) => {
        a.enroll$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Schon eingeplant' } }));
      });
      component.createEnrollment(katalog[0], plaene[1]);
      expect(snack.messages).toEqual(['Schon eingeplant']);
    });

    it('createEnrollment nutzt Fallback-Meldung ohne Backend-Text', () => {
      const { component } = setup((a) => {
        a.enroll$ = throwError(() => new HttpErrorResponse({ status: 409 })); // 4xx ohne Backend-Text
      });
      component.createEnrollment(katalog[0], plaene[1]);
      expect(snack.messages).toEqual(['Modul konnte nicht eingeplant werden.']);
    });
  });

  describe('Drag & Drop', () => {
    it('ignoriert Drop im selben Container', () => {
      const { component } = setup();
      const container = {};
      component.drop({ previousContainer: container, container, item: { data: katalog[0] } } as any, plaene[0]);
      expect(api.enrollCalls.length).toBe(0);
    });

    it('plant das Modul bei Drop in anderen Container ein', () => {
      const { component } = setup();
      component.drop({ previousContainer: {}, container: {}, item: { data: katalog[1] } } as any, plaene[1]);
      expect(api.enrollCalls).toEqual([[200, 2]]);
    });

    it('ignoriert Drop ohne Moduldaten', () => {
      const { component } = setup();
      component.drop({ previousContainer: {}, container: {}, item: { data: undefined } } as any, plaene[1]);
      expect(api.enrollCalls.length).toBe(0);
    });

    it('verschiebt eine bereits eingeplante Belegung bei Drop in einen anderen Plan', () => {
      const { component } = setup();
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.drop({
        previousContainer: {},
        container: {},
        item: { data: { enrollment, sourcePlanId: plaene[0].id } },
      } as any, plaene[1]);

      expect(api.moveCalls).toEqual([[plaene[0].id, enrollment.id, plaene[1].id]]);
      expect(api.enrollCalls.length).toBe(0); // createEnrollment wurde NICHT aufgerufen
    });
  });

  // Ladebalken in der Semesterkachel, solange gespeichert und danach neu geladen wird
  describe('Ladebalken beim Speichern', () => {
    const savingOfCards = (fixture: ReturnType<typeof setup>['fixture']): boolean[] =>
      fixture.debugElement.queryAll(By.directive(SemesterPlanCard)).map((el) => (el.componentInstance as SemesterPlanCard).saving());

    it('zeigt beim Verschieben den Balken an Quell- und Zielsemester, bis neu geladen ist', () => {
      const update$ = new Subject<unknown>();
      const reload$ = new Subject<SemesterPlan[]>();
      const { component, fixture } = setup((a) => (a.update$ = update$));
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[1]);
      fixture.detectChanges();
      expect(savingOfCards(fixture)).toEqual([true, true]);

      // Backend hat gespeichert, die Plaene laden aber noch: Balken bleibt
      api.plans$ = reload$;
      update$.next({});
      fixture.detectChanges();
      expect(savingOfCards(fixture)).toEqual([true, true]);

      reload$.next(plaene);
      fixture.detectChanges();
      expect(savingOfCards(fixture)).toEqual([false, false]);
    });

    it('nimmt den Balken bei einem Fehler sofort weg', () => {
      const { component, fixture } = setup((a) => {
        a.update$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Bereits geplant' } }));
      });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[1]);
      fixture.detectChanges();

      expect(savingOfCards(fixture)).toEqual([false, false]);
    });

    it('zeigt beim Einplanen per Drag-and-Drop den Balken nur am Zielsemester', () => {
      const enroll$ = new Subject<unknown>();
      const { component, fixture } = setup((a) => (a.enroll$ = enroll$));

      component.createEnrollment(katalog[1], plaene[1]);
      fixture.detectChanges();
      expect(savingOfCards(fixture)).toEqual([false, true]);

      enroll$.next({});
      fixture.detectChanges();
      expect(savingOfCards(fixture)).toEqual([false, false]);
    });
  });

  describe('Verschieben', () => {
    it('moveEnrollment ruft die API auf, zeigt Snackbar und lädt Pläne neu', () => {
      const { component } = setup();
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;
      const vorher = api.semesterPlanLoads;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[1]);

      expect(api.moveCalls).toEqual([[plaene[0].id, enrollment.id, plaene[1].id]]);
      expect(snack.messages.length).toBe(1);
      expect(snack.messages[0]).toContain('Semester 2');
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('tut nichts, wenn Quell- und Zielplan identisch sind', () => {
      const { component } = setup();
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[0]);

      expect(api.moveCalls.length).toBe(0);
    });

    it('zeigt Backend-Fehlermeldung, wenn das Verschieben fehlschlägt', () => {
      const { component } = setup((a) => {
        a.update$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Bereits geplant' } }));
      });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[1]);

      expect(snack.messages).toEqual(['Bereits geplant']);
    });

    it('nutzt Fallback-Meldung ohne Backend-Text', () => {
      const { component } = setup((a) => {
        a.update$ = throwError(() => new HttpErrorResponse({ status: 409 })); // 4xx ohne Backend-Text
      });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.moveEnrollment(enrollment, plaene[0].id, plaene[1]);

      expect(snack.messages).toEqual(['Modul konnte nicht verschoben werden.']);
    });
  });

  describe('Löschen', () => {
    // ANGEPASST: war "expect(dialog.opened.length).toBe(1);"
    it('confirmDeleteEnrollment öffnet die Sicherheitsabfrage und löscht nach Bestätigung', () => {
      const { component } = setup();
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.confirmDeleteEnrollment(enrollment, plaene[0]);

      expect(confirmService.confirmed.length).toBe(1);
      expect(api.deleteCalls).toEqual([[plaene[0].id, enrollment.id]]);
      expect(snack.messages.length).toBe(1);
      expect(snack.messages[0]).toContain(enrollment.moduleName);
    });

    // ANGEPASST: war "setup(undefined, (d) => { d.result$ = of(false); })" mit FakeDialog
    it('löscht NICHT, wenn die Sicherheitsabfrage abgebrochen wird', () => {
      const { component } = setup(undefined, (c) => { c.result$ = of(false); });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.confirmDeleteEnrollment(enrollment, plaene[0]);

      expect(api.deleteCalls.length).toBe(0);
      expect(snack.messages.length).toBe(0);
    });

    it('zeigt Backend-Fehlermeldung, wenn das Löschen fehlschlägt', () => {
      const { component } = setup((a) => {
        a.delete$ = throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Nicht gefunden' } }));
      });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.confirmDeleteEnrollment(enrollment, plaene[0]);

      expect(snack.messages).toEqual(['Nicht gefunden']);
    });

    it('nutzt Fallback-Meldung ohne Backend-Text', () => {
      const { component } = setup((a) => {
        a.delete$ = throwError(() => new HttpErrorResponse({ status: 409 })); // 4xx ohne Backend-Text
      });
      const enrollment = plaene[0].modules[0] as unknown as Enrollment;

      component.confirmDeleteEnrollment(enrollment, plaene[0]);

      expect(snack.messages).toEqual(['Modul konnte nicht entfernt werden.']);
    });
  });

  describe('Semester hinzufuegen', () => {
    it('createSemesterPlan legt ein Semester an, zeigt Snackbar und laedt Plaene neu', () => {
      const { component } = setup();
      const vorher = api.semesterPlanLoads;

      component.createSemesterPlan();

      expect(api.createSemesterPlanCalls).toBe(1);
      expect(snack.messages).toEqual(['Semester 3 wurde hinzugefügt.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
      expect(component.isCreatingSemesterPlan()).toBe(false);
    });

    it('zeigt bei einem Fehler die Meldung und gibt den Button wieder frei', () => {
      const { component } = setup((a) => {
        a.createSemesterPlan$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Gibt es schon' } }));
      });

      component.createSemesterPlan();

      expect(snack.messages).toEqual(['Gibt es schon']);
      expect(component.isCreatingSemesterPlan()).toBe(false);
    });

    it('zeigt die Kachel "Dein Modulplan ist noch leer", wenn auch die Startplaene leer sind', () => {
      const { fixture } = setup((a) => { a.plans$ = of([]); a.createStartPlans$ = of([]); });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Dein Modulplan ist noch leer');
    });

    it('sperrt den Button in der leeren Kachel, solange ein Semester angelegt wird', () => {
      const { fixture, component } = setup((a) => {
        a.plans$ = of([]);
        a.createStartPlans$ = of([]);
        a.createSemesterPlan$ = NEVER;
      });

      component.createSemesterPlan();
      fixture.detectChanges();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.semester-plan-placeholder button');
      expect(button.disabled).toBe(true);
    });
  });

  it('plant ein in der Semesterkachel gewaehltes Modul in dieses Semester ein; eingeplante stehen nicht zur Wahl', () => {
    const { fixture } = setup();
    const card: SemesterPlanCard = fixture.debugElement.queryAll(By.directive(SemesterPlanCard))[1].componentInstance;
    expect(card.availableModules().map((module) => module.id)).toEqual([2, 3]);

    card.addModule.emit(katalog[1]);
    expect(api.enrollCalls).toEqual([[200, 2]]);
  });

  describe('Startplaene', () => {
    it('legt ohne Plaene einmal die Startplaene an und zeigt sie', () => {
      const { component, fixture } = setup((a) => { a.plans$ = of([]); });
      fixture.detectChanges();

      expect(api.createStartPlansCalls).toBe(1);
      expect(component.semesterPlans()).toEqual(plaene);
      expect(component.semesterPlansLoadStatus()).toBe('ok');
      expect(snack.messages).toEqual(['Deine Semesterpläne ab Semester 1 wurden angelegt.']);
      expect(fixture.nativeElement.textContent).toContain('Semester 2');
    });

    it('legt keine Startplaene an, wenn es schon Plaene gibt', () => {
      setup();

      expect(api.createStartPlansCalls).toBe(0);
    });

    it('zeigt den Fehlerzustand und die Meldung, wenn das Anlegen scheitert', () => {
      const { component, fixture } = setup((a) => {
        a.plans$ = of([]);
        a.createStartPlans$ = throwError(() => new HttpErrorResponse({ status: 500 }));
      });
      fixture.detectChanges();

      expect(component.semesterPlansLoadStatus()).toBe('error');
      expect(snack.messages).toEqual(['Deine Semesterpläne konnten nicht angelegt werden.']);
      expect(fixture.nativeElement.textContent).toContain('konnten nicht geladen werden');
    });

    it('zeigt ohne Studierendenprofil (404) keinen Fehler, sondern die leere Kachel', () => {
      const { component, fixture } = setup((a) => {
        a.plans$ = of([]);
        a.createStartPlans$ = throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Kein Studierendenprofil' } }));
      });
      fixture.detectChanges();

      expect(component.semesterPlansLoadStatus()).toBe('ok');
      expect(snack.messages).toEqual([]);
      expect(fixture.nativeElement.textContent).toContain('Dein Modulplan ist noch leer');
    });

    it('laedt bei 409 (zweiter Tab war schneller) die Plaene neu statt einen Fehler zu zeigen', () => {
      let loads = 0;
      const { component } = setup((a) => {
        // erster Aufruf: noch leer, zweiter Aufruf: die Plaene aus dem anderen Tab
        a.plans$ = new Observable<SemesterPlan[]>((sub) => { sub.next(loads++ === 0 ? [] : plaene); sub.complete(); });
        a.createStartPlans$ = throwError(() => new HttpErrorResponse({ status: 409 }));
      });

      expect(api.createStartPlansCalls).toBe(1);
      expect(component.semesterPlans()).toEqual(plaene);
      expect(component.semesterPlansLoadStatus()).toBe('ok');
      expect(snack.messages).toEqual([]);
    });

    it('bleibt beim Laden, solange die Startplaene angelegt werden', () => {
      const { component, fixture } = setup((a) => { a.plans$ = of([]); a.createStartPlans$ = NEVER; });

      expect(component.semesterPlansLoadStatus()).toBe('loading');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.plans-loading mat-progress-spinner')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.plans-loading').textContent).toContain('werden angelegt');
    });

    it('legt hoechstens einmal pro Seitenbesuch an, auch wenn spaeter alle Semester geloescht sind', () => {
      const { component } = setup((a) => { a.plans$ = of([]); a.createStartPlans$ = of([]); });

      component['store'].loadSemesterPlans(); // z. B. nach dem Loeschen des letzten Semesters

      expect(api.createStartPlansCalls).toBe(1);
      expect(component.semesterPlans()).toEqual([]);
    });
  });

  describe('Semestertyp', () => {
    it('zeigt pro Semester einen Button zum Aendern des Typs mit beschreibendem aria-label', () => {
      const { fixture } = setup();
      const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.semester-plan-type-button'));
      expect(buttons.length).toBe(2);
      expect(buttons[0].getAttribute('aria-label')).toBe('Semestertyp von Semester 1 ändern');
    });

    it('kennzeichnet ein Urlaubssemester mit Text und Hintergrund', () => {
      const { fixture } = setup((a) => { a.plans$ = of([planUrlaubLeer]); });

      const typedCards: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.semester-plan-type-urlaub'));
      expect(typedCards.length).toBe(1);
      expect(typedCards[0].textContent).toContain('Urlaubssemester');
      expect(fixture.nativeElement.querySelectorAll('.semester-plan-type-ausland').length).toBe(0);
    });

    it('zeigt bei regulaeren Semestern keinen Typ-Text', () => {
      const { fixture } = setup();
      expect(fixture.nativeElement.querySelectorAll('.semester-plan-type-label').length).toBe(0);
    });

    it('laesst im Auslandssemester weiterhin Module einplanen', () => {
      const { component } = setup((a) => { a.plans$ = of([planAuslandLeer]); });

      component.createEnrollment(katalog[1], planAuslandLeer);

      expect(api.enrollCalls).toEqual([[409, 2]]);
    });
  });

  describe('Aktuelles Semester', () => {
    // Die Berechnung selbst testet models/semester-plan.spec.ts (getSemesterLabelByDate, getSemesterStatus)
    it('hebt nur das aktuelle Semester hervor und kennzeichnet es mit "Aktuell"', () => {
      const { fixture, component } = setup();
      component.semesterPlans.set([
        { ...plaene[0], semesterLabel: 'SoSe 2000' }, // liegt in der Vergangenheit
        { ...plaene[1], semesterLabel: component.currentSemesterLabel },
      ]);
      fixture.detectChanges();

      const currentCards: HTMLElement[] = Array.from(
        fixture.nativeElement.querySelectorAll('.semester-plan-range mat-card.current-semester'));
      expect(currentCards.length).toBe(1);
      expect(currentCards[0].textContent).toContain('Aktuell');
      expect(currentCards[0].textContent).toContain(component.currentSemesterLabel);
    });
  });

  describe('Semesterzeilen', () => {
    const cards = (fixture: ReturnType<typeof setup>['fixture']): SemesterPlanCard[] =>
      fixture.debugElement.queryAll(By.directive(SemesterPlanCard)).map((el) => el.componentInstance);

    // Semester mit echten Bezeichnungen: eins vorbei, eins aktuell, eins geplant
    function setupWithStatus() {
      const result = setup();
      result.component.semesterPlans.set([
        { ...plaene[0], semesterId: 1, semesterLabel: 'SoSe 2000' },
        { ...plaene[1], semesterId: 2, semesterLabel: result.component.currentSemesterLabel },
        { ...plaene[1], id: 300, semesterId: 3, semesterLabel: 'WiSe 2999/00' },
      ]);
      result.fixture.detectChanges();
      return result;
    }

    describe('Leiste "Bestanden"', () => {
      const summary = (fixture: ReturnType<typeof setup>['fixture']): HTMLElement | null =>
        fixture.nativeElement.querySelector('.passed-summary');

      it('zeigt die abgeschlossenen Semester und nur die bestandenen Module mit ihren ECTS', () => {
        const { component, fixture } = setupWithStatus();
        component.examOverviews.set([
          { moduleNumber: 'B11', moduleExamStatus: 'BESTANDEN' } as ModuleExamOverview,
          { moduleNumber: 'B63', moduleExamStatus: 'NOCH_NICHT_BESTANDEN' } as ModuleExamOverview,
        ]);
        fixture.detectChanges();

        const text = summary(fixture)!.textContent!.replace(/\s+/g, ' ');
        expect(text).toContain('Bestanden');
        expect(text).toContain('Semester 1 · 1 Modul · 6 ECTS'); // nur B11 (6 ECTS), B63 ist noch offen
      });

      it('nennt bei mehreren abgeschlossenen Semestern den Bereich', () => {
        const { component, fixture } = setupWithStatus();
        component.examOverviews.set([{ moduleNumber: 'B11', moduleExamStatus: 'BESTANDEN' } as ModuleExamOverview]);
        component.semesterPlans.set([
          { ...plaene[0], semesterId: 1, semesterLabel: 'SoSe 2000' },
          { ...plaene[1], semesterId: 2, semesterLabel: 'WiSe 2000/01' },
        ]);
        fixture.detectChanges();

        expect(component.passedSummary()?.semesterRange).toBe('Semester 1–2');
      });

      it('fehlt ganz, solange kein Modul bestanden ist, auch bei abgeschlossenen Semestern', () => {
        const { component, fixture } = setupWithStatus();
        component.semesterPlans.set([
          { ...plaene[0], semesterId: 1, semesterLabel: 'SoSe 2000' },
          { ...plaene[1], semesterId: 2, semesterLabel: 'WiSe 2000/01' },
        ]);
        fixture.detectChanges();

        expect(component.passedSummary()).toBeNull();
        expect(summary(fixture)).toBeNull();
      });
    });

    it('zeigt "Semester 1 bis 3" ueber den Semestern', () => {
      const { fixture } = setupWithStatus();
      expect(fixture.nativeElement.querySelector('.semester-plan-range-header h2').textContent).toContain('Semester 1 bis 3');
    });

    it('klappt anfangs nur die abgeschlossenen Semester zu', () => {
      const { fixture } = setupWithStatus();
      expect(cards(fixture).map((card) => card.expanded())).toEqual([false, true, true]);
    });

    it('klappt ein einzelnes Semester per Klick auf und zu', () => {
      const { fixture, component } = setupWithStatus();

      cards(fixture)[1].toggleExpanded.emit();
      fixture.detectChanges();

      expect(component.isExpanded(component.semesterPlans()[1])).toBe(false);
    });

    it('klappt mit "Alle einklappen" alles zu und danach mit "Alle ausklappen" alles auf', () => {
      const { fixture } = setupWithStatus();
      const button = () => fixture.nativeElement.querySelector('.semester-plan-range-header button') as HTMLButtonElement;

      button().click();
      fixture.detectChanges();
      expect(cards(fixture).map((card) => card.expanded())).toEqual([false, false, false]);
      expect(button().textContent).toContain('Alle ausklappen');

      button().click();
      fixture.detectChanges();
      expect(cards(fixture).map((card) => card.expanded())).toEqual([true, true, true]);
      expect(button().textContent).toContain('Alle einklappen');
    });

    it('zeigt in der Kachel zum Hinzufuegen die naechste Nummer und das naechste Semester', () => {
      const { fixture } = setupWithStatus();
      const text = fixture.nativeElement.querySelector('.add-semester-plan').textContent;
      expect(text).toContain('Semester 4 hinzufügen');
      expect(text).toContain('SoSe 3000');
    });
  });

  describe('Semester entfernen', () => {
    it('erlaubt das Entfernen nur beim letzten, leeren Semester', () => {
      const { component } = setup();
      expect(component.removal.canDeleteSemesterPlan(plaene[0])).toBe(false); // nicht das letzte
      expect(component.removal.canDeleteSemesterPlan(plaene[1])).toBe(true);  // letztes und leer
    });

    it('erlaubt das Entfernen nicht, wenn das letzte Semester Module enthaelt', () => {
      const nurEinPlan = [plaene[0]];
      const { component } = setup((a) => { a.plans$ = of(nurEinPlan); });
      expect(component.removal.canDeleteSemesterPlan(plaene[0])).toBe(false);
    });

    it('entfernt nach Bestaetigung, zeigt Snackbar und laedt Plaene neu', () => {
      const { component } = setup();
      const vorher = api.semesterPlanLoads;

      component.removal.confirmDeleteSemesterPlan(plaene[1]);

      expect(confirmService.confirmed.length).toBe(1);
      expect(api.deleteSemesterPlanCalls).toEqual([200]);
      expect(snack.messages).toEqual(['Der Semesterplan für das Semester 2 wurde entfernt.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('entfernt NICHT, wenn der Dialog abgebrochen wird', () => {
      const { component } = setup(undefined, (d) => { d.result$ = of(false); });
      component.removal.confirmDeleteSemesterPlan(plaene[1]);
      expect(api.deleteSemesterPlanCalls).toEqual([]);
    });

    it('oeffnet keinen Dialog fuer ein Semester, das nicht entfernt werden darf', () => {
      const { component } = setup();
      component.removal.confirmDeleteSemesterPlan(plaene[0]);
      expect(confirmService.confirmed.length).toBe(0);
      expect(api.deleteSemesterPlanCalls).toEqual([]);
    });

    it('zeigt bei einem Fehler (z. B. 409) die Meldung und laedt nicht neu', () => {
      const { component } = setup((a) => {
        a.deleteSemesterPlan$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Semester enthaelt Module' } }));
      });
      const vorher = api.semesterPlanLoads;

      component.removal.confirmDeleteSemesterPlan(plaene[1]);

      expect(snack.messages).toEqual(['Semester enthaelt Module']);
      expect(api.semesterPlanLoads).toBe(vorher);
    });
  });

  describe('Muelleimer-Zustand (getTrashAction)', () => {
    it('erkennt "disabled", "clearSemesterPlan" und "deleteSemesterPlan"', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitModulenMitte, planLeerMitte, planLeerLetztes]); });
      expect(component.removal.getTrashAction(planMitModulenMitte)).toBe('clearSemesterPlan'); // Module, nicht letztes
      expect(component.removal.getTrashAction(planLeerMitte)).toBe('disabled'); // leer, nicht letztes
      expect(component.removal.getTrashAction(planLeerLetztes)).toBe('deleteSemesterPlan'); // leer, letztes
    });

    it('erkennt "clearAndOrDeleteSemesterPlan" beim letzten Semester mit Modulen', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitZweiModulenLetztes]); });
      expect(component.removal.getTrashAction(planMitZweiModulenLetztes)).toBe('clearAndOrDeleteSemesterPlan');
    });

    // Gesperrte Semester sind immer "disabled", egal ob leer, letztes oder mit Modulen
    it('ist bei einem gesperrten Semester immer "disabled" - leer, letztes oder mit Modulen', () => {
      const { component } = setup((a) => { a.plans$ = of([planGesperrtMitModulen, planGesperrtLeer]); });
      expect(component.removal.getTrashAction(planGesperrtMitModulen)).toBe('disabled');
      expect(component.removal.getTrashAction(planGesperrtLeer)).toBe('disabled'); // auch als letztes, leeres Semester
    });
  });

  describe('Muelleimer-Klick (onTrashClick)', () => {
    it('ruft bei "clearSemesterPlan" die einfache Sicherheitsabfrage auf', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitModulenMitte, planLeerLetztes]); });
      component.removal.onTrashClick(planMitModulenMitte);
      expect(confirmService.confirmed.length).toBe(1);
      expect(clearDialog.confirmed.length).toBe(0);
    });

    it('ruft bei "deleteSemesterPlan" weiterhin confirmDeleteSemesterPlan auf', () => {
      const { component } = setup();
      component.removal.onTrashClick(plaene[1]); // leer, letztes
      expect(confirmService.confirmed.length).toBe(1);
      expect(api.deleteSemesterPlanCalls).toEqual([200]);
    });

    it('oeffnet bei "clearAndOrDeleteSemesterPlan" den Drei-Wege-Dialog', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitZweiModulenLetztes]); });
      component.removal.onTrashClick(planMitZweiModulenLetztes);
      expect(clearDialog.confirmed.length).toBe(1);
      expect(confirmService.confirmed.length).toBe(0);
    });

    it('tut bei "disabled" nichts', () => {
      const { component } = setup((a) => { a.plans$ = of([planLeerMitte, planLeerLetztes]); });
      component.removal.onTrashClick(planLeerMitte);
      expect(confirmService.confirmed.length).toBe(0);
      expect(clearDialog.confirmed.length).toBe(0);
      expect(api.deleteCalls.length).toBe(0);
      expect(api.deleteSemesterPlanCalls.length).toBe(0);
    });
  });

  describe('Module eines Semesters entfernen (clearSemesterPlan)', () => {
    it('entfernt nacheinander alle Module, zeigt Snackbar mit Anzahl und laedt neu', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitZweiModulenLetztes, planLeerLetztes]); });
      // planMitZweiModulenLetztes ist hier NICHT das letzte Semester -> clearSemesterPlan
      const vorher = api.semesterPlanLoads;

      component.removal.confirmClearSemesterPlan(planMitZweiModulenLetztes);

      expect(confirmService.confirmed.length).toBe(1);
      expect(api.deleteCalls).toEqual([[403, 21], [403, 22]]);
      expect(snack.messages).toEqual(['2 Module aus dem Semesterplan für das Semester D entfernt.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('entfernt NICHT, wenn die Sicherheitsabfrage abgebrochen wird', () => {
      const { component } = setup(
        (a) => { a.plans$ = of([planMitZweiModulenLetztes, planLeerLetztes]); },
        (c) => { c.result$ = of(false); },
      );
      component.removal.confirmClearSemesterPlan(planMitZweiModulenLetztes);
      expect(api.deleteCalls.length).toBe(0);
    });

    it('bricht bei einem Fehler mittendrin ab, zeigt Fehlermeldung und laedt den echten Stand', () => {
      const { component } = setup((a) => {
        a.plans$ = of([planMitZweiModulenLetztes, planLeerLetztes]);
        a.deleteFailsAtCall = 2;
      });
      const vorher = api.semesterPlanLoads;

      component.removal.confirmClearSemesterPlan(planMitZweiModulenLetztes);

      expect(api.deleteCalls).toEqual([[403, 21], [403, 22]]); // zweiter Aufruf wurde versucht, schlug aber fehl
      // 4xx mit Backend-Message (siehe FakeApi.deleteEnrollmentById): ErrorSnackbar zeigt diese statt des Fallbacks
      expect(snack.messages).toEqual(['Fehler beim Entfernen']);
      expect(api.semesterPlanLoads).toBe(vorher + 1); // Ansicht wird trotzdem neu geladen
    });

    it('tut nichts, wenn der Plan nicht (mehr) im Zustand "clearSemesterPlan" ist', () => {
      const { component } = setup();
      component.removal.confirmClearSemesterPlan(plaene[1]); // leer und letztes -> deleteSemesterPlan
      expect(confirmService.confirmed.length).toBe(0);
    });
  });

  describe('Semester leeren oder ganz entfernen (clearAndOrDeleteSemesterPlan)', () => {
    it('oeffnet den Dialog mit dem festen Text', () => {
      const { component } = setup((a) => { a.plans$ = of([planMitZweiModulenLetztes]); });
      component.removal.confirmClearAndOrDeleteSemesterPlan(planMitZweiModulenLetztes);
      expect(clearDialog.confirmed).toEqual([{
        title: 'Semesterplan leeren oder ganz entfernen',
        message: 'Möchtest du alle Module aus dem Semesterplan für das Semester D entfernen oder auch den Semesterplan mit entfernen?',
      }]);
    });

    it('tut nichts bei "cancel"', () => {
      const { component } = setup(
        (a) => { a.plans$ = of([planMitZweiModulenLetztes]); },
        undefined,
        (c) => { c.result$ = of('cancel'); },
      );
      component.removal.confirmClearAndOrDeleteSemesterPlan(planMitZweiModulenLetztes);
      expect(api.deleteCalls.length).toBe(0);
      expect(api.deleteSemesterPlanCalls.length).toBe(0);
    });

    it('entfernt bei "enrollmentsOnly" nur die Module, das Semester bleibt bestehen', () => {
      const { component } = setup(
        (a) => { a.plans$ = of([planMitZweiModulenLetztes]); },
        undefined,
        (c) => { c.result$ = of('enrollmentsOnly'); },
      );
      component.removal.confirmClearAndOrDeleteSemesterPlan(planMitZweiModulenLetztes);
      expect(api.deleteCalls).toEqual([[403, 21], [403, 22]]);
      expect(api.deleteSemesterPlanCalls.length).toBe(0);
      expect(snack.messages).toEqual(['2 Module aus dem Semesterplan für das Semester D entfernt.']);
    });

    it('entfernt bei "enrollmentsAndSemesterPlan" Module UND danach das Semester selbst', () => {
      const { component } = setup(
        (a) => { a.plans$ = of([planMitZweiModulenLetztes]); },
        undefined,
        (c) => { c.result$ = of('enrollmentsAndSemesterPlan'); },
      );
      const vorher = api.semesterPlanLoads;

      component.removal.confirmClearAndOrDeleteSemesterPlan(planMitZweiModulenLetztes);

      expect(api.deleteCalls).toEqual([[403, 21], [403, 22]]);
      expect(api.deleteSemesterPlanCalls).toEqual([403]);
      // deleteSemesterPlan() zeigt die Snackbar, keine eigene Meldung in diesem Zweig
      expect(snack.messages).toEqual(['Der Semesterplan für das Semester D wurde entfernt.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1); // nur EIN Neuladen, nicht eins pro Schritt
    });

    it('loescht das Semester NICHT, wenn das Leeren bei "enrollmentsAndSemesterPlan" fehlschlaegt', () => {
      const { component } = setup(
        (a) => {
          a.plans$ = of([planMitZweiModulenLetztes]);
          a.deleteFailsAtCall = 1;
        },
        undefined,
        (c) => { c.result$ = of('enrollmentsAndSemesterPlan'); },
      );

      component.removal.confirmClearAndOrDeleteSemesterPlan(planMitZweiModulenLetztes);

      expect(api.deleteSemesterPlanCalls.length).toBe(0);
      // 4xx mit Backend-Message (siehe FakeApi.deleteEnrollmentById): ErrorSnackbar zeigt diese statt des Fallbacks
      expect(snack.messages).toEqual(['Fehler beim Entfernen']);
    });

    it('tut nichts, wenn der Plan nicht im Zustand "clearAndOrDeleteSemesterPlan" ist', () => {
      const { component } = setup();
      component.removal.confirmClearAndOrDeleteSemesterPlan(plaene[0]); // nicht das letzte Semester
      expect(clearDialog.confirmed.length).toBe(0);
    });
  });

  describe('Fehlermeldungen', () => {
    it('zeigt bei 500 den eigenen Text, auch wenn das Backend eine Meldung mitschickt', () => {
      const { component } = setup((a) => {
        a.enroll$ = throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'Unerwarteter Fehler im Server.' } }));
      });
      component.createEnrollment(katalog[1], plaene[1]);
      expect(snack.messages).toEqual(['Modul konnte nicht eingeplant werden.']);
    });

    it('zeigt den eigenen Text, wenn das Backend nicht erreichbar ist (Status 0)', () => {
      const { component } = setup((a) => {
        a.createSemesterPlan$ = throwError(() => new HttpErrorResponse({ status: 0 }));
      });
      component.createSemesterPlan();
      expect(snack.messages).toEqual(['Semester konnte nicht hinzugefügt werden.']);
    });

    it('zeigt bei 4xx die Meldung des Backends', () => {
      const { component } = setup((a) => {
        a.enroll$ = throwError(() => new HttpErrorResponse({ status: 404, error: { message: 'Semesterplan nicht gefunden' } }));
      });
      component.createEnrollment(katalog[1], plaene[1]);
      expect(snack.messages).toEqual(['Semesterplan nicht gefunden']);
    });
  });

  // Luecke = Semester in der Mitte, das im Backend geloescht wurde: GET /semesterplans liefert es mit id null
  describe('Luecken (id null)', () => {
    // Luecken kommen vom Backend immer mit semesterPlanType REGULAER (siehe SemesterPlanService.toGapResponse)
    const gap = { id: null, semesterId: 2, semesterLabel: 'Semester 2', modules: [], semesterPlanType: 'REGULAER' } as unknown as SemesterPlan;
    const plansWithGap = [plaene[0], gap, { id: 300, semesterLabel: 'Semester 3', modules: [], semesterPlanType: 'REGULAER' }] as unknown as SemesterPlan[];

    function setupWithGap() {
      return setup((a) => { a.plans$ = of(plansWithGap); });
    }

    it('zaehlt Luecken nicht zu den Semestern, in die man einplanen oder verschieben kann', () => {
      const { component } = setupWithGap();
      expect(component.assignableSemesterPlans().map((plan) => plan.id)).toEqual([100, 300]);
    });

    it('zeigt bei einer Luecke keinen Button zum Aendern des Semestertyps', () => {
      const { fixture } = setupWithGap();
      const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.semester-plan-type-button'));
      expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
        'Semestertyp von Semester 1 ändern',
        'Semestertyp von Semester 3 ändern',
      ]);
    });

    it('nimmt bei einer Luecke keine Module per Drag-and-Drop an', () => {
      const { fixture } = setupWithGap();
      const dropLists = fixture.debugElement.queryAll(By.directive(CdkDropList)).map((el) => el.injector.get(CdkDropList));
      const gapDropList = dropLists.find((list) => list.data === gap);
      expect(gapDropList?.disabled).toBe(true);
      expect(dropLists.filter((list) => list.data !== gap && list.data !== undefined).every((list) => !list.disabled)).toBe(true);
    });

    // Dass bei einer Luecke keine Typaenderung ans Backend geschickt wird, testet semester-plan-card.spec.ts (changeSemesterPlanType)

    it('ruft fuer eine Luecke weder Einplanen noch Verschieben im Backend auf', () => {
      const { component } = setupWithGap();
      const enrollment = plaene[0].modules[0];

      component.createEnrollment(katalog[1], gap);
      component.moveEnrollment(enrollment, 100, gap);

      expect(api.enrollCalls).toEqual([]);
      expect(api.moveCalls).toEqual([]);
    });
  });

  // Sperren/Entsperren eines einzelnen Semesters ueber das Schloss-Icon
  describe('Sperren (toggleLocked)', () => {
    it('sperrt ein ungesperrtes Semester, zeigt Snackbar und laedt neu', () => {
      const { component } = setup();
      const vorher = api.semesterPlanLoads;

      component.toggleLocked(plaene[0]); // plaene[0].locked ist nicht gesetzt -> falsy, also "sperren"

      expect(api.setLockedCalls).toEqual([[100, true]]);
      expect(snack.messages).toEqual(['Der Semesterplan für Semester 1 wurde gesperrt.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('entsperrt ein gesperrtes Semester und zeigt die passende Snackbar', () => {
      const { component } = setup((a) => { a.plans$ = of([planGesperrtLeer]); });

      component.toggleLocked(planGesperrtLeer);

      expect(api.setLockedCalls).toEqual([[404, false]]);
      expect(snack.messages).toEqual(['Der Semesterplan für Semester E wurde entsperrt.']);
    });

    it('tut nichts bei einer Luecke', () => {
      const gap = { id: null, semesterLabel: 'Semester X', modules: [] } as unknown as SemesterPlan;
      const { component } = setup();

      component.toggleLocked(gap);

      expect(api.setLockedCalls.length).toBe(0);
    });

    it('zeigt bei einem Fehler die Backend-Meldung und laedt nicht neu', () => {
      const { component } = setup((a) => {
        a.setLocked$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Geht nicht' } }));
      });
      const vorher = api.semesterPlanLoads;

      component.toggleLocked(plaene[0]);

      expect(snack.messages).toEqual(['Geht nicht']);
      expect(api.semesterPlanLoads).toBe(vorher);
    });
  });

  // Kennzeichnet ein Semester als regulaer, Urlaub oder Ausland ueber das Typ-Menue der Kachel
  describe('Semestertyp aendern (setSemesterPlanType)', () => {
    it('setzt den Typ, zeigt Snackbar und laedt neu', () => {
      const { component } = setup();
      const vorher = api.semesterPlanLoads;

      component.setSemesterPlanType(plaene[0], 'URLAUB');

      expect(api.setSemesterPlanTypeCalls).toEqual([[100, 'URLAUB']]);
      expect(snack.messages).toEqual(['Semester 1 wurde als Urlaubssemester gekennzeichnet.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('tut nichts bei einer Luecke', () => {
      const gap = { id: null, semesterLabel: 'Semester X', modules: [] } as unknown as SemesterPlan;
      const { component } = setup();

      component.setSemesterPlanType(gap, 'URLAUB');

      expect(api.setSemesterPlanTypeCalls.length).toBe(0);
    });

    it('zeigt bei einem Fehler die Backend-Meldung und laedt nicht neu (bisheriger Typ bleibt)', () => {
      const { component } = setup((a) => {
        a.setSemesterPlanType$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Enthält noch Module' } }));
      });
      const vorher = api.semesterPlanLoads;

      component.setSemesterPlanType(plaene[0], 'URLAUB');

      expect(snack.messages).toEqual(['Enthält noch Module']);
      expect(api.semesterPlanLoads).toBe(vorher);
    });
  });

  // Deaktivierungs-Bedingung und Aufruf des globalen "Plan leeren"-Buttons
  describe('Plan leeren (canClearEnrollments/confirmClearEnrollments)', () => {
    it('ist aktiv, wenn mindestens eine ungesperrte Belegung ohne Pruefungsversuch existiert', () => {
      const { component } = setup((a) => { a.plans$ = of([planUngesperrtMitEntfernbaremModul]); });
      expect(component.removal.canClearEnrollments()).toBe(true);
    });

    it('ist inaktiv, wenn alle Plaene gesperrt sind', () => {
      const { component } = setup((a) => { a.plans$ = of([planGesperrtMitModulen]); });
      expect(component.removal.canClearEnrollments()).toBe(false);
    });

    it('ist inaktiv, wenn alle Belegungen bereits einen Pruefungsversuch haben', () => {
      const { component } = setup((a) => { a.plans$ = of([planUngesperrtOhneEntfernbareModule]); });
      expect(component.removal.canClearEnrollments()).toBe(false);
    });

    it('ist inaktiv, wenn es gar keine Plaene oder Belegungen gibt', () => {
      const { component } = setup((a) => { a.plans$ = of([planLeerLetztes]); });
      expect(component.removal.canClearEnrollments()).toBe(false);
    });

    it('oeffnet die Sicherheitsabfrage und leert danach ueber den Bulk-Endpunkt', () => {
      const { component } = setup(
        (a) => {
          a.plans$ = of([planUngesperrtMitEntfernbaremModul]);
          a.clearEnrollments$ = of({ removedCount: 1 });
        },
      );
      const vorher = api.semesterPlanLoads;

      component.removal.confirmClearEnrollments();

      expect(confirmService.confirmed.length).toBe(1);
      expect(api.clearEnrollmentsCalls).toBe(1);
      expect(snack.messages).toEqual(['Deine Semesterpläne wurden geleert.']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });

    it('zeigt beim Leeren Ladebalken an den ungesperrten Semestern und sperrt den Button bis nach dem Neuladen', () => {
      const clear$ = new Subject<ClearEnrollmentsResponse>();
      const { component, fixture } = setup((a) => {
        a.plans$ = of([planUngesperrtMitEntfernbaremModul, planGesperrtMitModulen]);
        a.clearEnrollments$ = clear$;
      });
      const bannerButton = (): HTMLButtonElement => fixture.nativeElement.querySelector('.module-planner-header-actions button');

      component.removal.confirmClearEnrollments();
      fixture.detectChanges();

      expect(component.isSaving(planUngesperrtMitEntfernbaremModul)).toBe(true);
      expect(component.isSaving(planGesperrtMitModulen)).toBe(false); // gesperrte werden nicht geleert
      expect(bannerButton().disabled).toBe(true);
      expect(bannerButton().textContent).toContain('Wird geleert');

      component.removal.confirmClearEnrollments(); // zweiter Klick waehrend des Leerens
      expect(api.clearEnrollmentsCalls).toBe(1);

      clear$.next({ removedCount: 1 });
      fixture.detectChanges();

      expect(component.isSaving(planUngesperrtMitEntfernbaremModul)).toBe(false);
      expect(component.removal.isClearingAll()).toBe(false);
      expect(bannerButton().textContent).toContain('Alle Semesterpläne leeren');
    });

    it('nimmt Ladebalken und Sperre auch nach einem Fehler wieder weg', () => {
      const { component } = setup((a) => {
        a.plans$ = of([planUngesperrtMitEntfernbaremModul]);
        a.clearEnrollments$ = throwError(() => new HttpErrorResponse({ status: 500 }));
      });

      component.removal.confirmClearEnrollments();

      expect(component.isSaving(planUngesperrtMitEntfernbaremModul)).toBe(false);
      expect(component.removal.isClearingAll()).toBe(false);
    });

    it('tut nichts, wenn es nichts zu leeren gibt', () => {
      const { component } = setup((a) => { a.plans$ = of([planGesperrtMitModulen]); });

      component.removal.confirmClearEnrollments();

      expect(confirmService.confirmed.length).toBe(0);
      expect(api.clearEnrollmentsCalls).toBe(0);
    });

    it('leert NICHT, wenn die Sicherheitsabfrage abgebrochen wird', () => {
      const { component } = setup(
        (a) => { a.plans$ = of([planUngesperrtMitEntfernbaremModul]); },
        (c) => { c.result$ = of(false); },
      );

      component.removal.confirmClearEnrollments();

      expect(api.clearEnrollmentsCalls).toBe(0);
    });

    it('zeigt bei einem Fehler die Backend-Meldung und laedt trotzdem neu', () => {
      const { component } = setup((a) => {
        a.plans$ = of([planUngesperrtMitEntfernbaremModul]);
        a.clearEnrollments$ = throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Konflikt beim Leeren' } }));
      });
      const vorher = api.semesterPlanLoads;

      component.removal.confirmClearEnrollments();

      expect(snack.messages).toEqual(['Konflikt beim Leeren']);
      expect(api.semesterPlanLoads).toBe(vorher + 1);
    });
  });

  // Der globale Button im Header ist an canClearEnrollments gebunden
  describe('"Plan leeren"-Button im Header', () => {
    it('ist deaktiviert, wenn canClearEnrollments() false ist', () => {
      const { fixture } = setup((a) => { a.plans$ = of([planGesperrtMitModulen]); });
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.module-planner-header-actions button');
      expect(button.disabled).toBe(true);
    });

    it('ist aktiv und ruft confirmClearEnrollments auf, wenn es etwas zu leeren gibt', () => {
      const { fixture, component } = setup((a) => { a.plans$ = of([planUngesperrtMitEntfernbaremModul]); });
      const spy = vi.spyOn(component.removal, 'confirmClearEnrollments');
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.module-planner-header-actions button');

      expect(button.disabled).toBe(false);
      button.click();

      expect(spy).toHaveBeenCalled();
    });
  });

  describe('Voraussetzungen im Plan', () => {
    // Programmierung 1 (Modul 1) im 1. Semester ist notwendige Voraussetzung fuer Datenbanken (Modul 2) im 2. Semester
    const prog1 = { id: 10, semesterPlanId: 100, moduleId: 1, moduleName: 'Programmierung 1', ects: 6, weeklyHours: 6, hasExamAttempt: false };
    const datenbanken = { id: 40, semesterPlanId: 200, moduleId: 2, moduleName: 'Datenbanken', ects: 5, weeklyHours: 4, hasExamAttempt: false };
    const plaeneMitVoraussetzung = [
      { id: 100, semesterId: 1, semesterLabel: 'Semester 1', modules: [prog1], locked: false, semesterPlanType: 'REGULAER' },
      { id: 200, semesterId: 2, semesterLabel: 'Semester 2', modules: [datenbanken], locked: false, semesterPlanType: 'REGULAER' },
      { id: 300, semesterId: 3, semesterLabel: 'Semester 3', modules: [], locked: false, semesterPlanType: 'REGULAER' },
    ] as SemesterPlan[];
    const cards = (fixture: ReturnType<typeof setup>['fixture']): SemesterPlanCard[] =>
      fixture.debugElement.queryAll(By.directive(SemesterPlanCard)).map((el) => el.componentInstance);

    function setupMitVoraussetzung(prepareConfirm?: (c: FakeConfirmService) => void, preparePrerequisites?: (p: FakeModulePrerequisitesApi) => void) {
      return setup((a) => (a.plans$ = of(plaeneMitVoraussetzung)), prepareConfirm, undefined, preparePrerequisites);
    }

    // Pruefergebnis des Backends: Programmierung 1 ist in Ordnung, Datenbanken fehlt Programmierung 1
    const geprueft: EnrollmentPrerequisites[] = [
      { enrollmentId: 10, semesterPlanId: 100, moduleId: 1, moduleNumber: 'B11', moduleName: 'Programmierung 1', ectsPrerequisites: [], modulePrerequisites: [] },
      {
        enrollmentId: 40, semesterPlanId: 200, moduleId: 2, moduleNumber: 'B63', moduleName: 'Datenbanken', ectsPrerequisites: [],
        modulePrerequisites: [{
          moduleId: 1, moduleNumber: 'B11', moduleName: 'Programmierung 1', prerequisiteMode: 'NOTWENDIG',
          enrollmentStatus: 'OFFEN', semesterLabel: null, fulfilled: false, newlyBroken: false,
        }],
      },
    ];

    it('prueft alle Plaene mit einer Anfrage und zeigt nur in Semestern mit geprueften Modulen ein Icon', async () => {
      const { fixture } = setupMitVoraussetzung(undefined, (p) => (p.check$ = of(geprueft)));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(prerequisitesApi.checkCalls).toEqual([[]]);
      expect(cards(fixture).map((card) => card.prerequisiteStatus()?.status)).toEqual(['ok', 'required', undefined]);
      expect(cards(fixture)[1].prerequisiteStatus()?.tooltip).toBe('Datenbanken\n• notwendig: Programmierung 1');
    });

    it('prueft nach dem Neuladen der Plaene erneut', async () => {
      const { fixture, component } = setupMitVoraussetzung();
      await fixture.whenStable();

      api.plans$ = of([...plaeneMitVoraussetzung]);
      component['store'].loadSemesterPlans();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(prerequisitesApi.checkCalls).toEqual([[], []]);
    });

    it('zeigt kein Icon, wenn die Pruefung fehlschlaegt', async () => {
      const { fixture } = setupMitVoraussetzung(undefined, (p) => (p.check$ = throwError(() => new HttpErrorResponse({ status: 500 }))));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(cards(fixture).map((card) => card.prerequisiteStatus())).toEqual([undefined, undefined, undefined]);
    });

    // Antwort des Backends, wenn Datenbanken durch die Aenderung Programmierung 1 verliert
    const datenbankenVerliertProg1 = geprueft.map((check) => ({
      ...check, modulePrerequisites: check.modulePrerequisites.map((p) => ({ ...p, newlyBroken: true })),
    }));
    const mitVerlust = (p: FakeModulePrerequisitesApi) => (p.check$ = of(datenbankenVerliertProg1));
    const warnung = [{ heading: 'Dadurch fehlen notwendige Voraussetzungen für:', items: [{ text: 'Datenbanken (Semester 2)', info: 'Es fehlt dann: Programmierung 1' }] }];

    it('verschiebt ohne Dialog, wenn keine notwendige Voraussetzung verloren geht', () => {
      // Datenbanken fehlt schon vorher etwas (newlyBroken false): kein Grund fuer den Dialog
      const { component } = setupMitVoraussetzung(undefined, (p) => (p.check$ = of(geprueft)));

      component.moveEnrollment(datenbanken, 200, plaeneMitVoraussetzung[2]);

      expect(prerequisitesApi.checkCalls.at(-1)).toEqual([{ enrollmentId: 40, targetSemesterPlanId: 300 }]);
      expect(confirmService.confirmed).toEqual([]);
      expect(api.moveCalls).toEqual([[200, 40, 300]]);
    });

    it('fragt vor dem Verschieben nach, wenn ein Modul seine Voraussetzung verliert, und verschiebt bei Abbrechen nicht', () => {
      const { component } = setupMitVoraussetzung((c) => (c.result$ = of(false)), mitVerlust);

      component.moveEnrollment(prog1, 100, plaeneMitVoraussetzung[2]);

      expect(confirmService.confirmed).toEqual([expect.objectContaining({ confirmText: 'Trotzdem verschieben', sections: warnung })]);
      expect(api.moveCalls).toEqual([]);
    });

    it('verschiebt nach "Trotzdem verschieben"', () => {
      const { component } = setupMitVoraussetzung(undefined, mitVerlust);

      component.moveEnrollment(prog1, 100, plaeneMitVoraussetzung[2]);

      expect(api.moveCalls).toEqual([[100, 10, 300]]);
    });

    it('nennt beim Entfernen die betroffenen Module und fragt "Trotzdem entfernen"', () => {
      const { component } = setupMitVoraussetzung(undefined, mitVerlust);

      component.confirmDeleteEnrollment(prog1, plaeneMitVoraussetzung[0]);

      expect(prerequisitesApi.checkCalls.at(-1)).toEqual([{ enrollmentId: 10 }]);
      expect(confirmService.confirmed).toEqual([expect.objectContaining({ confirmText: 'Trotzdem entfernen', sections: warnung })]);
      expect(api.deleteCalls).toEqual([[100, 10]]);
    });

    it('fragt beim Entfernen wie bisher, wenn nichts betroffen ist', () => {
      const { component } = setupMitVoraussetzung();

      component.confirmDeleteEnrollment(datenbanken, plaeneMitVoraussetzung[1]);

      expect(confirmService.confirmed).toEqual([expect.objectContaining({ confirmText: 'Entfernen', sections: [] })]);
    });

    it('nennt beim Leeren eines Semesters die betroffenen Module', () => {
      const { component } = setupMitVoraussetzung(undefined, mitVerlust);

      component.removal.confirmClearSemesterPlan(plaeneMitVoraussetzung[0]);

      expect(prerequisitesApi.checkCalls.at(-1)).toEqual([{ enrollmentId: 10 }]);
      expect(confirmService.confirmed).toEqual([expect.objectContaining({ confirmText: 'Trotzdem entfernen', sections: warnung })]);
    });

    it('zeigt waehrend der Pruefung den Ladebalken und ignoriert einen zweiten Klick', () => {
      const pruefung = new Subject<EnrollmentPrerequisites[]>();
      const { component } = setupMitVoraussetzung((c) => (c.result$ = of(false)), (p) => (p.check$ = pruefung));
      const vorher = prerequisitesApi.checkCalls.length;

      component.confirmDeleteEnrollment(prog1, plaeneMitVoraussetzung[0]);
      component.confirmDeleteEnrollment(prog1, plaeneMitVoraussetzung[0]);

      expect(prerequisitesApi.checkCalls.length).toBe(vorher + 1);
      expect(component.isSaving(plaeneMitVoraussetzung[0])).toBe(true);

      pruefung.next([]);

      expect(confirmService.confirmed.length).toBe(1);
      expect(component.isSaving(plaeneMitVoraussetzung[0])).toBe(false);
    });

    it('zeigt den Ladebalken nach der Pruefung weiter, solange verschoben wird', () => {
      const { component } = setupMitVoraussetzung();
      api.update$ = NEVER;

      component.moveEnrollment(prog1, 100, plaeneMitVoraussetzung[2]);

      expect(component.isSaving(plaeneMitVoraussetzung[0])).toBe(true);
      expect(component.isSaving(plaeneMitVoraussetzung[2])).toBe(true);
    });

    it('aendert nichts und zeigt eine Fehlermeldung, wenn die Pruefung fehlschlaegt', () => {
      const { component } = setupMitVoraussetzung(undefined, (p) => (p.check$ = throwError(() => new HttpErrorResponse({ status: 500 }))));

      component.moveEnrollment(prog1, 100, plaeneMitVoraussetzung[2]);
      component.confirmDeleteEnrollment(prog1, plaeneMitVoraussetzung[0]);
      component.removal.confirmClearSemesterPlan(plaeneMitVoraussetzung[0]);

      expect(confirmService.confirmed).toEqual([]);
      expect(api.moveCalls).toEqual([]);
      expect(api.deleteCalls).toEqual([]);
      expect(snack.messages).toEqual(Array(3).fill('Die Voraussetzungen konnten nicht geprüft werden. Bitte versuche es erneut.'));
    });
  });
});
