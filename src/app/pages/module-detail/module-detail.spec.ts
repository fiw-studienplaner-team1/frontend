import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ModuleDetail } from './module-detail';
import { ModulePrerequisites } from './module-prerequisites/module-prerequisites';
import { Module, ModuleWithDetails } from '../../models/module';
import { API_URL } from '../../services/api.config';
import { By } from '@angular/platform-browser';
import { EnrollButton } from '../../shared/enroll-button/enroll-button';

const URL = `${API_URL}/modules/1/details`;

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

const withDetails = (module: Module): ModuleWithDetails => ({
  module,
  moduleDescription: { learningContent: [], tools: [], practicalSkills: [], methodologicalCompetence: [] },
});

describe('ModuleDetail', () => {
  let fixture: ComponentFixture<ModuleDetail>;
  let httpMock: HttpTestingController;
  let paramMap: BehaviorSubject<ParamMap>;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    paramMap = new BehaviorSubject(convertToParamMap({ id: '1' }));

    TestBed.configureTestingModule({
      imports: [ModuleDetail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap },
        },
      ],
    })
      .overrideComponent(ModuleDetail, {
        remove: { imports: [ModulePrerequisites] },
        add: { schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      });
    fixture = TestBed.createComponent(ModuleDetail);
    httpMock = TestBed.inject(HttpTestingController);
    navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    httpMock.expectOne(`${API_URL}/semesterplans`).flush([]);
    httpMock.expectOne(`${API_URL}/exam-attempts/by-module`).flush([]);
  });

  afterEach(() => httpMock.verify());

  it('zeigt während des Ladens einen Ladehinweis', () => {
    expect(text()).toContain('Modul wird geladen');
    httpMock.expectOne(URL);
  });

  it('fragt das Modul mit der ID aus der URL ab', () => {
    const anfrage = httpMock.expectOne(URL);
    expect(anfrage.request.method).toBe('GET');
  });

  it('zeigt Name, ECTS, SWS, Workload, Art und Turnus nach erfolgreichem Laden', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    fixture.detectChanges();

    expect(text()).toContain('Programmierung 1');
    expect(text()).toMatch(/ECTS\s*6/);
    expect(text()).toMatch(/SWS\s*6/);
    expect(text()).toContain('180 h');
    expect(text()).toContain('12 h pro Woche');
    expect(text()).toContain('Pflichtmodul');
    expect(text()).toContain('Wintersemester');
    expect(text()).not.toContain('Modul wird geladen');
  });

  it('zeigt Fallbacks, wenn moduleType und cycle null sind', () => {
    httpMock.expectOne(URL).flush(withDetails({ ...testModul, moduleType: null, cycle: null }));
    fixture.detectChanges();

    expect(text()).toContain('kein fester Turnus');
    expect(text()).not.toContain('Pflichtmodul');
  });

  it('zeigt die Modulform als ausgeschriebenen Text', () => {
    httpMock.expectOne(URL).flush(withDetails({ ...testModul, moduleForm: 'SL_PCÜ' }));
    fixture.detectChanges();

    expect(text()).toContain('Seminaristischer Lehrvortrag und PC-Übung');
  });

  it('zeigt "k. A.", wenn moduleForm null ist', () => {
    httpMock.expectOne(URL).flush(withDetails({ ...testModul, moduleForm: null }));
    fixture.detectChanges();

    expect(text()).toMatch(/Lehrformat\s*k\. A\./);
  });

  it('zeigt die Beschreibung mit Ueberschriften und Stichpunkten', () => {
    httpMock.expectOne(URL).flush({
      module: testModul,
      moduleDescription: {
        learningContent: ['Variablen und Datentypen', 'Kontrollstrukturen'],
        tools: ['Java'],
        practicalSkills: ['Programmieraufgaben'],
        methodologicalCompetence: ['Probleme strukturiert zerlegen'],
      },
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const headings = Array.from(element.querySelectorAll('h3')).map((h) => h.textContent?.trim());
    expect(headings).toEqual(['Lerninhalte', 'Werkzeuge', 'Praxis', 'Methodenkompetenz']);
    expect(element.querySelectorAll('li').length).toBe(5);
    expect(text()).toContain('Kontrollstrukturen');
    expect(text()).not.toContain('Keine Beschreibung vorhanden');
  });

  it('blendet leere Bereiche der Beschreibung aus', () => {
    httpMock.expectOne(URL).flush({
      module: testModul,
      moduleDescription: {
        learningContent: ['Variablen und Datentypen'],
        tools: [],
        practicalSkills: [],
        methodologicalCompetence: ['Probleme strukturiert zerlegen'],
      },
    });
    fixture.detectChanges();

    expect(text()).toContain('Lerninhalte');
    expect(text()).toContain('Methodenkompetenz');
    expect(text()).not.toContain('Werkzeuge');
    expect(text()).not.toContain('Praxis');
  });

  it('zeigt einen Hinweis, wenn die Beschreibung komplett leer ist', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    fixture.detectChanges();

    expect(text()).toContain('Keine Beschreibung vorhanden.');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('h3').length).toBe(0);
  });

  it('ergaenzt den lesbaren Teil der URL, wenn er fehlt', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));

    expect(navigateSpy).toHaveBeenCalledWith(['/module', 1, 'b11-programmierung-1'], { replaceUrl: true });
  });

  it('aendert die URL nicht und laedt nicht neu, wenn der lesbare Teil stimmt', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    navigateSpy.mockClear();

    paramMap.next(convertToParamMap({ id: '1', slug: 'b11-programmierung-1' }));

    expect(navigateSpy).not.toHaveBeenCalled();
    httpMock.expectNone(URL);
  });

  it('korrigiert einen falschen lesbaren Teil, ohne das Modul neu zu laden', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    navigateSpy.mockClear();

    paramMap.next(convertToParamMap({ id: '1', slug: 'quatsch' }));

    expect(navigateSpy).toHaveBeenCalledWith(['/module', 1, 'b11-programmierung-1'], { replaceUrl: true });
    httpMock.expectNone(URL);
  });

  it('zeigt "nicht gefunden" ohne Anfrage, wenn die ID in der URL keine gültige Zahl ist', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));

    paramMap.next(convertToParamMap({ id: 'abc' }));
    fixture.detectChanges();

    httpMock.expectNone((request) => request.url.includes('NaN'));
    expect(text()).toContain('konnte nicht gefunden werden');
  });

  it('zeigt "nicht gefunden", wenn das Backend 404 liefert', () => {
    httpMock.expectOne(URL).flush('Not Found', { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(text()).toContain('konnte nicht gefunden werden');
    expect(text()).not.toContain('konnte nicht geladen werden');
    expect(text()).not.toContain('Programmierung 1');
  });

  it('zeigt eine Fehlermeldung, wenn das Backend einen Serverfehler liefert', () => {
    httpMock.expectOne(URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('konnte nicht geladen werden');
    expect(text()).not.toContain('konnte nicht gefunden werden');
  });

  it('zeigt eine Fehlermeldung, wenn das Backend nicht erreichbar ist', () => {
    httpMock.expectOne(URL).error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(text()).toContain('konnte nicht geladen werden');
  });

  it('lädt neu, wenn sich die ID in der URL ändert', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    fixture.detectChanges();

    paramMap.next(convertToParamMap({ id: '2' }));
    httpMock
      .expectOne(`${API_URL}/modules/2/details`)
      .flush(withDetails({ ...testModul, id: 2, name: 'Programmierung 2', moduleNumber: 'B21' }));
    fixture.detectChanges();

    expect(text()).toContain('Programmierung 2');
    expect(text()).not.toContain('Programmierung 1');
  });

  it('zeigt beim Wechsel zu einem anderen Modul keinen Ladehinweis, sondern bis zur Antwort das alte Modul', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    fixture.detectChanges();

    paramMap.next(convertToParamMap({ id: '2' }));
    fixture.detectChanges();

    expect(text()).not.toContain('Modul wird geladen');
    expect(text()).toContain('Programmierung 1');
    httpMock.expectOne(`${API_URL}/modules/2/details`).flush(withDetails({ ...testModul, id: 2 }));
  });

  it('gibt den Workload pro Semester vom Service weiter', () => {
    httpMock.expectOne(URL);
    expect(fixture.componentInstance.getWorkloadPerSemester(5)).toBe(150);
  });

  it('gibt den Workload pro Woche vom Service weiter', () => {
    httpMock.expectOne(URL);
    expect(fixture.componentInstance.getWorkloadPerWeek(5)).toBe(10);
  });

  it('laedt die Semesterplaene neu, wenn ueber den EnrollButton eingeplant wurde', () => {
    httpMock.expectOne(URL).flush(withDetails(testModul));
    fixture.detectChanges();

    const enrollButton = fixture.debugElement.query(By.directive(EnrollButton)).componentInstance as EnrollButton;
    enrollButton.enrolled.emit();

    httpMock.expectOne(`${API_URL}/semesterplans`).flush([]);
  });
});