import { HttpClient } from "@angular/common/http";
import { Service, inject } from "@angular/core";
import { Observable } from "rxjs";
import { Enrollment, SemesterPlan, SemesterPlanType } from "../models/semester-plan";
import { API_URL } from "./api.config";

export interface ClearEnrollmentsResponse {
    removedCount: number; // Anzahl der geloeschten Belegungen
}

@Service()
export class SemesterPlanApi {
    private readonly http = inject(HttpClient);
    private baseUrl = API_URL;

    //in der API holt nur die Daten vom Backend
    getAllSemesterPlans(): Observable<SemesterPlan[]> {
        return this.http.get<SemesterPlan[]>(`${this.baseUrl}/semesterplans`);
    }

    // Legt einen leeren Semesterplan am Ende an: beim ersten Mal das aktuelle Semester,
    // danach das Semester nach dem letzten Plan (das berechnet das Backend).
    createSemesterPlan(): Observable<SemesterPlan> {
        return this.http.post<SemesterPlan>(`${this.baseUrl}/semesterplans`, null);
    }

    // Legt die Semesterplaene ab dem Startsemester der Studentin an (mindestens 6) und liefert danach ALLE Plaene.
    // Nur aufrufen, wenn sie noch keinen Plan hat: Sonst entstehen auch bewusst geloeschte Plaene neu.
    createStartPlans(): Observable<SemesterPlan[]> {
        return this.http.post<SemesterPlan[]>(`${this.baseUrl}/semesterplans/start-plans`, null);
    }

    // Entfernt einen Semesterplan. Das Backend antwortet mit 409, wenn noch Module eingeplant sind.
    deleteSemesterPlanById(planId: number): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/semesterplans/${planId}`);
    }

    createEnrollment(planId: number, moduleId: number): Observable<Enrollment> {
        return this.http.post<Enrollment>(`${this.baseUrl}/semesterplans/${planId}/enrollments`, { moduleId });
    }

    // Verschiebt eine Belegung in einen anderen Semesterplan
    moveEnrollment(sourcePlanId: number, enrollmentId: number, targetPlanId: number): Observable<Enrollment> {
        return this.http.put<Enrollment>(
            `${this.baseUrl}/semesterplans/${sourcePlanId}/enrollments/${enrollmentId}/move`,
            { targetSemesterPlanId: targetPlanId },
        );
    }

    deleteEnrollmentById(planId: number, enrollmentId: number): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/semesterplans/${planId}/enrollments/${enrollmentId}`);
    }
    
    setLocked(planId: number, locked: boolean): Observable<SemesterPlan> {
        return this.http.put<SemesterPlan>(`${this.baseUrl}/semesterplans/${planId}/locked`, { locked });
    }

    setSemesterPlanType(planId: number, semesterPlanType: SemesterPlanType): Observable<SemesterPlan> {
        return this.http.put<SemesterPlan>(`${this.baseUrl}/semesterplans/${planId}/semester-plan-type`, { semesterPlanType });
    }
 
    // Entfernt in einem Aufruf alle Belegungen aus allen ungesperrten
    // Semesterplaenen, die keinen Pruefungsversuch haben.
    clearEnrollments(): Observable<ClearEnrollmentsResponse> {
        return this.http.post<ClearEnrollmentsResponse>(`${this.baseUrl}/semesterplans/clear-enrollments`, null);
    }
}
