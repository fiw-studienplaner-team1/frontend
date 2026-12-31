import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { CdkDrag } from '@angular/cdk/drag-drop';
import { Module } from '../../../models/module';
import { Enrollment, SemesterPlan, SemesterStatus } from '../../../models/semester-plan';
import { of } from 'rxjs';
import { DragState } from '../../../shared/drag-state/drag-state';
import { ModuleApi } from '../../../services/module-api';
import { DeleteSemesterPlanAction, SemesterPlanCard } from './semester-plan-card';

const prog1: Module = { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6, moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true };
const db: Module = { id: 2, name: 'Datenbanken', moduleNumber: 'B63', shortName: 'DB', ects: 5, weeklyHours: 4, moduleType: 'PFLICHT', cycle: 'SOSE', moduleForm: 'PÜ', gradable: true };

// hasExamAttempt auf allen Belegungen ergaenzt (Pflichtfeld seit Option B)
const belegungen: Enrollment[] = [
  { id: 10, semesterPlanId: 100, moduleId: 1, moduleName: 'Programmierung 1', ects: 6, weeklyHours: 6, hasExamAttempt: false },
  { id: 11, semesterPlanId: 100, moduleId: 2, moduleName: 'Datenbanken', ects: 5, weeklyHours: 4, hasExamAttempt: false },
];
// locked auf allen Semesterplaenen ergaenzt (Pflichtfeld)
// semesterPlanType auf allen Semesterplaenen ergaenzt (Pflichtfeld, kommt jetzt vom Backend)
const semester1: SemesterPlan = { id: 100, semesterId: 1, semesterLabel: 'WiSe 2026/27', modules: belegungen, locked: false, semesterPlanType: 'REGULAER' };
const semester2: SemesterPlan = { id: 200, semesterId: 2, semesterLabel: 'WiSe 2027/28', modules: [], locked: false, semesterPlanType: 'REGULAER' };
const semesterSoSe: SemesterPlan = { id: 300, semesterId: 4, semesterLabel: 'SoSe 2028', modules: [], locked: false, semesterPlanType: 'REGULAER' };
const luecke: SemesterPlan = { id: null, semesterId: 3, semesterLabel: 'SoSe 2027', modules: [], locked: false, semesterPlanType: 'REGULAER' };
// gesperrtes Semester fuer die Sperr-Tests
const gesperrtesSemester: SemesterPlan = { id: 400, semesterId: 5, semesterLabel: 'WiSe 2028/29', modules: belegungen, locked: true, semesterPlanType: 'REGULAER' };
// Urlaubssemester fuer die Semestertyp-Tests (Task #20)
const urlaubsSemester: SemesterPlan = { id: 500, semesterId: 6, semesterLabel: 'SoSe 2029', modules: [], locked: false, semesterPlanType: 'URLAUB' };

describe('SemesterPlanCard', () => {
  let fixture: ComponentFixture<SemesterPlanCard>;
  let component: SemesterPlanCard;

  // "canDelete?: boolean" ersetzt durch "deleteSemesterPlanAction?: DeleteSemesterPlanAction" (US #20, vier Zustaende statt zwei)
  function setup(plan: SemesterPlan = semester1, options: {
    moduleById?: ReadonlyMap<number, Module>; status?: SemesterStatus; expanded?: boolean; deleteSemesterPlanAction?: DeleteSemesterPlanAction;
  } = {}) {
    TestBed.configureTestingModule({
      imports: [SemesterPlanCard],
      // Modulnamen sind Links (routerLink) zur Moduldetailseite, dafuer braucht der Test einen Router
      // ModuleColors (Modulfarben) laedt den Katalog ueber die ModuleApi: B11 bekommt Farbe 1, B63 Farbe 2
      providers: [provideRouter([]), { provide: ModuleApi, useValue: { getAllModules: () => of([prog1, db]) } }],
    });
    fixture = TestBed.createComponent(SemesterPlanCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('plan', plan);
    fixture.componentRef.setInput('assignableSemesterPlans', [semester1, semester2]);
    fixture.componentRef.setInput('moduleById', options.moduleById ?? new Map([[1, prog1], [2, db]]));
    fixture.componentRef.setInput('semesterNumber', 1);
    fixture.componentRef.setInput('status', options.status ?? 'FUTURE');
    fixture.componentRef.setInput('expanded', options.expanded ?? true);
    fixture.componentRef.setInput('deleteSemesterPlanAction', options.deleteSemesterPlanAction ?? 'disabled');
    fixture.detectChanges();
  }

  const element = () => fixture.nativeElement as HTMLElement;
  const trashButton = () => element().querySelector('.delete-semester-plan') as HTMLButtonElement;
  // Menue (⋮) der ersten Modulkachel; die Menuepunkte liegen im Overlay, also im document
  const enrollmentMenuButton = () => element().querySelector('.enrollment-menu-button') as HTMLButtonElement | null;
  const menuItem = (text: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-item')).find((b) => b.textContent?.includes(text))!;
  function openEnrollmentMenu(): void {
    enrollmentMenuButton()!.click();
    fixture.detectChanges();
  }
  // "Verschieben nach" oeffnet ein Untermenue; die Ziele sind die Punkte im zuletzt geoeffneten Menue
  function openMoveMenu(): HTMLButtonElement[] {
    openEnrollmentMenu();
    menuItem('Verschieben nach').click();
    fixture.detectChanges();
    const panels = document.querySelectorAll('.mat-mdc-menu-panel');
    return Array.from(panels[panels.length - 1].querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-item'));
  }
  // NEU
  const lockButton = () => element().querySelector('.toggle-locked') as HTMLButtonElement;

  describe('Modul hinzufuegen', () => {
    const addButton = () => element().querySelector('.add-module') as HTMLButtonElement | null;
    const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.add-module-menu .mat-mdc-menu-item'));

    it('listet nur Module, die zum Turnus passen, und meldet das angetippte Modul', () => {
      setup(semester2); // WiSe
      fixture.componentRef.setInput('availableModules', [prog1, db]);
      const added: Module[] = [];
      component.addModule.subscribe((module) => added.push(module));

      addButton()!.click();
      fixture.detectChanges();
      expect(menuItems().map((item) => item.textContent!.trim())).toEqual(['B11 Programmierung 1']);

      menuItems()[0].click();
      expect(added).toEqual([prog1]);
    });

    it('zeigt einen Hinweis, wenn kein Modul passt', () => {
      setup(semesterSoSe);
      fixture.componentRef.setInput('availableModules', [prog1]);
      addButton()!.click();
      fixture.detectChanges();
      expect(menuItems()[0].textContent).toContain('Keine passenden Module');
      expect(menuItems()[0].disabled).toBe(true);
    });

    it('ist beim Speichern gesperrt und fehlt in gesperrten Semestern, Urlaubssemestern und Luecken', () => {
      setup(semester2);
      fixture.componentRef.setInput('saving', true);
      fixture.detectChanges();
      expect(addButton()!.disabled).toBe(true);

      for (const plan of [{ ...semester2, locked: true }, urlaubsSemester, { ...semester2, id: null }]) {
        fixture.componentRef.setInput('plan', plan);
        fixture.detectChanges();
        expect(addButton()).toBeNull();
      }
    });
  });

  describe('Anzeige', () => {
    it('zeigt Fachsemester, Semester, Anzahl der Module und ECTS-Summe', () => {
      setup();
      expect(element().querySelector('.semester-number')!.textContent).toBe('01');
      expect(element().querySelector('h3')!.textContent).toBe('Semester 1');
      expect(element().textContent).toContain('WiSe 2026/27');
      expect(element().querySelector('.semester-summary')!.textContent).toContain('2 Module · 11 ECTS');
      expect(element().querySelector('.ects-chip')!.textContent).toContain('11 / 30 ECTS');
      expect(component.totalEcts()).toBe(11);
    });

    it('zeigt bei einem leeren Semester den Hinweis und 0 ECTS', () => {
      setup(semester2);
      expect(element().textContent).toContain('Noch keine Module geplant.');
      expect(element().textContent).toContain('0 / 30 ECTS');
    });

    it.each<[SemesterStatus, string, string]>([
      ['PAST', 'Abgeschlossen', 'pi-chip--neutral'],
      ['CURRENT', 'Aktuell', 'pi-chip--success'],
      ['FUTURE', 'Geplant', 'pi-chip--info'],
    ])('zeigt beim Stand %s den Chip "%s"', (status, text, chipClass) => {
      setup(semester1, { status });
      const chip = element().querySelector('.semester-info .pi-chip')!;
      expect(chip.textContent).toContain(text);
      expect(chip.classList).toContain(chipClass);
    });

    it('warnt am ECTS-Chip, wenn mehr als 30 ECTS geplant sind', () => {
      const vieleEcts = { ...belegungen[0], id: 12, ects: 20 };
      setup({ ...semester1, modules: [...belegungen, vieleEcts] }); // 6 + 5 + 20 = 31
      expect(element().querySelector('.ects-chip')!.classList).toContain('pi-chip--warning');
    });

    it('zeigt die Modulnummer aus dem Modulkatalog und verlinkt mit Slug', () => {
      setup();
      const link = element().querySelector('.module-link') as HTMLElement;
      expect(link.textContent).toContain('B11 Programmierung 1');
      expect(link.getAttribute('href')).toBe('/module/1/b11-programmierung-1');
    });

    it('zeigt jede Belegung als Kachel in ihrer Modulfarbe mit Kuerzel-Kaestchen', () => {
      setup();
      const tiles = Array.from(element().querySelectorAll('.module-tile'));
      expect(tiles.map((tile) => tile.classList.contains('pi-mod--1'))).toEqual([true, false]); // B11
      expect(tiles[1].classList).toContain('pi-mod--2'); // B63
      expect(tiles[0].querySelector('.pi-mod-code')!.textContent).toBe('B11');
    });

    it('verlinkt ohne Slug und ohne Modulnummer, solange der Modulkatalog noch laedt', () => {
      setup(semester1, { moduleById: new Map() });
      const link = element().querySelector('.module-link') as HTMLElement;
      expect(component.getModuleNumber(belegungen[0])).toBe('');
      expect(link.getAttribute('href')).toBe('/module/1');
      // Ohne Modulnummer kein leeres Kaestchen
      expect(link.querySelector('.pi-mod-code')).toBeNull();
    });

    it('hebt das aktuelle Semester hervor', () => {
      setup(semester1, { status: 'CURRENT' });
      expect(element().querySelector('mat-card')!.classList).toContain('current-semester');
    });
  });

  describe('Speichern (saving)', () => {
    it('zeigt ohne laufendes Speichern keinen Ladebalken', () => {
      setup();
      expect(element().querySelector('mat-progress-bar')).toBeNull();
      expect(element().querySelector('mat-card')!.getAttribute('aria-busy')).toBe('false');
    });

    it('zeigt beim Speichern oben einen Ladebalken und meldet aria-busy', () => {
      setup();
      fixture.componentRef.setInput('saving', true);
      fixture.detectChanges();

      const bar = element().querySelector('mat-progress-bar')!;
      expect(bar.getAttribute('aria-label')).toBe('WiSe 2026/27 wird gespeichert');
      expect(element().querySelector('mat-card')!.getAttribute('aria-busy')).toBe('true');
    });
  });

  describe('Auf- und Zuklappen', () => {
    const expandButton = () => element().querySelector('.toggle-expanded') as HTMLButtonElement;

    it('zeigt aufgeklappt die Module und sagt das Screenreadern', () => {
      setup();
      expect(element().querySelector('.module-link')).not.toBeNull();
      expect(expandButton().getAttribute('aria-expanded')).toBe('true');
      expect(expandButton().getAttribute('aria-label')).toBe('Module von Semester 1 einklappen');
    });

    it('blendet zugeklappt die Module aus, die Semesterzeile bleibt', () => {
      setup(semester1, { expanded: false });
      expect(element().querySelector('.module-link')).toBeNull();
      expect(element().textContent).toContain('2 Module · 11 ECTS');
      expect(expandButton().getAttribute('aria-expanded')).toBe('false');
      expect(expandButton().getAttribute('aria-label')).toBe('Module von Semester 1 ausklappen');
    });

    it('meldet einen Klick auf den Pfeil an den Modulplaner', () => {
      setup();
      let toggled = false;
      component.toggleExpanded.subscribe(() => (toggled = true));

      expandButton().click();

      expect(toggled).toBe(true);
    });
  });

  describe('Semestertyp', () => {
    const typeMenuButton = () => element().querySelector('.semester-plan-type-button') as HTMLButtonElement;

    it('zeigt einen Button mit beschreibendem aria-label', () => {
      setup();
      expect(typeMenuButton().getAttribute('aria-label')).toBe('Semestertyp von WiSe 2026/27 ändern');
    });

    it('zeigt getoenten Hintergrund und Label bei einem Urlaubssemester', () => {
      setup(urlaubsSemester);
      expect(element().querySelector('mat-card')!.classList).toContain('semester-plan-type-urlaub');
      expect(element().querySelector('.semester-plan-type-label')!.textContent).toContain('Urlaubssemester');
    });

    it('zeigt bei einem Urlaubssemester weder Modulanzahl noch ECTS', () => {
      setup(urlaubsSemester);
      expect(element().textContent).not.toContain('ECTS');
      expect(element().textContent).not.toContain('0 Module');
    });

    it('zeigt bei einem leeren Urlaubssemester "Keine Module einplanbar." statt des normalen Hinweises', () => {
      setup(urlaubsSemester);
      expect(element().textContent).toContain('Keine Module einplanbar.');
      expect(element().textContent).not.toContain('Noch keine Module geplant.');
    });

    it('meldet die Wahl eines Typs ueber setSemesterPlanType an den Modulplaner', () => {
      setup();
      const emitted: string[] = [];
      component.setSemesterPlanType.subscribe((type) => emitted.push(type));

      typeMenuButton().click();
      fixture.detectChanges();
      const menuItems: HTMLButtonElement[] = Array.from(document.querySelectorAll('.mat-mdc-menu-item'));
      menuItems.find((b) => b.textContent?.includes('Urlaubssemester'))!.click();

      expect(emitted).toEqual(['URLAUB']);
    });

    it('deaktiviert den Typ-Button bei einem gesperrten Semester, mit Hinweistext', () => {
      setup(gesperrtesSemester);
      expect(typeMenuButton().disabled).toBe(true);
      expect(component.semesterPlanTypeMenuTooltip()).toBe('Semesterplan für WiSe 2028/29 ist gesperrt - Der Semestertyp kann nicht geändert werden.');
    });

    it('zeigt bei einer Luecke keinen Typ-Button und meldet nichts, wenn man es trotzdem versucht', () => {
      setup(luecke);
      const emitted: string[] = [];
      component.setSemesterPlanType.subscribe((type) => emitted.push(type));

      expect(element().querySelector('.semester-plan-type-button')).toBeNull();

      component.changeSemesterPlanType('URLAUB');

      expect(emitted).toEqual([]);
    });
  });

  describe('Aktionen', () => {
    it('meldet "Entfernen" einer Belegung an den Modulplaner', () => {
      setup();
      const emitted: Enrollment[] = [];
      component.deleteEnrollment.subscribe((e) => emitted.push(e));

      openEnrollmentMenu();
      menuItem('Entfernen').click();

      expect(emitted).toEqual([belegungen[0]]);
    });

    it('nennt das Modul im aria-label des Menue-Buttons', () => {
      setup();
      expect(enrollmentMenuButton()!.getAttribute('aria-label')).toBe('Aktionen für Programmierung 1');
    });

    it('meldet "Verschieben" mit dem gewaehlten Zielsemester an den Modulplaner', () => {
      setup();
      const emitted: { enrollment: Enrollment; targetPlan: SemesterPlan }[] = [];
      component.moveEnrollment.subscribe((e) => emitted.push(e));

      const menuItems = openMoveMenu();
      // Das eigene Semester steht nicht im Menue
      expect(menuItems.map((b) => b.textContent?.trim())).toEqual(['WiSe 2027/28']);
      menuItems[0].click();

      expect(emitted).toEqual([{ enrollment: belegungen[0], targetPlan: semester2 }]);
    });

    it('bietet beim Verschieben nur Semester an, die zum Turnus passen', () => {
      setup();
      fixture.componentRef.setInput('assignableSemesterPlans', [semester1, semester2, semesterSoSe]);
      fixture.detectChanges();

      // Programmierung 1 (WiSe): nur das andere Wintersemester
      expect(component.getMoveTargets(belegungen[0])).toEqual([semester2]);
      // Datenbanken (SoSe): nur das Sommersemester
      expect(component.getMoveTargets(belegungen[1])).toEqual([semesterSoSe]);
    });

    it('bietet beim Verschieben alle anderen Semester an, solange der Turnus unbekannt ist', () => {
      setup(semester1, { moduleById: new Map() });
      fixture.componentRef.setInput('assignableSemesterPlans', [semester1, semester2, semesterSoSe]);
      fixture.detectChanges();

      expect(component.getMoveTargets(belegungen[0])).toEqual([semester2, semesterSoSe]);
    });

    it('sperrt "Verschieben", wenn kein Semester zum Turnus passt', () => {
      setup();
      fixture.componentRef.setInput('assignableSemesterPlans', [semester1, semesterSoSe]);
      fixture.detectChanges();

      // Programmierung 1 (WiSe) hat kein anderes Wintersemester
      openEnrollmentMenu();
      expect(menuItem('Verschieben nach').disabled).toBe(true);
    });

    it('nimmt bei einer Luecke keine Module per Drag-and-Drop an', () => {
      setup(luecke);
      expect(element().querySelector('mat-card')!.classList).toContain('cdk-drop-list-disabled');
    });
  });

  describe('Muelleimer (deleteSemesterPlanAction/deleteSemesterPlan)', () => {
    it('deaktiviert den Button bei "disabled"', () => {
      setup(semester2, { deleteSemesterPlanAction: 'disabled' });
      expect(trashButton().disabled).toBe(true);
    });

    it.each([
      ['clearSemesterPlan', 'Alle Module entfernen'],
      ['deleteSemesterPlan', 'Semester entfernen'],
      ['clearAndOrDeleteSemesterPlan', 'Module aus dem Plan oder ganzes Semester entfernen'],
    ] as [DeleteSemesterPlanAction, string][])('ist bei "%s" aktiv und zeigt den passenden Tooltip', (action, tooltip) => {
      setup(semester1, { deleteSemesterPlanAction: action });
      expect(trashButton().disabled).toBe(false);
      expect(component.deleteSemesterPlanTooltip()).toBe(tooltip);
    });

    // ANGEPASST: war ein einzelner Test mit drei setup()-Aufrufen - TestBed erlaubt
    // configureTestingModule nicht mehr mehrfach innerhalb desselben Tests, seit
    // ("Cannot configure the test module when the test module has already been instantiated"),
    // daher aufgeteilt in drei eigenstaendige Tests.
    it('nennt bei "clearSemesterPlan" Aktion und Semesterbezeichnung im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'clearSemesterPlan' });
      expect(trashButton().getAttribute('aria-label')).toBe('Alle Module aus WiSe 2026/27 entfernen');
    });

    it('nennt bei "deleteSemesterPlan" Aktion und Semesterbezeichnung im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      expect(trashButton().getAttribute('aria-label')).toBe('WiSe 2026/27 entfernen');
    });

    it('nennt bei "disabled" Semesterbezeichnung und Hinweis im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'disabled' });
      expect(trashButton().getAttribute('aria-label')).toBe('WiSe 2026/27: Entfernen nicht möglich');
    });

    it('meldet einen Klick ueber deleteSemesterPlan, unabhaengig vom konkreten Zustand', () => {
      setup(semester2, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      let emitted = 0;
      component.deleteSemesterPlan.subscribe(() => emitted++);

      trashButton().click();

      expect(emitted).toBe(1);
    });
  });

  // Sperr-Logik: Schloss-Icon, Drag-and-Drop-Sperre,
  // ausgeblendetes/deaktiviertes Verschieben/Entfernen, Hinweis bei gesperrten Zielsemestern.
  describe('Sperren (locked)', () => {
    it('zeigt "lock_open" bei einem ungesperrten Semester', () => {
      setup(semester1);
      expect(component.lockIcon()).toBe('lock_open');
      expect(lockButton().querySelector('mat-icon')!.textContent).toBe('lock_open');
    });

    it('zeigt "lock" bei einem gesperrten Semester', () => {
      setup(gesperrtesSemester);
      expect(component.lockIcon()).toBe('lock');
      expect(lockButton().querySelector('mat-icon')!.textContent).toBe('lock');
    });

    it('zeigt Tooltip- und Aria-Label-Text zum Sperren bei einem ungesperrten Semester', () => {
      setup(semester1);
      expect(component.lockTooltip()).toBe('Semesterplan sperren');
      expect(lockButton().getAttribute('aria-label')).toBe('Semesterplan für WiSe 2026/27 sperren');
    });

    it('zeigt Tooltip- und Aria-Label-Text zum Entsperren bei einem gesperrten Semester', () => {
      setup(gesperrtesSemester);
      expect(component.lockTooltip()).toBe('Semesterplan entsperren');
      expect(lockButton().getAttribute('aria-label')).toBe('Semesterplan für WiSe 2028/29 entsperren');
    });

    it('setzt die Klasse "locked" NICHT am Schloss-Button eines ungesperrten Semesters', () => {
      setup(semester1);
      expect(lockButton().classList).not.toContain('locked');
    });

    it('setzt die Klasse "locked" am Schloss-Button eines gesperrten Semesters', () => {
      setup(gesperrtesSemester);
      expect(lockButton().classList).toContain('locked');
    });

    it('zeigt bei einer Luecke keinen Schloss-Button', () => {
      setup(luecke);
      expect(element().querySelector('.toggle-locked')).toBeNull();
    });

    it('meldet einen Klick auf das Schloss-Icon ueber toggleLocked', () => {
      setup(semester1);
      let emitted = 0;
      component.toggleLocked.subscribe(() => emitted++);

      lockButton().click();

      expect(emitted).toBe(1);
    });

    it('nimmt bei einem gesperrten Semester keine Module per Drag-and-Drop an', () => {
      setup(gesperrtesSemester);
      expect(element().querySelector('mat-card')!.classList).toContain('cdk-drop-list-disabled');
    });

    it('canEnterDropList verweigert eine Luecke', () => {
      setup(luecke);
      expect(component.canEnterDropList()).toBe(false);
    });

    it('canEnterDropList verweigert ein gesperrtes Semester', () => {
      setup(gesperrtesSemester);
      expect(component.canEnterDropList()).toBe(false);
    });

    it('canEnterDropList erlaubt ein normales, ungesperrtes Semester', () => {
      setup(semester1);
      expect(component.canEnterDropList()).toBe(true);
    });

    it('blendet das Menue (Verschieben, Entfernen) bei gesperrtem Semester komplett aus', () => {
      setup(gesperrtesSemester);
      expect(enrollmentMenuButton()).toBeNull();
    });

    it('blendet das Menue bei einer Belegung mit Pruefungsversuch aus und sperrt das Ziehen', () => {
      setup({ ...semester1, modules: [{ ...belegungen[0], hasExamAttempt: true }] });

      expect(enrollmentMenuButton()).toBeNull();
      expect(element().querySelector('.module-tile')!.classList).toContain('cdk-drag-disabled');
    });

    it('laesst gesperrte Zielsemester im Verschieben-Menue, zeigt sie aber deaktiviert mit Hinweis', () => {
      setup(semester1);
      fixture.componentRef.setInput('assignableSemesterPlans', [semester1, { ...semester2, locked: true }]);
      fixture.detectChanges();

      const [target] = openMoveMenu();

      // gesperrtes Ziel bleibt sichtbar (siehe getMoveTargets, unveraendert), ist aber deaktiviert
      expect(target.textContent).toContain('WiSe 2027/28');
      expect(target.disabled).toBe(true);
    });

    it('meldet einen aktiven Drag beim Ziehen eines Moduls am DragState an und wieder ab', () => {
      setup(semester1);
      const dragState = TestBed.inject(DragState);
      const cdkDrag = fixture.debugElement.query(By.directive(CdkDrag)).injector.get(CdkDrag);

      expect(dragState.isDragging()).toBe(false);

      cdkDrag.started.emit({ source: cdkDrag } as any);
      expect(dragState.isDragging()).toBe(true);

      cdkDrag.ended.emit({ source: cdkDrag } as any);
      expect(dragState.isDragging()).toBe(false);
    });

    it('blockiert den Kacheninhalt per pointer-events nur, wenn gesperrt UND gerade gezogen wird', () => {
      setup(gesperrtesSemester);
      const dragState = TestBed.inject(DragState);
      const content = () => element().querySelector('mat-card-content')!;

      expect(content().classList).not.toContain('drag-interaction-blocked');

      dragState.startDragging();
      fixture.detectChanges();
      expect(content().classList).toContain('drag-interaction-blocked');

      dragState.stopDragging();
      fixture.detectChanges();
      expect(content().classList).not.toContain('drag-interaction-blocked');
    });

    it('blockiert den Kacheninhalt NICHT, wenn ungesperrt, auch waehrend eines Drags', () => {
      setup(semester1);
      const dragState = TestBed.inject(DragState);

      dragState.startDragging();
      fixture.detectChanges();

      expect(element().querySelector('mat-card-content')!.classList).not.toContain('drag-interaction-blocked');
    });
  });

  // Urlaubssemester verhalten sich beim Drag-and-Drop wie gesperrte Semester (Task #20),
  // bleiben aber im Verschieben-Menue als Ziel sichtbar-aber-deaktiviert mit eigenem Hinweistext.
  describe('Urlaubssemester', () => {
    it('nimmt keine Module per Drag-and-Drop an', () => {
      setup(urlaubsSemester);
      expect(element().querySelector('mat-card')!.classList).toContain('cdk-drop-list-disabled');
    });

    it('canEnterDropList verweigert ein Urlaubssemester', () => {
      setup(urlaubsSemester);
      expect(component.canEnterDropList()).toBe(false);
    });

    it('getMoveTargetHint nennt ein gesperrtes Zielsemester', () => {
      setup();
      expect(component.getMoveTargetHint({ ...semester2, locked: true })).toBe('WiSe 2027/28 ist gesperrt.');
    });

    it('getMoveTargetHint nennt ein Urlaubssemester als Zielsemester', () => {
      setup();
      expect(component.getMoveTargetHint(urlaubsSemester)).toBe('SoSe 2029 ist ein Urlaubssemester.');
    });

    it('getMoveTargetHint ist leer bei einem normalen Zielsemester', () => {
      setup();
      expect(component.getMoveTargetHint(semester2)).toBe('');
    });

    it('laesst ein Urlaubssemester als Ziel im Verschieben-Menue, zeigt es aber deaktiviert', () => {
      setup(semester1);
      fixture.componentRef.setInput('assignableSemesterPlans', [semester1, { ...semester2, semesterPlanType: 'URLAUB' }]);
      fixture.detectChanges();

      const [target] = openMoveMenu();

      expect(target.textContent).toContain('WiSe 2027/28');
      expect(target.disabled).toBe(true);
    });
  });
});