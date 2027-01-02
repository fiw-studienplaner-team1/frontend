import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import { EnrollButton } from './enroll-button';
import { Module } from '../../models/module';
import { API_URL } from '../../services/api.config';
import { SemesterPlan } from '../../models/semester-plan';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { SNACK_BAR_CONFIG } from '../snack-bar-config/snack-bar-config';
import { AllPrerequisitesOfModule } from '../../models/prerequisite';

const testModul: Module = {
  id: 1,
  name: 'Programmierung 1',
  moduleNumber: 'B11',
  shortName: 'Prog1',
  recommendedSemester: 1,
  ects: 6,
  weeklyHours: 6,
  moduleType: 'PFLICHT',
  cycle: 'WISE',
  moduleForm: 'SL',
  gradable: true,
};

const testPlan = { id: 7, semesterLabel: 'WiSe 2026/27', modules: [] } as unknown as SemesterPlan;
const testPlanSoSe = { id: 8, semesterLabel: 'SoSe 2027', modules: [] } as unknown as SemesterPlan;
const testPlanWiSe2 = { id: 9, semesterLabel: 'WiSe 2027/28', modules: [] } as unknown as SemesterPlan;
// Luecke aus GET /semesterplans: Semester ohne Plan, deshalb id null
const testLuecke = { id: null, semesterId: 3, semesterLabel: 'SoSe 2026', modules: [] } as unknown as SemesterPlan;

// Voraussetzungspruefung vor dem Einplanen: liefert "keine Voraussetzungen", damit direkt eingeplant wird
class FakeModulePrerequisitesApi {
  getCheckedPrerequisitesOfModule(): Observable<AllPrerequisitesOfModule> {
    return of({ id: 1, moduleNumber: 'B11', ectsPrerequisites: [], modulePrerequisites: [] });
  }
}

describe('EnrollButton', () => {
  let fixture: ComponentFixture<EnrollButton>;
  let httpMock: HttpTestingController;

  const button = () => (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EnrollButton],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ModulePrerequisitesApi, useValue: new FakeModulePrerequisitesApi() },
      ],
    });
    fixture = TestBed.createComponent(EnrollButton);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('module', testModul);
    fixture.componentRef.setInput('semesterPlans', [testPlan]);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('wird erstellt', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('ist deaktiviert, wenn es keine Semesterpläne gibt', () => {
    fixture.componentRef.setInput('semesterPlans', []);
    fixture.detectChanges();

    expect(button().disabled).toBe(true);
  });

  it('ist aktiv, wenn es Semesterpläne gibt', () => {
    expect(button().disabled).toBe(false);
  });

  it('bietet Lücken ohne Semesterplan nicht zur Auswahl an', () => {
    fixture.componentRef.setInput('semesterPlans', [testLuecke, testPlan]);
    fixture.detectChanges();

    expect(fixture.componentInstance.assignableSemesterPlans()).toEqual([testPlan]);
  });

  it('ist deaktiviert, wenn es nur Lücken ohne Semesterplan gibt', () => {
    fixture.componentRef.setInput('semesterPlans', [testLuecke]);
    fixture.detectChanges();

    expect(button().disabled).toBe(true);
  });

  it('zeigt "Eingeplant in ..." und ist deaktiviert, wenn das Modul schon eingeplant ist', () => {
    const planMitModul = { ...testPlan, modules: [{ moduleId: 1 }] } as unknown as SemesterPlan;
    fixture.componentRef.setInput('semesterPlans', [planMitModul]);
    fixture.detectChanges();

    expect(button().textContent).toContain('Eingeplant in WiSe 2026/27');
    expect(button().disabled).toBe(true);
  });

  it('zaehlt eine Belegung mit Pruefungsversuch nicht als eingeplant (Wiederholung)', () => {
    const planMitVersuch = { ...testPlan, modules: [{ moduleId: 1, hasExamAttempt: true }] } as unknown as SemesterPlan;
    fixture.componentRef.setInput('semesterPlans', [planMitVersuch]);
    fixture.detectChanges();

    expect(button().textContent).toContain('Einplanen');
  });

  it('zeigt "Bestanden" und ist deaktiviert, wenn das Modul bestanden ist', () => {
    fixture.componentRef.setInput('examStatus', 'BESTANDEN');
    fixture.detectChanges();

    expect(button().textContent).toContain('Bestanden');
    expect(button().disabled).toBe(true);
  });

  it('zeigt "Endgültig nicht bestanden" und ist deaktiviert, wenn kein Versuch mehr uebrig ist', () => {
    fixture.componentRef.setInput('examStatus', 'ENDGUELTIG_NICHT_BESTANDEN');
    fixture.detectChanges();

    expect(button().textContent).toContain('Endgültig nicht bestanden');
    expect(button().disabled).toBe(true);
  });

  it('bietet einem WiSe-Modul nur Wintersemester an', () => {
    fixture.componentRef.setInput('semesterPlans', [testPlan, testPlanSoSe, testPlanWiSe2]);
    fixture.detectChanges();

    expect(fixture.componentInstance.assignableSemesterPlans()).toEqual([testPlan, testPlanWiSe2]);
  });

  it('bietet einem SoSe-Modul nur Sommersemester an', () => {
    fixture.componentRef.setInput('module', { ...testModul, cycle: 'SOSE' });
    fixture.componentRef.setInput('semesterPlans', [testPlan, testPlanSoSe, testPlanWiSe2]);
    fixture.detectChanges();

    expect(fixture.componentInstance.assignableSemesterPlans()).toEqual([testPlanSoSe]);
  });

  it('bietet einem Modul ohne festen Turnus (SONST oder null) alle Semester an', () => {
    for (const cycle of ['SONST', null] as const) {
      fixture.componentRef.setInput('module', { ...testModul, cycle });
      fixture.componentRef.setInput('semesterPlans', [testPlan, testPlanSoSe]);
      fixture.detectChanges();

      expect(fixture.componentInstance.assignableSemesterPlans()).toEqual([testPlan, testPlanSoSe]);
    }
  });

  it('ist deaktiviert, wenn kein Semester zum Turnus passt', () => {
    fixture.componentRef.setInput('semesterPlans', [testPlanSoSe]);
    fixture.detectChanges();

    expect(button().disabled).toBe(true);
  });

  it('laesst ein Urlaubssemester im Menue, zeigt es aber deaktiviert mit Hinweis', () => {
    const testPlanUrlaub = { id: 11, semesterLabel: 'WiSe 2028/29', modules: [], semesterPlanType: 'URLAUB' } as unknown as SemesterPlan;
    fixture.componentRef.setInput('semesterPlans', [testPlan, testPlanUrlaub]);
    fixture.detectChanges();

    button().click();
    fixture.detectChanges();
    const menuItems: HTMLButtonElement[] = Array.from(document.querySelectorAll('.mat-mdc-menu-item'));

    expect(menuItems.map((b) => b.textContent?.trim())).toEqual(['WiSe 2026/27', 'WiSe 2028/29']);
    expect(menuItems[1].disabled).toBe(true);
  });

  it('meldet mit selfEnroll false nur das gewaehlte Semester und schickt selbst keine Anfrage', () => {
    fixture.componentRef.setInput('selfEnroll', false);
    const gewaehlt: SemesterPlan[] = [];
    fixture.componentInstance.planSelected.subscribe((plan) => gewaehlt.push(plan));

    fixture.componentInstance.createEnrollment(testModul, testPlan);

    expect(gewaehlt).toEqual([testPlan]);
    httpMock.expectNone(() => true);
  });

  it('ist gesperrt und zeigt "Wird eingeplant …", solange die Seite busy meldet', () => {
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Wird eingeplant');
  });

  it('plant das Modul im gewählten Semester ein und sagt der Seite Bescheid', () => {
    let bescheidBekommen = false;
    fixture.componentInstance.enrolled.subscribe(() => (bescheidBekommen = true));

    fixture.componentInstance.createEnrollment(testModul, testPlan);

    const anfrage = httpMock.expectOne(`${API_URL}/semesterplans/7/enrollments`);
    expect(anfrage.request.method).toBe('POST');
    expect(anfrage.request.body).toEqual({ moduleId: 1 });
    anfrage.flush({});

    expect(bescheidBekommen).toBe(true);
  });

  it('nennt in der Bestätigung den vollen Namen des Moduls', () => {
    const openSpy = vi.spyOn(TestBed.inject(MatSnackBar), 'open');

    fixture.componentInstance.createEnrollment(testModul, testPlan);
    httpMock.expectOne(`${API_URL}/semesterplans/7/enrollments`).flush({});

    expect(openSpy).toHaveBeenCalledWith('Programmierung 1 wurde in WiSe 2026/27 eingeplant.', 'OK', SNACK_BAR_CONFIG);
  });

  it('bietet ohne showPlannerLink keinen Link zum Modulplaner an', () => {
    const openSpy = vi.spyOn(TestBed.inject(MatSnackBar), 'open');

    fixture.componentInstance.createEnrollment(testModul, testPlan);
    httpMock.expectOne(`${API_URL}/semesterplans/7/enrollments`).flush({});

    expect(openSpy).toHaveBeenCalledWith(expect.any(String), 'OK', SNACK_BAR_CONFIG);
  });

  it('bietet mit showPlannerLink "Zum Modulplaner" an und navigiert beim Klick dorthin', () => {
    fixture.componentRef.setInput('showPlannerLink', true);
    const fakeRef = { onAction: () => of(undefined) } as unknown as MatSnackBarRef<TextOnlySnackBar>;
    const openSpy = vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockReturnValue(fakeRef);
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture.componentInstance.createEnrollment(testModul, testPlan);
    httpMock.expectOne(`${API_URL}/semesterplans/7/enrollments`).flush({});

    expect(openSpy).toHaveBeenCalledWith('Programmierung 1 wurde in WiSe 2026/27 eingeplant.', 'Zum Modulplaner', SNACK_BAR_CONFIG);
    expect(navigateSpy).toHaveBeenCalledWith(['/module-planner']);
  });

  it('sagt der Seite nicht Bescheid, wenn das Einplanen fehlschlägt', () => {
    let bescheidBekommen = false;
    fixture.componentInstance.enrolled.subscribe(() => (bescheidBekommen = true));

    fixture.componentInstance.createEnrollment(testModul, testPlan);
    httpMock
      .expectOne(`${API_URL}/semesterplans/7/enrollments`)
      .flush('Fehler', { status: 500, statusText: 'Server Error' });

    expect(bescheidBekommen).toBe(false);
  });

  it('zeigt waehrend des Einplanens "Wird eingeplant …" und ist gesperrt, danach wieder "Einplanen"', () => {
    fixture.componentInstance.createEnrollment(testModul, testPlan);
    fixture.detectChanges();
    expect(button().textContent).toContain('Wird eingeplant …');
    expect(button().disabled).toBe(true);

    httpMock.expectOne(`${API_URL}/semesterplans/7/enrollments`).flush({});
    fixture.detectChanges();
    expect(button().textContent).toContain('Einplanen');
    expect(button().disabled).toBe(false);
  });

  it('ist nach einem Fehler beim Einplanen wieder bedienbar', () => {
    fixture.componentInstance.createEnrollment(testModul, testPlan);
    httpMock
      .expectOne(`${API_URL}/semesterplans/7/enrollments`)
      .flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.componentInstance.saving()).toBe(false);
    expect(button().disabled).toBe(false);
  });
});