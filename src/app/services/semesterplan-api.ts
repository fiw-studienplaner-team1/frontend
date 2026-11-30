import { HttpClient } from "@angular/common/http";
import { Injectable, Inject, inject } from "@angular/core";
import { Observable } from "rxjs";
import { Semesterplan } from "../models/semesterplan";
import { Module } from "../models/module";
import { Enrollment } from "../models/semesterplan";



@Injectable({ providedIn: 'root' })
export class SemesterplanApi {
    private http = inject(HttpClient);
    private baseUrl = 'http://localhost:8080';

    //TODO: Da Array, besser getSemesterplans()
    //in der API holt nur die Daten vom Backend
    getSemesterplan(): Observable<Semesterplan[]> {
        return this.http.get<Semesterplan[]>(`${this.baseUrl}/semesterplans`);
    }

    // Legt einen leeren Semesterplan am Ende an: beim ersten Mal das aktuelle Semester,
    // danach das Semester nach dem letzten Plan (das berechnet das Backend).
    addSemesterplan(): Observable<Semesterplan> {
        return this.http.post<Semesterplan>(`${this.baseUrl}/semesterplans`, null);
    }

    // Entfernt einen Semesterplan. Das Backend antwortet mit 409, wenn noch Module eingeplant sind.
    deleteSemesterplan(planId: number): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/semesterplans/${planId}`);
    }

    // TODO: Im Refinement anschauen: doppelt zu ModulApi.getModule() (beide GET /modules); nur eine Methode behalten.
    getModules(): Observable<Module[]> {
        return this.http.get<Module[]>(`${this.baseUrl}/modules`);
    }
    //TODO: Nach unserem Glossar besser addEnrollment() 
    addEnrollment(planId: number, moduleId: number): Observable<Enrollment> {
        return this.http.post<Enrollment>(`${this.baseUrl}/semesterplans/${planId}/enrollments`, { moduleId });
    }

    updateEnrollment(sourcePlanId: number, enrollmentId: number, targetPlanId: number): Observable<Enrollment> {
        return this.http.put<Enrollment>(
            `${this.baseUrl}/semesterplans/${sourcePlanId}/enrollments/${enrollmentId}/move`,
            { targetSemesterPlanId: targetPlanId },
        );
    }
 
    deleteEnrollmentById(planId: number, enrollmentId: number): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/semesterplans/${planId}/enrollments/${enrollmentId}`);
    }
}
