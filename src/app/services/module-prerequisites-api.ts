import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { EnrollmentPrerequisites, PlannedChange, PrerequisiteEdge } from '../models/prerequisite';
import { API_URL } from './api.config';

@Service()
export class ModulePrerequisitesApi {
  private readonly http = inject(HttpClient);
  private baseUrl = API_URL;

  // Prueft alle Semesterplaene so, als waeren die Aenderungen schon ausgefuehrt. Ohne Aenderungen: aktueller Stand.
  checkPlannedChanges(changes: PlannedChange[] = []): Observable<EnrollmentPrerequisites[]> {
    return this.http.post<EnrollmentPrerequisites[]>(`${this.baseUrl}/prerequisites/check`, { changes });
  }

  getAllPrerequisites(): Observable<PrerequisiteEdge[]> {
    return this.http.get<PrerequisiteEdge[]>(`${this.baseUrl}/prerequisites`);
  }
}
