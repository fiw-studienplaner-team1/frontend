import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Module } from '../../../models/module';
import { Enrollment, SemesterPlan } from '../../../models/semester-plan';
import { SemesterPlanTypeStorage } from '../../../services/semester-plan-type-storage';
import { DeleteSemesterPlanAction, SemesterPlanCard } from './semester-plan-card';
 
const prog1: Module = { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6, moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL' };
const db: Module = { id: 2, name: 'Datenbanken', moduleNumber: 'B63', shortName: 'DB', ects: 5, weeklyHours: 4, moduleType: 'PFLICHT', cycle: 'SOSE', moduleForm: 'PÜ' };
 
const belegungen: Enrollment[] = [
  { id: 10, semesterPlanId: 100, moduleId: 1, moduleName: 'Programmierung 1', ects: 6, weeklyHours: 6 },
  { id: 11, semesterPlanId: 100, moduleId: 2, moduleName: 'Datenbanken', ects: 5, weeklyHours: 4 },
];
<<<<<<< HEAD
const semester1: SemesterPlan = { id: 100, semesterId: 1, semesterLabel: 'WiSe 2026/27', modules: belegungen };
const semester2: SemesterPlan = { id: 200, semesterId: 2, semesterLabel: 'WiSe 2027/28', modules: [] };
const semesterSoSe: SemesterPlan = { id: 300, semesterId: 4, semesterLabel: 'SoSe 2028', modules: [] };
const luecke: SemesterPlan = { id: null, semesterId: 3, semesterLabel: 'SoSe 2027', modules: [] };
=======
const semester1: SemesterPlan = { id: 100, semesterId: 1, semesterLabel: 'Semester 1', modules: belegungen };
const semester2: SemesterPlan = { id: 200, semesterId: 2, semesterLabel: 'Semester 2', modules: [] };
const luecke: SemesterPlan = { id: null, semesterId: 3, semesterLabel: 'Semester 3', modules: [] };
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
 
describe('SemesterPlanCard', () => {
  let fixture: ComponentFixture<SemesterPlanCard>;
  let component: SemesterPlanCard;
 
  // ANGEPASST: "canDelete?: boolean" ersetzt durch "deleteSemesterPlanAction?: DeleteSemesterPlanAction" (US #20, vier Zustaende statt zwei)
  function setup(plan: SemesterPlan = semester1, options: { moduleById?: ReadonlyMap<number, Module>; isCurrentSemester?: boolean; deleteSemesterPlanAction?: DeleteSemesterPlanAction } = {}) {
    localStorage.clear(); // Semestertypen aus vorherigen Tests entfernen
    TestBed.configureTestingModule({
      imports: [SemesterPlanCard],
      // Modulnamen sind Links (routerLink) zur Moduldetailseite, dafuer braucht der Test einen Router
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(SemesterPlanCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('plan', plan);
    fixture.componentRef.setInput('assignableSemesterPlans', [semester1, semester2]);
    fixture.componentRef.setInput('moduleById', options.moduleById ?? new Map([[1, prog1], [2, db]]));
    fixture.componentRef.setInput('isCurrentSemester', options.isCurrentSemester ?? false);
    fixture.componentRef.setInput('deleteSemesterPlanAction', options.deleteSemesterPlanAction ?? 'disabled');
    fixture.detectChanges();
  }
 
  const element = () => fixture.nativeElement as HTMLElement;
  const buttonWithText = (text: string) =>
    Array.from(element().querySelectorAll('button')).find((b) => b.textContent?.includes(text)) as HTMLButtonElement;
  const trashButton = () => element().querySelector('.delete-semester-plan') as HTMLButtonElement;
 
  describe('Anzeige', () => {
    it('zeigt Semester, Anzahl der Module und ECTS-Summe', () => {
      setup();
      expect(element().textContent).toContain('WiSe 2026/27');
      expect(element().textContent).toContain('2 Module');
      expect(element().textContent).toContain('11/30 ECTS');
      expect(component.totalEcts()).toBe(11);
    });
 
    it('zeigt bei einem leeren Semester den Hinweis und 0 ECTS', () => {
      setup(semester2);
      expect(element().textContent).toContain('Noch keine Module geplant.');
      expect(element().textContent).toContain('0/30 ECTS');
    });
 
    it('zeigt die Modulnummer aus dem Modulkatalog und verlinkt mit Slug', () => {
      setup();
      const link = element().querySelector('.module-link') as HTMLElement;
      expect(link.textContent).toContain('B11 Programmierung 1');
      expect(link.getAttribute('href')).toBe('/module/1/b11-programmierung-1');
    });
 
    it('verlinkt ohne Slug und ohne Modulnummer, solange der Modulkatalog noch laedt', () => {
      setup(semester1, { moduleById: new Map() });
      const link = element().querySelector('.module-link') as HTMLElement;
      expect(component.getModuleNumber(belegungen[0])).toBe('');
      expect(link.getAttribute('href')).toBe('/module/1');
    });
 
    it('hebt das aktuelle Semester hervor', () => {
      setup(semester1, { isCurrentSemester: true });
      expect(element().querySelector('mat-card')!.classList).toContain('current-semester');
      expect(element().textContent).toContain('Aktuelles Semester');
    });
  });
 
  describe('Semestertyp', () => {
    it('zeigt einen Button mit beschreibendem aria-label', () => {
      setup();
      const button = element().querySelector('.semester-plan-type-button') as HTMLElement;
      expect(button.getAttribute('aria-label')).toBe('Semestertyp von WiSe 2026/27 ändern');
    });
 
    it('speichert den gewaehlten Typ und kennzeichnet die Kachel', () => {
      setup();
 
      component.setSemesterPlanType('URLAUB');
      fixture.detectChanges();
 
      expect(TestBed.inject(SemesterPlanTypeStorage).getSemesterPlanType(100)).toBe('URLAUB');
      expect(element().querySelector('mat-card')!.classList).toContain('semester-plan-type-urlaub');
      expect(element().querySelector('.semester-plan-type-label')!.textContent).toContain('Urlaubssemester');
    });
 
    it('zeigt bei einer Luecke keinen Button und speichert keinen Typ', () => {
      setup(luecke);
 
      component.setSemesterPlanType('URLAUB');
 
      expect(element().querySelector('.semester-plan-type-button')).toBeNull();
      expect(localStorage.getItem('semesterPlanTypes')).toBeNull();
      expect(component.semesterPlanType()).toBe('REGULAER');
    });
  });
 
  describe('Aktionen', () => {
    it('meldet "Entfernen" einer Belegung an den Modulplaner', () => {
      setup();
      const emitted: Enrollment[] = [];
      component.deleteEnrollment.subscribe((e) => emitted.push(e));
 
      buttonWithText('Entfernen').click();
 
      expect(emitted).toEqual([belegungen[0]]);
    });
 
    it('meldet "Verschieben" mit dem gewaehlten Zielsemester an den Modulplaner', () => {
      setup();
      const emitted: { enrollment: Enrollment; targetPlan: SemesterPlan }[] = [];
      component.moveEnrollment.subscribe((e) => emitted.push(e));
 
      buttonWithText('Verschieben').click();
      fixture.detectChanges();
      const menuItems: HTMLButtonElement[] = Array.from(document.querySelectorAll('.mat-mdc-menu-item'));
      // Das eigene Semester steht nicht im Menue
      expect(menuItems.map((b) => b.textContent?.trim())).toEqual(['WiSe 2027/28']);
      menuItems[0].click();
 
      expect(emitted).toEqual([{ enrollment: belegungen[0], targetPlan: semester2 }]);
    });
<<<<<<< HEAD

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
      expect(buttonWithText('Verschieben').disabled).toBe(true);
    });

=======
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
 
    it('nimmt bei einer Luecke keine Module per Drag-and-Drop an', () => {
      setup(luecke);
      expect(element().querySelector('mat-card')!.classList).toContain('cdk-drop-list-disabled');
    });
  });
 
<<<<<<< HEAD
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
      expect(trashButton().getAttribute('aria-label')).toBe('Alle Module aus Semester 1 entfernen');
    });
 
    it('nennt bei "deleteSemesterPlan" Aktion und Semesterbezeichnung im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      expect(trashButton().getAttribute('aria-label')).toBe('Semester 1 entfernen');
    });
 
    it('nennt bei "disabled" Semesterbezeichnung und Hinweis im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'disabled' });
      expect(trashButton().getAttribute('aria-label')).toBe('Semester 1: Entfernen nicht möglich');
    });
 
    it('meldet einen Klick ueber deleteSemesterPlan, unabhaengig vom konkreten Zustand', () => {
      setup(semester2, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      let emitted = 0;
      component.deleteSemesterPlan.subscribe(() => emitted++);
 
      trashButton().click();
 
      expect(emitted).toBe(1);
    });
  });

=======
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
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
      expect(trashButton().getAttribute('aria-label')).toBe('Alle Module aus Semester 1 entfernen');
    });
 
    it('nennt bei "deleteSemesterPlan" Aktion und Semesterbezeichnung im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      expect(trashButton().getAttribute('aria-label')).toBe('Semester 1 entfernen');
    });
 
    it('nennt bei "disabled" Semesterbezeichnung und Hinweis im aria-label', () => {
      setup(semester1, { deleteSemesterPlanAction: 'disabled' });
      expect(trashButton().getAttribute('aria-label')).toBe('Semester 1: Entfernen nicht möglich');
    });
 
    it('meldet einen Klick ueber deleteSemesterPlan, unabhaengig vom konkreten Zustand', () => {
      setup(semester2, { deleteSemesterPlanAction: 'deleteSemesterPlan' });
      let emitted = 0;
      component.deleteSemesterPlan.subscribe(() => emitted++);
 
      trashButton().click();
 
      expect(emitted).toBe(1);
    });
  });
<<<<<<< HEAD
}); 
=======
});
 
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
