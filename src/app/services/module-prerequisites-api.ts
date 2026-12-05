import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { PrerequisiteEdge } from '../models/prerequisite';
import { API_URL } from './api.config';

@Service()
export class ModulePrerequisitesApi {
  private readonly http = inject(HttpClient);
  private baseUrl = API_URL;

  // Wird spater fuer die Semesterplanvalidierung gebraucht
  /*getPredecessorsByModuleNumber(moduleNumber: string): Observable<Prerequisite[]> {
    return this.http.get<Prerequisite[]>(`${this.baseUrl}/predecessors/${moduleNumber}`);
  }*/

  // Wird spater fuer die Semesterplanvalidierung gebraucht
  /*getSuccessorsByModuleNumber(moduleNumber: string): Observable<Prerequisite[]> {
    return this.http.get<Prerequisite[]>(`${this.baseUrl}/successors/${moduleNumber}`);
  }*/

  getAllPrerequisites(): Observable<PrerequisiteEdge[]> {
    return this.http.get<PrerequisiteEdge[]>(`${this.baseUrl}/prerequisites`);
  }
}
