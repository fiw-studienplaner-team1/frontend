// Pruefungsversuche einer Studentin. Felder wie die JSON-Antworten des Backends (Paket examAttempt).

// Ergebnis eines einzelnen Versuchs (Backend: Enum ExamStatus)
export type ExamStatus = 'BESTANDEN' | 'NICHT_BESTANDEN';

// Stand eines Moduls ueber alle Versuche (Backend: Enum ModuleExamStatus)
export type ModuleExamStatus = 'NOCH_NICHT_BESTANDEN' | 'BESTANDEN' | 'ENDGUELTIG_NICHT_BESTANDEN';

export const EXAM_STATUS_LABEL: Record<ExamStatus, string> = {
  BESTANDEN: 'bestanden',
  NICHT_BESTANDEN: 'nicht bestanden',
};

// Ein Pruefungsversuch (Backend: ExamAttemptResponseDTO)
export interface ExamAttempt {
  id: number;
  enrollmentId: number; // Belegung, zu der der Versuch gehoert
  attemptNumber: number; // 1, 2, ... chronologisch, vergibt das Backend
  grade: number | null; // null bei unbenoteten Modulen
  passed: boolean;
  status: ExamStatus;
}

// Alle Versuche eines Moduls mit Stand (Backend: ModuleExamOverviewDTO, aus GET /exam-attempts/by-module)
export interface ModuleExamOverview {
  moduleNumber: string;
  moduleName: string;
  gradable: boolean;
  usedAttempts: number;
  remainingAttempts: number | null; // null bei unbenoteten Modulen: keine Begrenzung
  moduleExamStatus: ModuleExamStatus;
  critical: boolean; // true = nur noch ein Versuch uebrig
  examAttempts: ExamAttempt[];
}

// Daten zum Eintragen und Korrigieren (Backend: ExamAttemptRequestDTO).
// Benotet: grade setzen, passed bestimmt das Backend aus der Note. Unbenotet: grade null, passed setzen.
export interface ExamAttemptRequest {
  grade: number | null;
  passed: boolean | null;
}

// Note in deutscher Schreibweise, z. B. 1.3 -> "1,3" und 5 -> "5,0"
export function formatGrade(grade: number): string {
  return grade.toFixed(1).replace('.', ',');
}

// Anzahl aller erlaubten Versuche. Das Backend liefert nur genutzte und uebrige Versuche, deshalb die Summe.
// null bei unbenoteten Modulen: keine Begrenzung.
export function getMaxAttempts(overview: ModuleExamOverview): number | null {
  return overview.remainingAttempts === null
    ? null
    : overview.usedAttempts + overview.remainingAttempts;
}

// Bestanden bis einschliesslich 4,0. Nur fuer die Anzeige im Dialog, verbindlich entscheidet das Backend (Enum Grade).
export function isPassingGrade(grade: number): boolean {
  return grade <= 4;
}

// Grund, warum fuer ein Modul kein weiterer Versuch moeglich ist. null = ein Versuch ist moeglich.
export function getBlockedReason(overview: ModuleExamOverview): string | null {
  switch (overview.moduleExamStatus) {
    case 'BESTANDEN':
      return 'bereits bestanden';
    case 'ENDGUELTIG_NICHT_BESTANDEN':
      return 'alle Versuche verbraucht';
    case 'NOCH_NICHT_BESTANDEN':
      return null;
  }
}
