import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { Prerequisite, PrerequisiteEdge } from '../models/prerequisite';

@Service()
export class ModulePrerequisitesApi {
  private http = inject(HttpClient);
  private url = 'http://localhost:8080';

  // Wird spater fuer die Semesterplanvalidierung gebraucht
  /*getPredecessorsByModuleNumber(moduleNumber: string): Observable<Prerequisite[]> {
    return this.http.get<Prerequisite[]>(`${this.url}/predecessors/${moduleNumber}`);
  }*/

  // Wird spater fuer die Semesterplanvalidierung gebraucht
  /*getSuccessorsByModuleNumber(moduleNumber: string): Observable<Prerequisite[]> {
    return this.http.get<Prerequisite[]>(`${this.url}/successors/${moduleNumber}`);
  }*/

  getAllPrerequisites(): Observable<PrerequisiteEdge[]> {
    return this.http.get<PrerequisiteEdge[]>(`${this.url}/prerequisites`);
  }
}
