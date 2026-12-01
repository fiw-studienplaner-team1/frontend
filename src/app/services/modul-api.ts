import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Module, ModuleWithDetails } from '../models/module';

// TODO in den anderen APIs anpassen, alles zu @Service?
@Service()
export class ModulApi {
  private http = inject(HttpClient);
  private url = 'http://localhost:8080/modules';

  //TODO: im Semester-Service mit reinnehemen, sobald die BE-Anbindung fuer Semester da ist
  private readonly HOURS_PER_ECTS: number = 30;
  private readonly LECTURE_WEEKS_PER_SEMESTER: number = 15;

  getModule(): Observable<Module[]> {
    return this.http.get<Module[]>(this.url);
  }

  getModuleById(id: number): Observable<Module> {
  return this.http.get<Module>(`${this.url}/${id}`);
  }

  getModuleWithDetails(id: number): Observable<ModuleWithDetails> {
    return this.http.get<ModuleWithDetails>(`${this.url}/${id}/details`);
  }

  getWorkloadPerSemester(ects: number): number {
    return (ects * this.HOURS_PER_ECTS);
  }

  getWorkloadPerWeek(ects: number): number {
    return (ects * this.HOURS_PER_ECTS) / this.LECTURE_WEEKS_PER_SEMESTER;
  }
}