import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ModuleApi } from './module-api';
import { Module, ModuleWithDetails } from '../models/module';
import { API_URL } from './api.config';

describe('ModuleApi', () => {
  let api: ModuleApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ModuleApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('ruft GET /modules auf und liefert die Module', () => {
    const testDaten: Module[] = [
      { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', recommendedSemester: 1, ects: 6, weeklyHours: 6, moduleForm: 'SL', moduleType: 'PFLICHT', cycle: 'WISE', gradable: true },
    ];
    let ergebnis: Module[] = [];

    api.getAllModules().subscribe((m) => (ergebnis = m));

    const req = httpMock.expectOne(`${API_URL}/modules`);
    expect(req.request.method).toBe('GET');
    req.flush(testDaten);

    expect(ergebnis).toEqual(testDaten);
  });

  it('getModuleWithDetails ruft /modules/{id}/details auf und liefert Modul und Beschreibung', () => {
    const details: ModuleWithDetails = {
      module: { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', recommendedSemester: 1, ects: 6, weeklyHours: 6, moduleForm: 'SL', moduleType: 'PFLICHT', cycle: 'WISE', gradable: true },
      moduleDescription: {
        learningContent: ['Variablen und Datentypen', 'Kontrollstrukturen'],
        tools: ['Java'],
        practicalSkills: [],
        methodologicalCompetence: ['Probleme strukturiert zerlegen'],
      },
    };
    let ergebnis: ModuleWithDetails | undefined;

    api.getModuleWithDetails(1).subscribe((d) => (ergebnis = d));

    const anfrage = httpMock.expectOne(`${API_URL}/modules/1/details`);
    expect(anfrage.request.method).toBe('GET');
    anfrage.flush(details);

    expect(ergebnis).toEqual(details);
  });

  it('berechnet den Workload pro Semester aus den ECTS', () => {
    expect(api.getWorkloadPerSemester(5)).toBe(150);
  });

  it('berechnet den Workload pro Woche aus den ECTS', () => {
    expect(api.getWorkloadPerWeek(5)).toBe(10);
  });

  it('berechnet den Workload auch bei halben ECTS', () => {
    expect(api.getWorkloadPerSemester(2.5)).toBe(75);
    expect(api.getWorkloadPerWeek(2.5)).toBe(5);
  });
});