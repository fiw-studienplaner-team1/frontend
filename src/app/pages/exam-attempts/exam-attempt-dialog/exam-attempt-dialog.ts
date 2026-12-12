import { Component, Service, computed, inject, linkedSignal, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import {
  EXAM_STATUS_LABEL,
  ExamAttempt,
  ExamAttemptRequest,
  formatGrade,
  isPassingGrade,
} from '../../../models/exam-attempt';
import { Module } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';

export interface ExamAttemptDialogData {
  title: string;
  grades: number[];
  module: Module;
  isPlanned: boolean;
  assignableSemesterPlans: SemesterPlan[]; // zum Turnus passende Plaene, falls das Modul noch nicht eingeplant ist
  attempts?: ExamAttempt[]; // gesetzt = einen dieser Versuche bearbeiten, sonst neuen Versuch eintragen
  canAddAttempt?: boolean; // beim Bearbeiten auch "Neuer Versuch" anbieten
}

export interface ExamAttemptDialogResult {
  // Gewaehlter Plan, wenn das Modul erst noch eingeplant werden muss. null = schon eingeplant oder es gibt
  // noch kein passendes Semester, dann legt die Seite eins an.
  semesterPlanId: number | null;
  attempt: ExamAttempt | null; // bearbeiteter Versuch, null beim Eintragen
  request: ExamAttemptRequest | null; // null = Versuch loeschen
}

// Dialog zum Eintragen, Bearbeiten und Loeschen eines Pruefungsversuchs.
// Er sammelt nur die Eingaben ein, gespeichert wird auf der Seite (ExamAttempts).
@Component({
  selector: 'app-exam-attempt-dialog',
  imports: [MatDialogModule],
  templateUrl: './exam-attempt-dialog.html',
  styleUrl: './exam-attempt-dialog.css',
})
export class ExamAttemptDialog {
  readonly data = inject<ExamAttemptDialogData>(MAT_DIALOG_DATA);

  semesterPlanId = signal<number | null>(null);
  // Versuch, der bearbeitet wird. null = neuer Versuch, damit startet der Dialog, solange noch einer moeglich ist.
  // Sonst startet er mit dem letzten Versuch.
  attempt = signal<ExamAttempt | null>(
    this.data.canAddAttempt ? null : (this.data.attempts?.at(-1) ?? null),
  );
  // Werden neu vorbelegt, sobald ein anderer Versuch gewaehlt wird
  grade = linkedSignal<number | null>(() => this.attempt()?.grade ?? null);
  passed = linkedSignal<boolean | null>(() => this.attempt()?.passed ?? null);

  readonly formatGrade = formatGrade;
  readonly isPassingGrade = isPassingGrade;

  // Beim Bearbeiten gibt es schon eine Belegung, also nur beim Eintragen relevant
  readonly mustBePlanned = !this.data.isPlanned && !this.data.attempts;

  // Ohne passendes Semester gibt es nichts auszuwaehlen
  readonly mustChooseSemester = this.mustBePlanned && this.data.assignableSemesterPlans.length > 0;

  // Fertige Eingabe, null solange etwas fehlt (dann ist "Speichern" gesperrt)
  result = computed<ExamAttemptDialogResult | null>(() => {
    if (this.mustChooseSemester && this.semesterPlanId() === null) return null;
    const { gradable } = this.data.module;
    if ((gradable ? this.grade() : this.passed()) === null) return null;
    return {
      semesterPlanId: this.semesterPlanId(),
      attempt: this.attempt(),
      request: gradable
        ? { grade: this.grade(), passed: null }
        : { grade: null, passed: this.passed() },
    };
  });

  // Ergebnis fuer den Button "Loeschen"
  deleteResult = computed<ExamAttemptDialogResult>(() => ({
    semesterPlanId: null,
    attempt: this.attempt(),
    request: null,
  }));

  // Text in der Auswahl, z. B. "Versuch 1: 5,0" oder "Versuch 1: nicht bestanden"
  getAttemptLabel({ attemptNumber, grade, status }: ExamAttempt): string {
    return `Versuch ${attemptNumber}: ${grade === null ? EXAM_STATUS_LABEL[status] : formatGrade(grade)}`;
  }

  // "Neuer Versuch" hat den leeren Wert
  onAttemptChange(event: Event): void {
    const id = this.selectedNumber(event);
    this.attempt.set(this.data.attempts?.find((attempt) => attempt.id === id) ?? null);
  }

  onSemesterPlanChange(event: Event): void {
    this.semesterPlanId.set(this.selectedNumber(event));
  }

  onGradeChange(event: Event): void {
    this.grade.set(this.selectedNumber(event));
  }

  // "Bitte waehlen" hat den leeren Wert
  private selectedNumber(event: Event): number | null {
    const value = (event.target as HTMLSelectElement).value;
    return value === '' ? null : Number(value);
  }
}

@Service()
export class ExamAttemptDialogService {
  private readonly dialog = inject(MatDialog);

  // Liefert undefined, wenn abgebrochen wurde
  open(data: ExamAttemptDialogData): Observable<ExamAttemptDialogResult | undefined> {
    return this.dialog
      .open<ExamAttemptDialog, ExamAttemptDialogData, ExamAttemptDialogResult>(ExamAttemptDialog, {
        data,
        width: '520px',
      })
      .afterClosed();
  }
}
