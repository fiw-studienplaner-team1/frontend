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

// Semesterbeginn als Monat (1 = Januar): Sommersemester ab April, Wintersemester ab Oktober
const SUMMER_START_MONTH = 4;
const WINTER_START_MONTH = 10;

// Semesterbezeichnung zu einem Datum, z. B. "SoSe 2027" oder "WiSe 2026/27".
// Gleiche Regel wie SemesterService.getOrCreateSemesterByDate im Backend. Das Format muss zu
// Semester.getSemesterLabel() im Backend passen, sonst wird im Modulplaner kein Semester als aktuell erkannt.
export function getSemesterLabelByDate(date: Date): string {
  const month = date.getMonth() + 1; // getMonth zaehlt ab 0 (Januar = 0)
  const year = date.getFullYear();
  const isSummer = month >= SUMMER_START_MONTH && month < WINTER_START_MONTH;
  if (isSummer) {
    return `SoSe ${year}`;
  }
  const winterStartYear = month >= WINTER_START_MONTH ? year : year - 1;
  const nextYearTwoDigits = String((winterStartYear + 1) % 100).padStart(2, '0');
  return `WiSe ${winterStartYear}/${nextYearTwoDigits}`;
}
