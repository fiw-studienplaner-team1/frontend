// Studienfortschritt fuer die Startseite: Semester-Leiste und Kacheln (Notenschnitt, ECTS, abgeschlossene Module).
// Das Backend liefert dafuer keine fertigen Zahlen, deshalb werden sie hier aus den Pruefungsversuchen
// (GET /exam-attempts/by-module) und dem Modulkatalog (GET /modules) berechnet.
import { ModuleExamOverview } from './exam-attempt';
import { Module } from './module';

// ---------- Semester-Leiste ----------

// completed = Semester liegt in der Vergangenheit, current = laeuft gerade, open = liegt in der Zukunft
export type SemesterProgressStatus = 'completed' | 'current' | 'open';

// Ein Semester in der Leiste auf der Startseite
export interface SemesterProgressItem {
  semesterNumber: number; // Fachsemester, 1 = erstes Semester
  termLabel: string; // z. B. "WiSe 2026/27", wie semesterLabel im Semesterplan
  status: SemesterProgressStatus;
  progressPercent: number; // Fuellung des Balkens, 0 bis 100
}

// Status als Text, z. B. fuer Screenreader (der Balken zeigt ihn sonst nur ueber die Farbe)
export const SEMESTER_PROGRESS_STATUS_LABEL: Record<SemesterProgressStatus, string> = {
  completed: 'abgeschlossen',
  current: 'aktuell',
  open: 'offen',
};

// ---------- Kacheln ----------

// ECTS fuer den Bachelor-Abschluss. Steht nicht im Backend, deshalb hier fest.
export const TOTAL_ECTS = 180;

// Anzahl der bestandenen Module (Kachel "Abgeschlossen")
export function countCompletedModules(overviews: ModuleExamOverview[]): number {
  return overviews.filter((overview) => overview.moduleExamStatus === 'BESTANDEN').length;
}

// Summe der ECTS aller bestandenen Module (Kachel "ECTS-Punkte").
// Die Pruefungsuebersicht enthaelt keine ECTS, deshalb wird das Modul ueber die Modulnummer im Katalog gesucht.
// Fehlt es dort, zaehlt es mit 0 ECTS.
export function calculateEarnedEcts(overviews: ModuleExamOverview[], modules: Module[]): number {
  let earnedEcts = 0;
  for (const overview of overviews) {
    if (overview.moduleExamStatus === 'BESTANDEN') {
      const passedModule = modules.find((module) => module.moduleNumber === overview.moduleNumber);
      earnedEcts += passedModule?.ects ?? 0;
    }
  }
  return earnedEcts;
}

// Notendurchschnitt (Kachel "Notendurchschnitt"): einfacher Durchschnitt der Noten, mit denen Module bestanden wurden.
// Nicht bestandene Versuche (z. B. 5,0 vor einer 2,3) und unbenotete Module zaehlen nicht mit.
// null, solange es noch keine Note gibt. Gerundet wird erst in der Anzeige (formatGrade).
// TODO: Mit dem Team klaeren, ob nach ECTS gewichtet werden soll (wie bei der Abschlussnote laut StuPO).
export function calculateGradeAverage(overviews: ModuleExamOverview[]): number | null {
  const grades: number[] = [];
  for (const overview of overviews) {
    // Pro Modul gibt es hoechstens einen bestandenen Versuch (danach laesst das Backend keinen mehr zu)
    const passedAttempt = overview.examAttempts.find(
      (attempt) => attempt.passed === true && attempt.grade !== null,
    );
    // grade noch einmal pruefen, damit TypeScript weiss, dass es eine Zahl ist
    if (passedAttempt && passedAttempt.grade !== null) {
      grades.push(passedAttempt.grade);
    }
  }

  if (grades.length === 0) {
    return null;
  }

  let sum = 0;
  for (const grade of grades) {
    sum += grade;
  }
  return sum / grades.length;
}
