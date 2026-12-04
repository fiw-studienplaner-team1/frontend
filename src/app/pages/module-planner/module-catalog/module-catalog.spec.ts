import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Module } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';
import { LoadStatus } from '../../../models/load-status';
import { ModuleCatalog } from './module-catalog';

const katalog: Module[] = [
  { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6, moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL' },
  { id: 2, name: 'Datenbanken', moduleNumber: 'B63', shortName: 'DB', ects: 5, weeklyHours: 4, moduleType: 'PFLICHT', cycle: 'SOSE', moduleForm: 'PÜ' },
  { id: 3, name: 'AWE-Modul', moduleNumber: 'B99', shortName: null, ects: 2, weeklyHours: 2, moduleType: null, cycle: null, moduleForm: null },
];

const plaene = [
  { id: 100, semesterId: 1, semesterLabel: 'Semester 1', modules: [] },
  { id: 200, semesterId: 2, semesterLabel: 'Semester 2', modules: [] },
] as SemesterPlan[];

describe('ModuleCatalog', () => {
  let fixture: ComponentFixture<ModuleCatalog>;
  let component: ModuleCatalog;

  // Standard: Katalog geladen, Modul 1 ist in Semester 1 eingeplant
  function setup(options: { status?: LoadStatus; assignable?: SemesterPlan[] } = {}) {
    TestBed.configureTestingModule({
      imports: [ModuleCatalog],
      // Modulnamen sind Links (routerLink) zur Moduldetailseite, dafuer braucht der Test einen Router
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(ModuleCatalog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('modules', katalog);
    fixture.componentRef.setInput('status', options.status ?? 'ok');
    fixture.componentRef.setInput('enrollmentByModuleId', new Map([[1, { plan: plaene[0] }]]));
    fixture.componentRef.setInput('assignableSemesterPlans', options.assignable ?? plaene);
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll('mat-list-item'));

  describe('Laden', () => {
    it('zeigt einen Ladehinweis', () => {
      setup({ status: 'loading' });
      expect(text()).toContain('Das Modulkatalog wird geladen...');
    });

    it('zeigt eine Fehlermeldung, wenn der Katalog nicht geladen werden konnte', () => {
      setup({ status: 'error' });
      expect(text()).toContain('konnte nicht geladen werden');
    });
  });

  describe('Anzeige', () => {
    it('zeigt ECTS und Turnus, ohne festen Turnus "kein fester Turnus"', () => {
      setup();
      expect(items()[1].textContent).toContain('5 ECTS · SoSe');
      expect(items()[2].textContent).toContain('2 ECTS · kein fester Turnus');
    });

    it('verlinkt Module mit Slug zur Detailseite', () => {
      setup();
      const link: HTMLElement = items()[1].querySelector('.module-link')!;
      expect(link.getAttribute('href')).toBe('/module/2/b63-datenbanken?from=module-planner');
    });

    it('graut eingeplante Module aus, zeigt ihr Semester und keinen Button', () => {
      setup();
      const planned = items().filter((item) => item.classList.contains('planned-module'));

      expect(planned.length).toBe(1);
      expect(planned[0].textContent).toContain('eingeplant in Semester 1');
      expect(planned[0].querySelector('button')).toBeNull();
    });

    it('sperrt "Einplanen", solange es keinen Semesterplan gibt', () => {
      setup({ assignable: [] });
      const button: HTMLButtonElement = items()[1].querySelector('button')!;
      expect(button.textContent).toContain('Einplanen');
      expect(button.disabled).toBe(true);
    });
  });

  describe('Suche', () => {
    it('zeigt ohne Suchbegriff alle Module', () => {
      setup();
      expect(component.filteredModules().length).toBe(3);
    });

    it('filtert nach Name (ohne Gross-/Kleinschreibung)', () => {
      setup();
      component.search.set('  DATEN ');
      expect(component.filteredModules().map((m) => m.id)).toEqual([2]);
    });

    it('filtert nach Modulnummer', () => {
      setup();
      component.search.set('b11');
      expect(component.filteredModules().map((m) => m.id)).toEqual([1]);
    });

    it('uebernimmt den Wert aus dem Suchfeld', () => {
      setup();
      const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
      input.value = 'abc';
      input.dispatchEvent(new Event('input'));
      expect(component.search()).toBe('abc');
    });

    it('zeigt einen Hinweis, wenn nichts gefunden wird', () => {
      setup();
      component.search.set('gibtesnicht');
      fixture.detectChanges();
      expect(text()).toContain('Keine Module gefunden');
    });
  });

  describe('Einplanen', () => {
    it('meldet Modul und gewaehlten Semesterplan an den Modulplaner', () => {
      setup();
      const emitted: { module: Module; plan: SemesterPlan }[] = [];
      component.enroll.subscribe((event) => emitted.push(event));

      // "Einplanen" bei Datenbanken oeffnen und Semester 2 waehlen
      (items()[1].querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();
      const menuItems: HTMLButtonElement[] = Array.from(document.querySelectorAll('.mat-mdc-menu-item'));
      menuItems.find((b) => b.textContent?.includes('Semester 2'))!.click();

      expect(emitted).toEqual([{ module: katalog[1], plan: plaene[1] }]);
    });
  });
});
