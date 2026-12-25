// Studienfortschritt fuer die Startseite: Semester-Leiste und Kacheln (Notenschnitt, ECTS, abgeschlossene Module).
// Das Backend liefert dafuer keine fertigen Zahlen, deshalb werden sie hier aus den Pruefungsversuchen
// (GET /exam-attempts/by-module), dem Modulkatalog (GET /modules) und den Semesterplaenen (GET /semesterplans) berechnet.
import { ModuleExamOverview } from './exam-attempt';
import { Module } from './module';
import { getSemesterOrder, SemesterPlan } from './semester-plan';

// ---------- Semester-Leiste ----------

// completed = Semester liegt in der Vergangenheit, current = laeuft gerade, open = liegt in der Zukunft
export type SemesterProgressStatus = 'completed' | 'current' | 'open';

// Ein Semester in der Leiste auf der Startseite
export interface SemesterProgressItem {
  semesterNumber: number; // Fachsemester, 1 = erstes Semester
  termLabel: string; // z. B. "WiSe 2026/27", wie semesterLabel im Semesterplan
  status: SemesterProgressStatus;
  progressPercent: number; // Fuellung des Balkens, 0 bis 100
  ects: number; // Summe der ECTS aller Belegungen im Semester ("27 ECTS", "24 belegt", "6 geplant")
}

// Status als Text, z. B. fuer Screenreader (der Balken zeigt ihn sonst nur ueber die Farbe)
export const SEMESTER_PROGRESS_STATUS_LABEL: Record<SemesterProgressStatus, string> = {
  completed: 'vergangen',
  current: 'aktuell',
  open: 'geplant',
};

// Fuellung des Balkens je Status. Das laufende Semester ist bewusst halb gefuellt;
// spaeter koennte man es nach den vergangenen Wochen im Semester berechnen.
// TODO: Laufendes Semester nach vergangenen Wochen fuellen (Semesterbeginn April/Oktober, siehe getSemesterByDate).
const PROGRESS_PERCENT_BY_STATUS: Record<SemesterProgressStatus, number> = {
  completed: 100,
  current: 50,
  open: 0,
};

// Baut die Semester-Leiste aus den Semesterplaenen (GET /semesterplans).
// Erwartet die Plaene schon gefiltert und in zeitlicher Reihenfolge: ohne Luecken (id null) und ohne
// Urlaubssemester, weil die nicht als Fachsemester zaehlen. Das Filtern macht die Home-Seite
// (countedSemesterPlans), damit diese Funktion nur die Leiste baut.
// currentLabel = aktuelles Semester als Text, z. B. "WiSe 2026/27" (getSemesterLabelByDate).
// Als Parameter statt new Date() hier drin, damit sich die Funktion mit festem Datum testen laesst.
// TODO: Status (vergangen, aktuell, geplant) vom Backend uebernehmen, sobald es ihn liefert.
export function buildSemesterProgress(
  plans: SemesterPlan[],
  currentLabel: string,
): SemesterProgressItem[] {
  // Zeitlich vergleichen statt ueber die Position in der Liste: Ist das aktuelle Semester ein
  // Urlaubssemester, fehlt es in plans, und die frueheren Semester sollen trotzdem als vergangen gelten.
  const currentOrder = getSemesterOrder(currentLabel);

  return plans.map((plan, index) => {
    const planOrder = getSemesterOrder(plan.semesterLabel);
    let status: SemesterProgressStatus = 'open';
    if (planOrder < currentOrder) {
      status = 'completed';
    } else if (planOrder === currentOrder) {
      status = 'current';
    }

    // ECTS des Semesters = Summe ueber alle Belegungen (plan.modules sind Belegungen mit ects)
    let ects = 0;
    for (const enrollment of plan.modules) {
      ects += enrollment.ects;
    }

    return {
      semesterNumber: index + 1,
      termLabel: plan.semesterLabel,
      status,
      progressPercent: PROGRESS_PERCENT_BY_STATUS[status],
      ects,
    };
  });
}

// ---------- Kacheln ----------

// ECTS fuer den Bachelor-Abschluss. Steht nicht im Backend, deshalb hier fest.
// TODO: Aus der StuPO im Backend laden, sobald es sie dort gibt.
export const TOTAL_ECTS = 180;

// Anzahl der bestandenen Module (Kachel "Abgeschlossen")
// TODO: Teilmodule mit 0 ECTS (z. B. B34.1) nicht mitzaehlen.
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
// TODO: Mit dem Team klaeren, ob nach ECTS gewichtet werden soll (wie bei der Abschlussnote laut StuPO)
//  und ob nicht bestandene Versuche (5,0) mitzaehlen sollen (bisher Variante A: nur bestandene Noten).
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
