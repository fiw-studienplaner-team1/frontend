import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SemesterOfStudy } from '../models/student';
import { API_URL } from './api.config';

@Service()
export class StudentApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/students`;

  // Fachsemester und Regelstudienzeit der angemeldeten Studentin. Wer das ist, erkennt das Backend am Token.
  // 404, wenn das Konto kein Studierendenprofil hat (z. B. Lehrende).
  getSemesterOfStudy(): Observable<SemesterOfStudy> {
    return this.http.get<SemesterOfStudy>(`${this.baseUrl}/me/semester-of-study`);
  }
}
