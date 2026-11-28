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
    getSemesterplan(): Observable<Semesterplan[]> {
        return this.http.get<Semesterplan[]>(`${this.baseUrl}/semesterplans`);
    }

    getModules(): Observable<Module[]> {
        return this.http.get<Module[]>(`${this.baseUrl}/modules`);
    }
    //TODO: Nach unserem Glossar besser addEnrollment() 
    addEnrollModule(planId: number, moduleId: number): Observable<Enrollment> {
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
