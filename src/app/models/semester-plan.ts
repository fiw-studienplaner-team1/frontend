export interface Enrollment {
    id: number;
    semesterPlanId: number; 
    moduleId: number; 
    moduleName: string; 
    ects: number;
    weeklyHours: number;
}
// Art eines Semesterplans. Gehoert zum Semesterplan der Studentin, nicht zum Semester (das ist fuer alle gleich).
// Werte wie im spaeteren Backend-Enum SemesterPlanType.
export type SemesterPlanType = 'REGULAER' | 'URLAUB' | 'AUSLAND';

export const SEMESTER_PLAN_TYPE_LABEL: Record<SemesterPlanType, string> = {
    REGULAER: 'Regulär',
    URLAUB: 'Urlaubssemester',
    AUSLAND: 'Auslandssemester',
};

export interface SemesterPlan {
    id: number | null; // null = Luecke (siehe GET /semesterplans)
    semesterId: number;
    semesterLabel: string;
    modules: Enrollment[];
}
