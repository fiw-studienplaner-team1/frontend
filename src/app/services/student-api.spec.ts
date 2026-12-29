import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SemesterOfStudy } from '../models/student';
import { API_URL } from './api.config';
import { StudentApi } from './student-api';

describe('StudentApi', () => {
  it('sollte das Fachsemester der angemeldeten Studentin laden', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const semester: SemesterOfStudy = { semesterOfStudy: 3, standardPeriod: 6 };
    let result: SemesterOfStudy | undefined;

    TestBed.inject(StudentApi).getSemesterOfStudy().subscribe((value) => (result = value));

    const request = http.expectOne(`${API_URL}/students/me/semester-of-study`);
    expect(request.request.method).toBe('GET');
    request.flush(semester);
    expect(result).toEqual(semester);
    http.verify();
  });
});
