import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ExamAttemptApi } from './exam-attempt-api';
import { ExamAttempt, ExamAttemptRequest, ModuleExamOverview } from '../models/exam-attempt';
import { API_URL } from './api.config';

describe('ExamAttemptApi', () => {
  let service: ExamAttemptApi;
  let httpMock: HttpTestingController;

  const failedAttempt: ExamAttempt = {
    id: 7,
    enrollmentId: 42,
    attemptNumber: 1,
    grade: 5.0,
    passed: false,
    status: 'NICHT_BESTANDEN',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExamAttemptApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('laedt die Versuche gruppiert nach Modul per GET', () => {
    const overviews: ModuleExamOverview[] = [
      {
        moduleNumber: 'B11',
        moduleName: 'Programmierung 1',
        gradable: true,
        usedAttempts: 1,
        remainingAttempts: 3,
        moduleExamStatus: 'NOCH_NICHT_BESTANDEN',
        critical: false,
        examAttempts: [failedAttempt],
      },
    ];
    let result: ModuleExamOverview[] | undefined;

    service.getAllExamAttemptsByModule().subscribe((data) => (result = data));

    const req = httpMock.expectOne(`${API_URL}/exam-attempts/by-module`);
    expect(req.request.method).toBe('GET');
    req.flush(overviews);
    expect(result).toEqual(overviews);
  });

  it('traegt einen Versuch per POST zu einer Belegung ein', () => {
    const request: ExamAttemptRequest = { grade: 5.0, passed: null };
    let result: ExamAttempt | undefined;

    service.createExamAttempt(3, 42, request).subscribe((data) => (result = data));

    const req = httpMock.expectOne(`${API_URL}/semesterplans/3/enrollments/42/exam-attempts`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush(failedAttempt);
    expect(result).toEqual(failedAttempt);
  });

  it('korrigiert einen Versuch per PUT', () => {
    const request: ExamAttemptRequest = { grade: null, passed: true };
    const updatedAttempt: ExamAttempt = {
      ...failedAttempt,
      grade: null,
      passed: true,
      status: 'BESTANDEN',
    };
    let result: ExamAttempt | undefined;

    service.updateExamAttempt(7, request).subscribe((data) => (result = data));

    const req = httpMock.expectOne(`${API_URL}/exam-attempts/7`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(request);
    req.flush(updatedAttempt);
    expect(result).toEqual(updatedAttempt);
  });

  it('loescht einen Versuch per DELETE', () => {
    let completed = false;

    service.deleteExamAttemptById(7).subscribe({ complete: () => (completed = true) });

    const req = httpMock.expectOne(`${API_URL}/exam-attempts/7`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    expect(completed).toBe(true);
  });

  it('laedt die gueltigen Noten per GET', () => {
    let result: number[] | undefined;

    service.getAllGrades().subscribe((data) => (result = data));

    const req = httpMock.expectOne(`${API_URL}/grades`);
    expect(req.request.method).toBe('GET');
    req.flush([1.0, 1.3, 5.0]);
    expect(result).toEqual([1.0, 1.3, 5.0]);
  });
});
