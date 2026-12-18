import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonToggleHarness } from '@angular/material/button-toggle/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, of } from 'rxjs';
import { ExamAttempt, ModuleExamOverview } from '../../models/exam-attempt';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { API_URL } from '../../services/api.config';
import { ConfirmDialogData, ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import {
  ExamAttemptDialogData,
  ExamAttemptDialogResult,
  ExamAttemptDialogService,
} from './exam-attempt-dialog/exam-attempt-dialog';
import { ExamAttempts } from './exam-attempts';

const module: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: null, ects: 5, weeklyHours: 4,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true, recommendedSemester: 1,
};
const overview: ModuleExamOverview = {
  moduleNumber: 'B11', moduleName: 'Programmierung 1', gradable: true, usedAttempts: 1, remainingAttempts: 3,
  moduleExamStatus: 'NOCH_NICHT_BESTANDEN', critical: false, examAttempts: [],
};

// B11 (id 1) ist im WiSe eingeplant, B20 nicht
const unplannedModule: Module = { ...module, id: 2, moduleNumber: 'B20' };
const plans: SemesterPlan[] = [
  {
    id: 3, semesterId: 1, semesterLabel: 'WiSe 2026/27', locked: false,
    modules: [{ id: 42, semesterPlanId: 3, moduleId: 1, moduleName: 'Programmierung 1', ects: 5, weeklyHours: 4, hasExamAttempt: true }],
  },
  { id: 4, semesterId: 2, semesterLabel: 'SoSe 2027', modules: [], locked: false },
];
const attempt: ExamAttempt = {
  id: 7, enrollmentId: 42, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN',
};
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
  const tiles = () => Array.from(el().querySelectorAll('li.tile'));
  const button = (index: number) => tiles()[index].querySelector<HTMLButtonElement>('button[mat-flat-button]')!;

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

  function load(modules: Module[], overviews: ModuleExamOverview[], semesterPlans = plans): void {
    httpMock.expectOne(`${API_URL}/modules`).flush(modules);
    httpMock.expectOne(`${API_URL}/exam-attempts/by-module`).flush(overviews);
    httpMock.expectOne(`${API_URL}/semesterplans`).flush(semesterPlans);
    httpMock.expectOne(`${API_URL}/grades`).flush([1.3, 5]);
    fixture.detectChanges();
  }

  it('zeigt den Banner und waehrend des Ladens einen Hinweis', () => {
    expect(el().querySelector('.pi-banner h1')!.textContent).toContain('Prüfungsversuche');
    expect(el().textContent).toContain('Module werden geladen');
    load([], []);
  });

  it('erklaert am Info-Icon im Banner die Anzahl der Versuche aus den Daten', () => {
    const ungraded = { ...overview, moduleNumber: 'B20', gradable: false, remainingAttempts: null };
    load([module], [ungraded, { ...overview, remainingAttempts: 2 }]);

    const info = el().querySelector('app-page-banner .info-icon')!.getAttribute('aria-label');
    expect(info).toContain('Pro benotetem Modul hast du höchstens 3 Versuche.');
  });

  it('geht von 4 Versuchen aus, solange es keinen Versuch bei einem benoteten Modul gibt', () => {
    load([module], []);

    expect(el().querySelector('app-page-banner .info-icon')!.getAttribute('aria-label')).toContain('höchstens 4 Versuche');
    expect(tiles()[0].querySelectorAll('.dot-open').length).toBe(4);
  });

  describe('Punkte pro Versuch', () => {
    const dots = (index: number) =>
      Array.from(tiles()[index].querySelectorAll('.dot')).map((dot) => dot.className.replace('dot dot-', ''));
    const failed = { id: 1, enrollmentId: 42, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN' as const };
    const passed = { ...failed, id: 2, attemptNumber: 2, grade: 1.3, passed: true, status: 'BESTANDEN' as const };

    it('zeigt genutzte Versuche farbig und offene leer', () => {
      load([module], [{ ...overview, usedAttempts: 1, remainingAttempts: 3, examAttempts: [failed] }]);

      expect(dots(0)).toEqual(['failed', 'open', 'open', 'open']);
      expect(tiles()[0].querySelector('.dots')!.getAttribute('aria-label')).toBe('1 von 4 Versuchen genutzt, Ergebnisse: 5,0');
    });

    it('zeigt unter jedem genutzten Versuch die Note', () => {
      load([module], [{ ...overview, usedAttempts: 2, remainingAttempts: 2, examAttempts: [failed, passed] }]);

      const grades = Array.from(tiles()[0].querySelectorAll('.attempt')).map((a) => a.textContent!.trim());
      expect(grades).toEqual(['5,0', '1,3', '', '']);
    });

    it('graut nach dem Bestehen die uebrigen Punkte aus', () => {
      load([module], [{ ...overview, usedAttempts: 2, remainingAttempts: 2, moduleExamStatus: 'BESTANDEN', examAttempts: [failed, passed] }]);

      expect(dots(0)).toEqual(['failed', 'passed', 'locked', 'locked']);
    });

    it('zeigt bei Modulen ohne Versuch so viele leere Punkte, wie es Versuche gibt', () => {
      load([module, { ...module, id: 2, moduleNumber: 'B20' }], [overview]);

      expect(dots(1)).toEqual(['open', 'open', 'open', 'open']);
      expect(tiles()[1].querySelector('.dots')!.getAttribute('aria-label')).toBe('0 von 4 Versuchen genutzt');
    });

    it('zeigt bei unbenoteten Modulen nur die genutzten Versuche, darunter ✓ oder ✗', () => {
      const ungraded = [{ ...failed, grade: null }, { ...passed, grade: null }];
      load(
        [{ ...module, gradable: false }],
        [{ ...overview, gradable: false, usedAttempts: 2, remainingAttempts: null, examAttempts: ungraded }],
      );

      expect(dots(0)).toEqual(['failed', 'passed']);
      const labels = Array.from(tiles()[0].querySelectorAll('.attempt')).map((a) => a.textContent!.trim());
      expect(labels).toEqual(['✗', '✓']);
      expect(tiles()[0].querySelector('.dots')!.getAttribute('aria-label')).toBe(
        '2 Versuche genutzt, Ergebnisse: nicht bestanden und bestanden',
      );
    });

    it('zeigt bei unbenoteten Modulen nur die letzten 4 Versuche als Punkte, nennt aber alle', () => {
      const attempts = [
        ...[1, 2, 3, 4, 5].map((n) => ({ ...failed, id: n, attemptNumber: n, grade: null })),
        { ...passed, id: 6, attemptNumber: 6, grade: null },
      ];
      load(
        [{ ...module, gradable: false }],
        [{ ...overview, gradable: false, usedAttempts: 6, remainingAttempts: null, examAttempts: attempts }],
      );

      expect(dots(0)).toEqual(['failed', 'failed', 'failed', 'passed']);
      expect(tiles()[0].querySelector('.dots')!.getAttribute('aria-label')).toBe(
        '6 Versuche genutzt, Ergebnisse: ' + Array(5).fill('nicht bestanden').join(' und ') + ' und bestanden',
      );
    });
  });

  it('zeigt eine Fehlermeldung, wenn das Laden fehlschlaegt', () => {
    httpMock.expectOne(`${API_URL}/exam-attempts/by-module`);
    httpMock.expectOne(`${API_URL}/semesterplans`);
    httpMock.expectOne(`${API_URL}/grades`);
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

  it('laesst lange Modulnamen nach einem Schraegstrich umbrechen', () => {
    load([{ ...module, name: 'Rechnerarchitektur/Betriebssysteme' }], []);

    expect(tiles()[0].querySelector('h3')!.textContent).toBe('Rechnerarchitektur/\u200BBetriebssysteme');
  });

  it('ordnet den Stand ueber die Modulnummer zu', () => {
    load([module, { ...module, id: 2, moduleNumber: 'B20' }], [overview]);

    expect(tiles()[0].textContent).toContain('Noch 3 Versuche');
    expect(tiles()[1].textContent).toContain('Noch kein Versuch');
  });

  const cases: [string, string, Partial<ModuleExamOverview>][] = [
    ['Bestanden', 'success', { moduleExamStatus: 'BESTANDEN' }],
    ['Endgültig nicht bestanden', 'error', { moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN' }],
    ['Kritisch – letzter Versuch', 'warning', { remainingAttempts: 1, critical: true }],
    ['Noch nicht bestanden', 'info', { gradable: false, remainingAttempts: null }],
  ];
  for (const [label, style, changes] of cases) {
    it(`zeigt den Stand "${label}"`, () => {
      load([module], [{ ...overview, ...changes }]);

      expect(tiles()[0].querySelector(`.chip-${style} .mdc-evolution-chip__text-label`)!.textContent!.trim()).toBe(label);
    });
  }

  it('warnt mit den Namen aller Module, die nur noch einen Versuch haben', () => {
    const critical = { ...overview, remainingAttempts: 1, critical: true };
    load(
      [module, { ...module, id: 2, moduleNumber: 'B12', name: 'Mathematik' }],
      [critical, { ...critical, moduleNumber: 'B12' }],
    );

    expect(el().querySelector('[role=alert]')!.textContent).toContain('Programmierung 1, Mathematik: letzter Versuch.');
  });

  it('zeigt keine Warnung, wenn kein Modul kritisch ist', () => {
    load([module], [overview]);

    expect(el().querySelector('[role=alert]')).toBeNull();
  });

  describe('Suche und Filter', () => {
    const numbers = () => tiles().map((tile) => tile.querySelector('.pi-mod-code')!.textContent);

    function search(text: string): void {
      const field = el().querySelector('input')!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    const select = (id: string) =>
      TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness.with({ selector: `#${id}` }));
    const gradingToggle = (text: string) =>
      TestbedHarnessEnvironment.loader(fixture).getHarness(MatButtonToggleHarness.with({ text }));
    const toggle = async (text: string) => (await gradingToggle(text)).toggle();
    const choose = async (id: string, text: string) => (await select(id)).clickOptions({ text });

    beforeEach(() => {
      // Festes Datum im WiSe 2026/27, sonst haengt "(aktuell)" vom Tag des Testlaufs ab
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 1) });
      load(
        [
          module,
          { ...module, id: 2, moduleNumber: 'B21', name: 'Datenbanken', recommendedSemester: 2 },
          { ...module, id: 3, moduleNumber: 'B22', name: 'Projekt', shortName: 'PRJ', recommendedSemester: 2, gradable: false },
        ],
        [],
      );
    });

    afterEach(() => vi.useRealTimers());

    it('sucht nach Modulnummer oder Name, ohne auf Gross- und Kleinschreibung zu achten', () => {
      search('b2');
      expect(numbers()).toEqual(['B21', 'B22']);
      search(' DATEN ');
      expect(numbers()).toEqual(['B21']);
    });

    it('sucht nach dem Kuerzel, auch wenn andere Module keins haben', () => {
      search('prj');
      expect(numbers()).toEqual(['B22']);
    });

    it('bietet die eigenen Semester an und zeigt nur die dort eingeplanten Module', async () => {
      const semesterFilter = await select('semester-filter');
      await semesterFilter.open();
      const options = await semesterFilter.getOptions();
      expect(await Promise.all(options.map((option) => option.getText()))).toEqual([
        'Alle Semester', 'WiSe 2026/27 (aktuell)', 'SoSe 2027',
      ]);

      await choose('semester-filter', 'WiSe 2026/27 (aktuell)');
      expect(numbers()).toEqual(['B11']);
      expect(await semesterFilter.getValueText()).toBe('WiSe 2026/27');
      await choose('semester-filter', 'SoSe 2027');
      expect(numbers()).toEqual([]);
      await choose('semester-filter', 'Alle Semester');
      expect(numbers()).toEqual(['B11', 'B21', 'B22']);
    });

    it('filtert nach benotet und unbenotet, zeigt bei beiden oder keinem alle Module', async () => {
      await toggle('Unbenotet');
      expect(numbers()).toEqual(['B11', 'B21']);
      await toggle('Benotet');
      expect(numbers()).toEqual(['B11', 'B21', 'B22']);
      await toggle('Unbenotet');
      expect(numbers()).toEqual(['B22']);
      await toggle('Benotet');
      expect(numbers()).toEqual(['B11', 'B21', 'B22']);
    });

    it('filtert nach dem Stand, Offen schliesst kritische und Module ohne Versuch ein', async () => {
      const attempt = { id: 1, enrollmentId: 42, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN' as const };
      fixture.componentInstance.loadModules(); // neu laden, diesmal mit Versuchen
      load(
        [
          module, { ...module, id: 2, moduleNumber: 'B21' }, { ...module, id: 3, moduleNumber: 'B22' },
          { ...module, id: 4, moduleNumber: 'B23' }, { ...module, id: 5, moduleNumber: 'B24' },
        ],
        [
          { ...overview, examAttempts: [attempt] },
          { ...overview, moduleNumber: 'B21', usedAttempts: 3, remainingAttempts: 1, critical: true, examAttempts: [attempt] },
          { ...overview, moduleNumber: 'B22', moduleExamStatus: 'BESTANDEN', examAttempts: [attempt] },
          { ...overview, moduleNumber: 'B24', moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN', examAttempts: [attempt] },
        ],
      );
      const expected: Record<string, string[]> = {
        Kritisch: ['B21'], Offen: ['B11', 'B21', 'B23'], Bestanden: ['B22'],
        Alle: ['B11', 'B21', 'B22', 'B23', 'B24'],
      };

      for (const [label, modules] of Object.entries(expected)) {
        await choose('status-filter', label);
        expect(numbers()).toEqual(modules);
      }
    });

    it('zeigt im geschlossenen Statusfilter "Status", solange Alle gewaehlt ist, sonst die Auswahl', async () => {
      const statusFilter = await select('status-filter');
      expect(await statusFilter.getValueText()).toBe('Status');

      await choose('status-filter', 'Kritisch');
      expect(await statusFilter.getValueText()).toBe('Kritisch');
    });

    it('kombiniert Suche und Filter und sagt, wenn nichts passt', async () => {
      await choose('semester-filter', 'WiSe 2026/27 (aktuell)');
      await toggle('Unbenotet');
      expect(numbers()).toEqual(['B11']);

      search('Projekt');
      expect(el().querySelector('.module-list')!.textContent).toContain('Keine Module gefunden.');
    });

    it('setzt Suche und alle Filter zurueck', async () => {
      const reset = () => el().querySelector<HTMLButtonElement>('.reset')!;
      expect(reset().getAttribute('aria-disabled')).toBe('true');

      await choose('semester-filter', 'WiSe 2026/27 (aktuell)');
      await toggle('Benotet');
      await choose('status-filter', 'Bestanden');
      search('b2');
      expect(numbers()).toEqual([]);

      reset().click();
      fixture.detectChanges();
      expect(numbers()).toEqual(['B11', 'B21', 'B22']);
      expect(el().querySelector('input')!.value).toBe('');
      expect(await (await select('status-filter')).getValueText()).toBe('Status');
      expect(await (await gradingToggle('Benotet')).isChecked()).toBe(true);
      expect(reset().getAttribute('aria-disabled')).toBe('true');
    });
  });

  describe('Eintragen', () => {
    const createUrl = `${API_URL}/semesterplans/3/enrollments/42/exam-attempts`;
    const enrollUrl = `${API_URL}/semesterplans/3/enrollments`;

    it('traegt den Versuch zur vorhandenen Belegung ein und laedt neu', () => {
      load([module], []);
      dialog.result$ = of({ action: 'create', semester: 'ALREADY_PLANNED', request });

      button(0).click();

      expect(dialog.opened[0]).toMatchObject({ module, isPlanned: true, grades: [1.3, 5] });
      const req = httpMock.expectOne(createUrl);
      expect(req.request.body).toEqual(request);
      req.flush({});
      load([module], [{ ...overview, moduleExamStatus: 'BESTANDEN' }]);
      expect(tiles()[0].textContent).toContain('Bestanden');
      expect(snackBar.messages).toEqual(['Der Versuch wurde eingetragen.']);
    });

    it('speichert nichts, wenn der Dialog abgebrochen wird', () => {
      load([module], []);
      button(0).click();
      httpMock.expectNone(createUrl);
    });

    it('zeigt die Meldung des Backends, wenn der Versuch abgelehnt wird', () => {
      load([module], []);
      dialog.result$ = of({ action: 'create', semester: 'ALREADY_PLANNED', request });

      button(0).click();
      httpMock
        .expectOne(createUrl)
        .flush({ message: 'Abgelehnt.' }, { status: 400, statusText: 'Bad Request' });

      expect(snackBar.messages).toEqual(['Abgelehnt.']);
    });

    it('plant ein nicht eingeplantes Modul zuerst ein und bietet nur Semester im Turnus an', () => {
      load([unplannedModule], []);
      dialog.result$ = of({ action: 'create', semester: 3, request });

      button(0).click();

      expect(dialog.opened[0].isPlanned).toBe(false);
      expect(dialog.opened[0].assignableSemesterPlans.map((plan) => plan.id)).toEqual([3]);
      const enrollReq = httpMock.expectOne(enrollUrl);
      expect(enrollReq.request.body).toEqual({ moduleId: 2 });
      enrollReq.flush({ id: 99 });
      httpMock.expectOne(`${enrollUrl}/99/exam-attempts`).flush({});
      load([unplannedModule], []);
    });

    it('bietet gesperrte Semester nicht an', () => {
      load([unplannedModule], [], [{ ...plans[0], locked: true }, { ...plans[0], id: 5 }]);

      button(0).click();

      expect(dialog.opened[0].assignableSemesterPlans.map((plan) => plan.id)).toEqual([5]);
    });

    it('legt ein Semester an, wenn es kein passendes gibt, und plant das Modul dort ein', () => {
      load([{ ...unplannedModule, cycle: 'SOSE' }], []);
      dialog.result$ = of({ action: 'create', semester: 'CREATE_SEMESTER', request });

      button(0).click();
      const createPlan = () => httpMock.expectOne({ method: 'POST', url: `${API_URL}/semesterplans` });
      createPlan().flush({ ...plans[0], id: 8, semesterLabel: 'WiSe 2027/28' }); // passt nicht zum Turnus
      createPlan().flush({ ...plans[1], id: 9, semesterLabel: 'SoSe 2028' });
      httpMock.expectOne(`${API_URL}/semesterplans/9/enrollments`).flush({ id: 99 });
      httpMock.expectOne(`${API_URL}/semesterplans/9/enrollments/99/exam-attempts`).flush({});
      load([unplannedModule], []);
    });

    it('zeigt den Fehler und laedt neu, wenn das Einplanen scheitert', () => {
      load([unplannedModule], []);
      dialog.result$ = of({ action: 'create', semester: 3, request });

      button(0).click();
      httpMock
        .expectOne(enrollUrl)
        .flush({ message: 'Nicht angeboten.' }, { status: 409, statusText: 'Conflict' });

      expect(snackBar.messages).toEqual(['Nicht angeboten.']);
      load([unplannedModule], []);
    });

    it('sagt, dass das Modul eingeplant wurde, wenn danach der Versuch scheitert', () => {
      load([unplannedModule], []);
      dialog.result$ = of({ action: 'create', semester: 3, request });

      button(0).click();
      httpMock.expectOne(enrollUrl).flush({ id: 99 });
      httpMock
        .expectOne(`${enrollUrl}/99/exam-attempts`)
        .flush(null, { status: 500, statusText: 'Server Error' });

      expect(snackBar.messages[0]).toContain('Das Modul wurde eingeplant, aber');
      load([unplannedModule], []);
    });
  });

  describe('Bearbeiten', () => {
    const attemptUrl = `${API_URL}/exam-attempts/7`;
    const withAttempt = { ...overview, examAttempts: [attempt] };
    const editButton = () => el().querySelector<HTMLButtonElement>('.tile button[mat-stroked-button]');

    it('zeigt pro Modul einen Button, der zum Stand passt', () => {
      const passed = { ...withAttempt, moduleNumber: 'B30', moduleExamStatus: 'BESTANDEN' as const };
      load([module, unplannedModule, { ...module, id: 3, moduleNumber: 'B30' }], [withAttempt, passed]);

      const buttons = tiles().map((tile) =>
        Array.from(tile.querySelectorAll('button .mdc-button__label')).map((label) => label.textContent!.trim()),
      );
      expect(buttons).toEqual([['Noch einen Versuch eintragen'], ['Eintragen'], ['Bearbeiten']]);
    });

    it('bietet im Dialog nur dann einen neuen Versuch an, wenn noch einer moeglich ist', () => {
      const passed = { ...withAttempt, moduleNumber: 'B20', moduleExamStatus: 'BESTANDEN' as const };
      load([module, unplannedModule], [withAttempt, passed]);

      tiles().forEach((tile) => tile.querySelector('button')!.click());

      expect(dialog.opened.map((data) => data.canAddAttempt)).toEqual([true, false]);
    });

    it('traegt einen weiteren Versuch ein', () => {
      load([module], [withAttempt]);
      dialog.result$ = of({ action: 'create', semester: 'ALREADY_PLANNED', request });

      editButton()!.click();

      const req = httpMock.expectOne(`${API_URL}/semesterplans/3/enrollments/42/exam-attempts`);
      expect(req.request.body).toEqual(request);
      req.flush({});
      load([module], [withAttempt]);
      expect(snackBar.messages).toEqual(['Der Versuch wurde eingetragen.']);
    });

    it('aendert die Note und laedt neu', () => {
      load([module], [withAttempt]);
      dialog.result$ = of({ action: 'update', attempt, request });

      editButton()!.click();

      expect(dialog.opened[0]).toMatchObject({ attempts: [attempt], semesterPlans: plans });
      const req = httpMock.expectOne({ method: 'PUT', url: attemptUrl });
      expect(req.request.body).toEqual(request);
      req.flush({});
      load([module], [withAttempt]);
      expect(snackBar.messages).toEqual(['Der Versuch wurde geändert.']);
    });

    it('zeigt die Meldung des Backends, wenn die Aenderung abgelehnt wird', () => {
      load([module], [withAttempt]);
      dialog.result$ = of({ action: 'update', attempt, request });

      editButton()!.click();
      httpMock
        .expectOne(attemptUrl)
        .flush({ message: 'Abgelehnt.' }, { status: 400, statusText: 'Bad Request' });

      expect(snackBar.messages).toEqual(['Abgelehnt.']);
    });

    it('loescht einen Versuch erst nach der Sicherheitsabfrage', () => {
      load([module], [withAttempt]);
      dialog.result$ = of({ action: 'delete', attempt });

      confirmService.answer = false;
      editButton()!.click();
      expect(confirmService.asked[0].message).toBe('Versuch 1 von Programmierung 1 wirklich löschen?');
      httpMock.expectNone(attemptUrl);

      confirmService.answer = true;
      editButton()!.click();
      httpMock.expectOne({ method: 'DELETE', url: attemptUrl }).flush(null);
      load([module], []);
      expect(snackBar.messages).toEqual(['Der Versuch wurde gelöscht.']);
      expect(editButton()).toBeNull();
    });
  });
});
