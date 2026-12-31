import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Module } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';
import { LoadStatus } from '../../../models/load-status';
import { ModuleCatalog } from './module-catalog';
import { By } from '@angular/platform-browser';
import { CdkDrag } from '@angular/cdk/drag-drop';
import { Observable, of } from 'rxjs';
import { EnrollButton } from '../../../shared/enroll-button/enroll-button';
import { SemesterPlanApi } from '../../../services/semester-plan-api';
import { DragState } from '../../../shared/drag-state/drag-state';
import { ModuleApi } from '../../../services/module-api';
import { ModulePrerequisitesApi } from '../../../services/module-prerequisites-api';
import { AllPrerequisitesOfModule } from '../../../models/prerequisite';

// Der EnrollButton im Katalog plant selbst im Backend ein; der Fake merkt sich die Aufrufe
class FakeSemesterPlanApi {
  enrollCalls: [number, number][] = [];
  createEnrollment(planId: number, moduleId: number) {
    this.enrollCalls.push([planId, moduleId]);
    return of({});
  }
}

// Voraussetzungspruefung vor dem Einplanen: liefert "keine Voraussetzungen", damit direkt eingeplant wird
class FakeModulePrerequisitesApi {
  getCheckedPrerequisitesOfModule(): Observable<AllPrerequisitesOfModule> {
    return of({ id: 1, moduleNumber: 'B11', ectsPrerequisites: [], modulePrerequisites: [] });
  }
}

const katalog: Module[] = [
  { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6, moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true },
  { id: 2, name: 'Datenbanken', moduleNumber: 'B63', shortName: 'DB', ects: 5, weeklyHours: 4, moduleType: 'PFLICHT', cycle: 'SOSE', moduleForm: 'PÜ', gradable: true },
  { id: 3, name: 'AWE-Modul', moduleNumber: 'B99', shortName: null, ects: 2, weeklyHours: 2, moduleType: null, cycle: null, moduleForm: null, gradable: true },
];

const plaene = [
  { id: 100, semesterId: 1, semesterLabel: 'WiSe 2026/27', modules: [], locked: false, semesterPlanType: 'REGULAER' },
  { id: 200, semesterId: 2, semesterLabel: 'SoSe 2027', modules: [], locked: false, semesterPlanType: 'REGULAER' },
] as SemesterPlan[];

describe('ModuleCatalog', () => {
  let fixture: ComponentFixture<ModuleCatalog>;
  let component: ModuleCatalog;
  let api: FakeSemesterPlanApi;

  // Standard: Katalog geladen, Modul 1 ist in WiSe 2026/27 eingeplant
  function setup(options: { modulesLoadStatus?: LoadStatus; assignable?: SemesterPlan[] } = {}) {
    api = new FakeSemesterPlanApi();
    TestBed.configureTestingModule({
      imports: [ModuleCatalog],
      // Modulnamen sind Links (routerLink) zur Moduldetailseite, dafuer braucht der Test einen Router
      providers: [
        provideRouter([]),
        { provide: SemesterPlanApi, useValue: api },
        { provide: ModulePrerequisitesApi, useValue: new FakeModulePrerequisitesApi() },
        // ModuleColors laedt den Katalog fuer die Farben: B11 Farbe 1, B63 Farbe 2, B99 Farbe 3
        { provide: ModuleApi, useValue: { getAllModules: () => of(katalog) } },
      ],
    });
    fixture = TestBed.createComponent(ModuleCatalog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('modules', katalog);
    fixture.componentRef.setInput('modulesLoadStatus', options.modulesLoadStatus ?? 'ok');
    fixture.componentRef.setInput('plannedModuleIds', new Set([1]));
    fixture.componentRef.setInput('assignableSemesterPlans', options.assignable ?? plaene);
    fixture.detectChanges();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll('.catalog-item'));

  describe('Laden', () => {
    it('zeigt einen Ladehinweis', () => {
      setup({ modulesLoadStatus: 'loading' });
      expect(text()).toContain('Der Modulkatalog wird geladen...');
    });

    it('zeigt eine Fehlermeldung, wenn der Katalog nicht geladen werden konnte', () => {
      setup({ modulesLoadStatus: 'error' });
      expect(text()).toContain('konnte nicht geladen werden');
    });
  });

  describe('Anzeige', () => {
    it('zeigt ECTS und Turnus, ohne festen Turnus "kein fester Turnus"', () => {
      setup();
      expect(items()[0].textContent).toContain('5 ECTS · SoSe');
      expect(items()[1].textContent).toContain('2 ECTS · kein fester Turnus');
    });

    it('verlinkt Module mit Slug zur Detailseite', () => {
      setup();
      const link: HTMLElement = items()[0].querySelector('.module-link')!;
      expect(link.getAttribute('href')).toBe('/module/2/b63-datenbanken');
    });

    it('zaehlt im Titel die noch freien Module, unabhaengig von der Suche', () => {
      setup();
      const title = () => (fixture.nativeElement as HTMLElement).querySelector('.catalog-title')!.textContent;
      // 3 Module, davon 1 eingeplant
      expect(title()).toContain('Verfügbare Module (2 frei)');

      component.search.set('Datenbanken');
      fixture.detectChanges();
      expect(title()).toContain('(2 frei)');
    });

    it('zeigt die Modulnummer im Kaestchen in der Modulfarbe', () => {
      setup();
      // Datenbanken (B63) ist im ganzen Katalog das zweite Modul -> Farbe 2
      expect(items()[0].classList).toContain('pi-mod--2');
      expect(items()[0].querySelector('.pi-mod-code')!.textContent).toBe('B63');
    });

    it('bricht lange Namen um, statt sie abzuschneiden (keine Material-Liste mit fester Zeilenhoehe)', () => {
      setup();
      expect((fixture.nativeElement as HTMLElement).querySelector('mat-list-item')).toBeNull();
      expect(items()[0].querySelector('.module-link')!.textContent).toBe('Datenbanken');
    });

    it('blendet eingeplante Module aus', () => {
      setup();
      // Modul 1 (Programmierung 1) ist eingeplant
      expect(items().length).toBe(2);
      expect(text()).not.toContain('Programmierung 1');
    });

    it('sperrt "Einplanen", solange es keinen Semesterplan gibt', () => {
      setup({ assignable: [] });
      const button: HTMLButtonElement = items()[0].querySelector('button')!;
      expect(button.textContent).toContain('Einplanen');
      expect(button.disabled).toBe(true);
    });
  });

  describe('Suche', () => {
    it('zeigt ohne Suchbegriff alle nicht eingeplanten Module', () => {
      setup();
      expect(component.filteredModules().map((m) => m.id)).toEqual([2, 3]);
    });

    it('filtert nach Name (ohne Gross-/Kleinschreibung)', () => {
      setup();
      component.search.set('  DATEN ');
      expect(component.filteredModules().map((m) => m.id)).toEqual([2]);
    });

    it('filtert nach Modulnummer', () => {
      setup();
      component.search.set('b63');
      expect(component.filteredModules().map((m) => m.id)).toEqual([2]);
    });

    it('findet keine eingeplanten Module', () => {
      setup();
      component.search.set('b11');
      expect(component.filteredModules()).toEqual([]);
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
    const enrollButtons = () => fixture.debugElement.queryAll(By.directive(EnrollButton));

    it('nutzt bei noch nicht eingeplanten Modulen den EnrollButton mit den Semesterplaenen', () => {
      setup();
      // Modul 1 ist eingeplant, deshalb nur bei Modul 2 und 3
      expect(enrollButtons().map((el) => (el.componentInstance as EnrollButton).module().id)).toEqual([2, 3]);
      expect((enrollButtons()[0].componentInstance as EnrollButton).semesterPlans()).toEqual(plaene);
    });

    it('meldet Modul und Semester an den Modulplaner, statt selbst einzuplanen', () => {
      setup();
      const emitted: { module: Module; plan: SemesterPlan }[] = [];
      component.enroll.subscribe((event) => emitted.push(event));

      // "Einplanen" bei Datenbanken oeffnen und SoSe 2027 waehlen
      (items()[0].querySelector('button') as HTMLButtonElement).click();
      fixture.detectChanges();
      const menuItems: HTMLButtonElement[] = Array.from(document.querySelectorAll('.mat-mdc-menu-item'));
      menuItems.find((b) => b.textContent?.includes('SoSe 2027'))!.click();

      expect(api.enrollCalls).toEqual([]); // einplanen tut der Modulplaner (createEnrollment)
      expect(emitted.map((e) => [e.module.id, e.plan.id])).toEqual([[2, 200]]);
    });

    it('sperrt "Einplanen" bei einem Modul, das der Modulplaner gerade einplant', () => {
      setup();
      fixture.componentRef.setInput('savingModuleIds', new Set([2]));
      fixture.detectChanges();

      const button = items()[0].querySelector('app-enroll-button button') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Wird eingeplant');
    });
  });

  describe('Drag-and-Drop (DragState)', () => {
    it('meldet beim Start des Ziehens eines Moduls isDragging() = true, beim Ende wieder false', () => {
      setup();
      const dragState = TestBed.inject(DragState);
      const cdkDrag = fixture.debugElement.query(By.directive(CdkDrag)).injector.get(CdkDrag);

      expect(dragState.isDragging()).toBe(false);

      cdkDrag.started.emit({ source: cdkDrag } as any);
      expect(dragState.isDragging()).toBe(true);

      cdkDrag.ended.emit({ source: cdkDrag } as any);
      expect(dragState.isDragging()).toBe(false);
    });
  });
});