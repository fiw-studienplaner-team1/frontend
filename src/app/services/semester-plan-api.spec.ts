import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SemesterPlanApi } from './semester-plan-api';
import { SemesterPlan, Enrollment } from '../models/semester-plan';
import { API_URL } from './api.config';

describe('SemesterPlanApi', () => {
  let service: SemesterPlanApi;
  let httpMock: HttpTestingController;
  const baseUrl = API_URL;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SemesterPlanApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('getAllSemesterPlans', () => {
    it('sollte alle Semesterpläne per GET laden', () => {
      const mockPlans: SemesterPlan[] = [
        { id: 1, semesterId: 10, semesterLabel: 'WiSe 2026/27', modules: [], locked: false, semesterPlanType: 'REGULAER' },
      ];

      service.getAllSemesterPlans().subscribe(plans => {
        expect(plans).toEqual(mockPlans);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans`);
      expect(req.request.method).toBe('GET');
      req.flush(mockPlans);
    });
  });

  describe('createEnrollment', () => {
    it('sollte ein Modul per POST in einen Semesterplan einplanen', () => {
      const mockEnrollment: Enrollment = {
        id: 42, semesterPlanId: 1, moduleId: 1,
        moduleName: 'Testmodul', ects: 5, weeklyHours: 4, hasExamAttempt: false,
      };

      service.createEnrollment(1, 1).subscribe(enrollment => {
        expect(enrollment).toEqual(mockEnrollment);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/enrollments`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ moduleId: 1 });
      req.flush(mockEnrollment);
    });
  });

  describe('moveEnrollment', () => {
    it('sollte eine Belegung per PUT in einen anderen Semesterplan verschieben', () => {
      const mockEnrollment: Enrollment = {
        id: 42, semesterPlanId: 2, moduleId: 1,
        moduleName: 'Testmodul', ects: 5, weeklyHours: 4, hasExamAttempt: false,
      };

      service.moveEnrollment(1, 42, 2).subscribe(enrollment => {
        expect(enrollment).toEqual(mockEnrollment);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/enrollments/42/move`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ targetSemesterPlanId: 2 });
      req.flush(mockEnrollment);
    });
  });

  describe('setSemesterPlanType', () => {
    it('sollte den Semestertyp per PUT setzen', () => {
      const mockPlan: SemesterPlan = { id: 1, semesterId: 10, semesterLabel: 'WiSe 2026/27', modules: [], locked: false, semesterPlanType: 'URLAUB' };

      service.setSemesterPlanType(1, 'URLAUB').subscribe(plan => {
        expect(plan).toEqual(mockPlan);
      });

      const req = httpMock.expectOne(`${baseUrl}/semesterplans/1/semester-plan-type`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ semesterPlanType: 'URLAUB' });
      req.flush(mockPlan);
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