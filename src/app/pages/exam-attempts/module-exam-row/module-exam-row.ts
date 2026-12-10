import { Component, computed, input, output } from '@angular/core';
import {
  EXAM_STATUS_LABEL,
  ExamAttempt,
  ModuleExamOverview,
  formatGrade,
  getBlockedReason,
  getMaxAttempts,
} from '../../../models/exam-attempt';

// open = noch nicht genutzt, locked = wird nach dem Bestehen nicht mehr gebraucht (ausgegraut)
type AttemptDot = 'passed' | 'failed' | 'open' | 'locked';

interface Badge {
  text: string;
  iconPath: string;
  style: 'success' | 'info' | 'neutral' | 'warning' | 'error';
}

// Status-Icons aus dem Design-System (Wiki: Design_System, Abschnitt 7), als SVG-Pfad im 24er Raster
const CHECK_ICON = 'M20 6 9 17l-5-5';
const CROSS_ICON = 'M18 6 6 18M6 6l12 12';
const CLOCK_ICON = 'M12 6v6l4 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z';
const WARNING_ICON =
  'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z';

// Zeile fuer ein Modul auf der Seite Pruefungsversuche: Stand, Punkte und alle Versuche.
// Zeigt nur an und meldet Klicks per Output. Laden und Speichern uebernimmt die Seite (ExamAttempts).
@Component({
  selector: 'app-module-exam-row',
  templateUrl: './module-exam-row.html',
  styleUrl: './module-exam-row.css',
})
export class ModuleExamRow {
  overview = input.required<ModuleExamOverview>();
  recommendedSemester = input<number>();

  addAttempt = output<void>();
  editAttempt = output<ExamAttempt>();
  deleteAttempt = output<ExamAttempt>();

  readonly statusLabel = EXAM_STATUS_LABEL;
  readonly formatGrade = formatGrade;

  blockedReason = computed(() => getBlockedReason(this.overview()));

  usageText = computed(() => {
    const used = this.overview().usedAttempts;
    if (used === 0) return 'Noch kein Versuch';
    const max = getMaxAttempts(this.overview());
    if (max === null) {
      return `${used} ${used === 1 ? 'Versuch' : 'Versuche'}, unbegrenzt`;
    }
    return `${used} von ${max} Versuchen genutzt`;
  });

  // Ein Punkt pro Versuch, danach einer pro uebrigem Versuch (unbenotete Module: keine uebrigen Punkte)
  dots = computed<AttemptDot[]>(() => {
    const { examAttempts, remainingAttempts, moduleExamStatus } = this.overview();
    const used = examAttempts.map((attempt): AttemptDot => (attempt.passed ? 'passed' : 'failed'));
    const unused: AttemptDot = moduleExamStatus === 'BESTANDEN' ? 'locked' : 'open';
    return [...used, ...Array<AttemptDot>(remainingAttempts ?? 0).fill(unused)];
  });

  badge = computed<Badge>(() => {
    const { moduleExamStatus, critical, remainingAttempts, usedAttempts } = this.overview();
    if (usedAttempts === 0) {
      return { text: 'Offen', iconPath: CLOCK_ICON, style: 'neutral' };
    }
    if (moduleExamStatus === 'BESTANDEN') {
      return { text: 'Bestanden', iconPath: CHECK_ICON, style: 'success' };
    }
    if (moduleExamStatus === 'ENDGUELTIG_NICHT_BESTANDEN') {
      return { text: 'Endgültig nicht bestanden', iconPath: CROSS_ICON, style: 'error' };
    }
    if (critical) {
      return { text: 'Kritisch – letzter Versuch', iconPath: WARNING_ICON, style: 'warning' };
    }
    const text =
      remainingAttempts === null ? 'Noch nicht bestanden' : `Noch ${remainingAttempts} Versuche`;
    return { text, iconPath: CLOCK_ICON, style: 'info' };
  });
}
