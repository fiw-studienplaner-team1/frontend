import {Cycle} from './module';

// Ein Semester ist immer Winter- oder Sommersemester ('SONST' gibt es nur bei Modulen)
export type SemesterCycle = Exclude<Cycle, 'SONST'>;

// Ein Semester als Zyklus und Jahr. Beim Wintersemester ist das Jahr das Startjahr
// (WiSe 2026/27 = 2026), wie matriculationYear im Backend.
export interface SemesterPeriod {
  cycle: SemesterCycle;
  year: number;
}
export interface Enrollment {
    id: number;
    semesterPlanId: number; 
    moduleId: number; 
    moduleName: string; 
    ects: number;
    weeklyHours: number;
    hasExamAttempt: boolean;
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
    locked: boolean; // true = Plan ist gesperrt, keine Aenderungen moeglich
    semesterPlanType: SemesterPlanType;
}

// Semesterbeginn als Monat (1 = Januar): Sommersemester ab April, Wintersemester ab Oktober
const SUMMER_START_MONTH = 4;
const WINTER_START_MONTH = 10;

// Zu welchem Semester gehoert ein Datum? Gleiche Regel wie
// SemesterService.getOrCreateSemesterByDate im Backend.
export function getSemesterByDate(date: Date): SemesterPeriod {
  const month = date.getMonth() + 1; // getMonth zaehlt ab 0 (Januar = 0)
  const year = date.getFullYear();
  const isSummer = month >= SUMMER_START_MONTH && month < WINTER_START_MONTH;
  if (isSummer) {
    return { cycle: 'SOSE', year };
  }
  // Januar bis Maerz gehoeren noch zum Wintersemester des Vorjahres
  return { cycle: 'WISE', year: month >= WINTER_START_MONTH ? year : year - 1 };
}

// Einzige Stelle, die die Bezeichnung baut: "WiSe 2026/27" bzw. "SoSe 2026".
// Das Format muss zu Semester.getSemesterLabel() im Backend passen, sonst wird im
// Modulplaner kein Semester als aktuell erkannt.
export function getSemesterLabel(cycle: SemesterCycle, year: number): string {
  if (cycle === 'SOSE') {
    return `SoSe ${year}`;
  }
  const nextYearTwoDigits = String((year + 1) % 100).padStart(2, '0');
  return `WiSe ${year}/${nextYearTwoDigits}`;
}

// Zeitliche Reihenfolge eines Semesters als Zahl, damit man Semester mit < und > vergleichen kann.
// Jahr mal 10, beim Wintersemester plus 1: SoSe 2026 = 20260, WiSe 2026/27 = 20261, SoSe 2027 = 20270.
// Erwartet das Format von getSemesterLabel ("SoSe 2026" bzw. "WiSe 2026/27"), das Jahr steht an Stelle 5 bis 8.
export function getSemesterOrder(semesterLabel: string): number {
  const year = Number(semesterLabel.slice(5, 9));
  const winterOffset = semesterLabel.startsWith('WiSe') ? 1 : 0;
  return year * 10 + winterOffset;
}

// Das Semester nach einem Semester, nur fuer die Anzeige: "SoSe 2027" -> "WiSe 2027/28", "WiSe 2027/28" -> "SoSe 2028".
// Welches Semester wirklich angelegt wird, entscheidet weiter das Backend.
export function getNextSemesterLabel(semesterLabel: string): string {
  const year = Number(semesterLabel.slice(5, 9)); // gleiche Stelle wie in getSemesterOrder
  return semesterLabel.startsWith('SoSe') ? getSemesterLabel('WISE', year) : getSemesterLabel('SOSE', year + 1);
}

// Stand eines Semesterplans im Vergleich zum aktuellen Semester, fuer den Chip in der Semesterzeile
export type SemesterStatus = 'PAST' | 'CURRENT' | 'FUTURE';

export const SEMESTER_STATUS_LABEL: Record<SemesterStatus, string> = {
  PAST: 'Abgeschlossen',
  CURRENT: 'Aktuell',
  FUTURE: 'Geplant',
};

// Vor dem aktuellen Semester = abgeschlossen, danach = geplant. Vergleich ueber getSemesterOrder.
export function getSemesterStatus(semesterLabel: string, currentSemesterLabel: string): SemesterStatus {
  if (semesterLabel === currentSemesterLabel) return 'CURRENT';
  return getSemesterOrder(semesterLabel) < getSemesterOrder(currentSemesterLabel) ? 'PAST' : 'FUTURE';
}

// Kurzform fuer Stellen mit wenig Platz: "WiSe 2024/25" -> "WiSe 24/25", "SoSe 2025" -> "SoSe 25".
// getSemesterLabel selbst bleibt lang, weil darueber das aktuelle Semester erkannt wird.
export function getShortSemesterLabel(semesterLabel: string): string {
  return semesterLabel.replace(/ \d{2}(\d{2})/, ' $1');
}

// Semesterbezeichnung zu einem Datum, z. B. "SoSe 2027" oder "WiSe 2026/27"
export function getSemesterLabelByDate(date: Date): string {
  const { cycle, year } = getSemesterByDate(date);
  return getSemesterLabel(cycle, year);
}

// Gemeinsame Logik für Verschieben und Einplanen von Modulen: Nur in Semesterplänen, 
// die nicht gesperrt sind und kein Urlaubssemester sind, darf die Studentin Module einplanen.
export function isSelectableSemesterPlan(plan: SemesterPlan): boolean {
  return !plan.locked && plan.semesterPlanType !== 'URLAUB';
}

export function semesterPlanSelectionHint(plan: SemesterPlan): string {
  if (plan.locked) return `${plan.semesterLabel} ist gesperrt.`;
  if (plan.semesterPlanType === 'URLAUB') return `${plan.semesterLabel} ist ein Urlaubssemester.`;
  return '';
}