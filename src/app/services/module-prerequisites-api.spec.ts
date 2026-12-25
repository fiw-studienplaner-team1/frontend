import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ModulePrerequisitesApi } from './module-prerequisites-api';
import { AllPrerequisitesOfModule, PrerequisiteEdge } from '../models/prerequisite';
import { API_URL } from './api.config';

/*
 * Testdaten (eine Kante pro Zeile in module_prerequisites):
 *
 *   1 (B11) ──empfohlen──> 2 (B21)
 *   1 (B11) ──notwendig──> 3 (B34)
 *   2 (B21) ──empfohlen──> 3 (B34)
 *   3 (B34) ──notwendig──> 4 (B56)
 *
 * 1 -> 3 gibt es auf zwei Wegen (direkt und über 2). Daran sieht man, ob doppelte Kanten entstehen.
 */
const B11_TO_B21: PrerequisiteEdge = { id: 1, predecessorModuleId: 1, predecessorModuleNumber: 'B11', successorModuleId: 2, successorModuleNumber: 'B21', prerequisiteMode: 'EMPFOHLEN' };
const B11_TO_B34: PrerequisiteEdge = { id: 2, predecessorModuleId: 1, predecessorModuleNumber: 'B11', successorModuleId: 3, successorModuleNumber: 'B34', prerequisiteMode: 'NOTWENDIG' };
const B21_TO_B34: PrerequisiteEdge = { id: 3, predecessorModuleId: 2, predecessorModuleNumber: 'B21', successorModuleId: 3, successorModuleNumber: 'B34', prerequisiteMode: 'EMPFOHLEN' };
const B34_TO_B56: PrerequisiteEdge = { id: 4, predecessorModuleId: 3, predecessorModuleNumber: 'B34', successorModuleId: 4, successorModuleNumber: 'B56', prerequisiteMode: 'NOTWENDIG' };

const ALL_PREREQUISITES: PrerequisiteEdge[] = [B11_TO_B21, B11_TO_B34, B21_TO_B34, B34_TO_B56];

describe('ModulePrerequisitesApi', () => {
  let service: ModulePrerequisitesApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ModulePrerequisitesApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('getAllPrerequisites', () => {
    it('ruft /prerequisites auf und liefert die Kanten zurück', () => {
      let result: PrerequisiteEdge[] = [];
      service.getAllPrerequisites().subscribe((data) => (result = data));

      const request = httpTesting.expectOne(`${API_URL}/prerequisites`);
      expect(request.request.method).toBe('GET');
      request.flush(ALL_PREREQUISITES);

      expect(result).toEqual(ALL_PREREQUISITES);
    });
  });

  describe('getCheckedPrerequisitesOfModule', () => {
    it('ruft /prerequisites/{moduleId} mit semesterPlanId auf und liefert das Ergebnis zurück', () => {
      const checked: AllPrerequisitesOfModule = { id: 3, moduleNumber: 'B34', modulePrerequisites: [], ectsPrerequisites: [] };
      let result: AllPrerequisitesOfModule | undefined;
      // Modul 3 und Plan 7: verschiedene Zahlen, damit ein Vertauschen auffaellt
      service.getCheckedPrerequisitesOfModule(3, 7).subscribe((data) => (result = data));

      const request = httpTesting.expectOne(`${API_URL}/prerequisites/3?semesterPlanId=7`);
      expect(request.request.method).toBe('GET');
      request.flush(checked);

      expect(result).toEqual(checked);
    });
  });
});