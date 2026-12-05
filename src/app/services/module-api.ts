import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Module, ModuleWithDetails } from '../models/module';
import { API_URL } from './api.config';

@Service()
export class ModuleApi {
  private readonly http = inject(HttpClient);
  private baseUrl = `${API_URL}/modules`;

  //TODO: im Semester-Service mit reinnehemen, sobald die BE-Anbindung fuer Semester da ist
  private readonly HOURS_PER_ECTS: number = 30;
  private readonly LECTURE_WEEKS_PER_SEMESTER: number = 15;

  getAllModules(): Observable<Module[]> {
    return this.http.get<Module[]>(this.baseUrl);
  }

  getModuleById(id: number): Observable<Module> {
    return this.http.get<Module>(`${this.baseUrl}/${id}`);
  }

  getModuleWithDetails(id: number): Observable<ModuleWithDetails> {
    return this.http.get<ModuleWithDetails>(`${this.baseUrl}/${id}/details`);
  }

  getWorkloadPerSemester(ects: number): number {
    return (ects * this.HOURS_PER_ECTS);
  }

  getWorkloadPerWeek(ects: number): number {
    return (ects * this.HOURS_PER_ECTS) / this.LECTURE_WEEKS_PER_SEMESTER;
  }
}
