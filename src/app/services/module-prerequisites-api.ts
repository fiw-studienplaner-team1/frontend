import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { AllPrerequisitesOfModule, PrerequisiteEdge } from '../models/prerequisite';
import { API_URL } from './api.config';

@Service()
export class ModulePrerequisitesApi {
  private readonly http = inject(HttpClient);
  private baseUrl = API_URL;

  getCheckedPrerequisitesOfModule(moduleId: number, semesterPlanId: number): Observable<AllPrerequisitesOfModule> {
    return this.http.get<AllPrerequisitesOfModule>(`${this.baseUrl}/prerequisites/${moduleId}`, {params: {semesterPlanId}});
  }

  getAllPrerequisites(): Observable<PrerequisiteEdge[]> {
    return this.http.get<PrerequisiteEdge[]>(`${this.baseUrl}/prerequisites`);
  }
}
