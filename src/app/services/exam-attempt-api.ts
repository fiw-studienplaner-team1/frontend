import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ExamAttempt, ExamAttemptRequest, ModuleExamOverview } from '../models/exam-attempt';
import { API_URL } from './api.config';

@Service()
export class ExamAttemptApi {
  private readonly http = inject(HttpClient);
  private baseUrl = API_URL;

  // Nur Module mit mindestens einem Versuch
  getAllExamAttemptsByModule(): Observable<ModuleExamOverview[]> {
    return this.http.get<ModuleExamOverview[]>(`${this.baseUrl}/exam-attempts/by-module`);
  }

  // Ein Versuch gehoert immer zu einer Belegung: Das Modul muss vorher eingeplant sein.
  // Das Backend antwortet mit 409, wenn das Modul bestanden ist oder alle Versuche verbraucht sind.
  createExamAttempt(
    planId: number,
    enrollmentId: number,
    request: ExamAttemptRequest,
  ): Observable<ExamAttempt> {
    return this.http.post<ExamAttempt>(
      `${this.baseUrl}/semesterplans/${planId}/enrollments/${enrollmentId}/exam-attempts`,
      request,
    );
  }

  updateExamAttempt(id: number, request: ExamAttemptRequest): Observable<ExamAttempt> {
    return this.http.put<ExamAttempt>(`${this.baseUrl}/exam-attempts/${id}`, request);
  }

  // Das Backend nummeriert die uebrigen Versuche danach neu
  deleteExamAttemptById(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/exam-attempts/${id}`);
  }

  // Alle gueltigen Noten fuer die Auswahl, z. B. 1.0, 1.3, ..., 5.0
  getAllGrades(): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/grades`);
  }
}
