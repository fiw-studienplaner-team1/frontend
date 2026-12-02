import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SemesterplanApi } from './semesterplan-api';
import { SemesterPlan, Enrollment } from '../models/semesterplan';
import { Module } from '../models/module';

describe('SemesterplanApi', () => {
  let service: SemesterplanApi;
  let httpMock: HttpTestingController;
  const baseUrl = 'http://localhost:8080';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SemesterplanApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('getSemesterPlans', () => {
    it('sollte alle Semesterpläne per GET laden', () => {
      const mockPlans: SemesterPlan[] = [
        { id: 1, semesterId: 10, semesterLabel: 'WiSe 2026/27', modules: [] },
      ];

      service.getSemesterPlans().subscribe(plans => {
        expect(plans).toEqual(mockPlans);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans`);
      expect(req.request.method).toBe('GET');
      req.flush(mockPlans);
    });
  });

  describe('getModules', () => {
    it('sollte den Modulkatalog per GET laden', () => {
      const mockModules: Module[] = [
        { id: 1, name: 'Testmodul', moduleNumber: 'B11', shortName: null, moduleType: 'PFLICHT', ects: 5, weeklyHours: 4, cycle: 'WISE', moduleForm: 'SL' },
      ];

      service.getModules().subscribe(modules => {
        expect(modules).toEqual(mockModules);
      });

      const req = httpMock.expectOne(`${baseUrl}/modules`);
      expect(req.request.method).toBe('GET');
      req.flush(mockModules);
    });
  });

  describe('addEnrollment', () => { // ANGEPASST: war addEnrollModule
    it('sollte ein Modul per POST in einen Semesterplan einplanen', () => {
      const mockEnrollment: Enrollment = {
        id: 42, semesterPlanId: 1, moduleId: 1, // ANGEPASST: moduleOfferingId entfernt, kein Teil des Interface mehr
        moduleName: 'Testmodul', ects: 5, weeklyHours: 4,
      };

      service.addEnrollment(1, 1).subscribe(enrollment => { // ANGEPASST: war addEnrollModule
        expect(enrollment).toEqual(mockEnrollment);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/enrollments`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ moduleId: 1 });
      req.flush(mockEnrollment);
    });
  });

  // NEU: Tests fuer die beiden neuen Endpunkte (Verschieben/Loeschen)
  describe('updateEnrollment', () => {
    it('sollte eine Belegung per PUT in einen anderen Semesterplan verschieben', () => {
      const mockEnrollment: Enrollment = {
        id: 42, semesterPlanId: 2, moduleId: 1, // ANGEPASST: moduleOfferingId entfernt
        moduleName: 'Testmodul', ects: 5, weeklyHours: 4,
      };

      service.updateEnrollment(1, 42, 2).subscribe(enrollment => {
        expect(enrollment).toEqual(mockEnrollment);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/enrollments/42/move`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ targetSemesterPlanId: 2 });
      req.flush(mockEnrollment);
    });
  });

  describe('deleteEnrollmentById', () => {
    it('sollte eine Belegung per DELETE entfernen (204 ohne Body)', () => {
      let completed = false;

      service.deleteEnrollmentById(1, 42).subscribe({
        complete: () => { completed = true; },
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/enrollments/42`);
      expect(req.request.method).toBe('DELETE');
      // 204 No Content -> kein Body
      req.flush(null, { status: 204, statusText: 'No Content' });

      expect(completed).toBe(true);
    });
  });
});