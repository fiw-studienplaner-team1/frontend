import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ModulePrerequisitesApi } from './module-prerequisites-api';
import { PrerequisiteEdge } from '../models/prerequisite';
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

  // Wird spater fuer die Semesterplanvalidierung gebraucht (Methoden in der API sind auskommentiert)
  /* describe('HTTP-Aufrufe', () => {
    it('getPredecessorsByModuleNumber ruft /predecessors/{moduleNumber} auf', () => {
      service.getPredecessorsByModuleNumber('B34').subscribe();

      const request = httpTesting.expectOne(`${API_URL}/predecessors/B34`);
      expect(request.request.method).toBe('GET');
      request.flush([]);
    });

    it('getSuccessorsByModuleNumber ruft /successors/{moduleNumber} auf', () => {
      service.getSuccessorsByModuleNumber('B11').subscribe();

      const request = httpTesting.expectOne(`${API_URL}/successors/B11`);
      expect(request.request.method).toBe('GET');
      request.flush([]);
    });
  });*/
});