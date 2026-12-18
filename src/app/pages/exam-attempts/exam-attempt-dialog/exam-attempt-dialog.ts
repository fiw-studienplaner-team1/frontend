import { Component, Service, computed, inject, linkedSignal, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import {
  EXAM_STATUS_LABEL,
  ExamAttempt,
  ExamAttemptRequest,
  formatGrade,
  getResultLabel,
  getStatusByGrade,
} from '../../../models/exam-attempt';
import { Module } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';

export interface ExamAttemptDialogData {
  title: string;
  grades: number[];
  module: Module;
  isPlanned: boolean;
  assignableSemesterPlans: SemesterPlan[]; // passende, nicht gesperrte Plaene, falls das Modul noch nicht eingeplant ist
  attempts?: ExamAttempt[]; // gesetzt = einen dieser Versuche bearbeiten, sonst neuen Versuch eintragen
  canAddAttempt?: boolean; // beim Bearbeiten auch "Neuer Versuch" anbieten
  semesterPlans?: SemesterPlan[]; // alle Plaene, beim Bearbeiten fuer das Semester der Versuche
}

// Semester fuer einen neuen Versuch: Das Modul ist schon eingeplant, es kommt in den gewaehlten Plan (id)
// oder die Seite legt erst das naechste passende Semester an
export type SemesterChoice = number | 'ALREADY_PLANNED' | 'CREATE_SEMESTER';

// Was die Seite nach dem Schliessen des Dialogs tun soll
export type ExamAttemptDialogResult =
  | { action: 'create'; semester: SemesterChoice; request: ExamAttemptRequest }
  | { action: 'update'; attempt: ExamAttempt; request: ExamAttemptRequest }
  | { action: 'delete'; attempt: ExamAttempt };

// Dialog zum Eintragen, Bearbeiten und Loeschen eines Pruefungsversuchs.
// Er sammelt nur die Eingaben ein, gespeichert wird auf der Seite (ExamAttempts).
@Component({
  selector: 'app-exam-attempt-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatRadioModule,
    MatSelectModule,
  ],
  templateUrl: './exam-attempt-dialog.html',
  styleUrl: './exam-attempt-dialog.css',
})
export class ExamAttemptDialog {
  readonly data = inject<ExamAttemptDialogData>(MAT_DIALOG_DATA);

  // Beim Bearbeiten gibt es schon eine Belegung, also nur beim Eintragen relevant
  readonly mustBePlanned = !this.data.isPlanned && !this.data.attempts;

  // Ohne passendes Semester gibt es nichts auszuwaehlen
  readonly mustChooseSemester = this.mustBePlanned && this.data.assignableSemesterPlans.length > 0;

  // null = es muss noch ein Semester gewaehlt werden
  semester = signal<SemesterChoice | null>(this.getInitialSemester());
  // Versuch, der bearbeitet wird. null = neuer Versuch, damit startet der Dialog, solange noch einer moeglich ist.
  // Sonst startet er mit dem letzten Versuch.
  attempt = signal<ExamAttempt | null>(
    this.data.canAddAttempt ? null : (this.data.attempts?.at(-1) ?? null),
  );
  // Werden neu vorbelegt, sobald ein anderer Versuch gewaehlt wird
  grade = linkedSignal<number | null>(() => this.attempt()?.grade ?? null);
  passed = linkedSignal<boolean | null>(() => this.attempt()?.passed ?? null);

  readonly formatGrade = formatGrade;
  readonly getStatusByGrade = getStatusByGrade;
  readonly statusLabel = EXAM_STATUS_LABEL;

  // Die Auswahl zeigt alle Versuche und ggf. "Neuer Versuch". Nur ein Eintrag = keine Auswahl noetig
  readonly hasAttemptChoice = this.data.canAddAttempt || (this.data.attempts?.length ?? 0) > 1;

  // Fertige Eingabe, null solange etwas fehlt (dann ist "Speichern" gesperrt)
  result = computed<ExamAttemptDialogResult | null>(() => {
    const { gradable } = this.data.module;
    if ((gradable ? this.grade() : this.passed()) === null) return null;
    const request: ExamAttemptRequest = gradable
      ? { grade: this.grade(), passed: null }
      : { grade: null, passed: this.passed() };

    const attempt = this.attempt();
    if (attempt) return { action: 'update', attempt, request };
    const semester = this.semester();
    return semester === null ? null : { action: 'create', semester, request };
  });

  // Ergebnis fuer den Button "Loeschen"
  getDeleteResult(attempt: ExamAttempt): ExamAttemptDialogResult {
    return { action: 'delete', attempt };
  }

  private getInitialSemester(): SemesterChoice | null {
    if (this.mustChooseSemester) return null;
    return this.mustBePlanned ? 'CREATE_SEMESTER' : 'ALREADY_PLANNED';
  }

  // Text in der Auswahl, z. B. "Versuch 1: 5,0 (WiSe 2026/27)" oder "Versuch 1: nicht bestanden (SoSe 2027)"
  getAttemptLabel(attempt: ExamAttempt): string {
    const label = `Versuch ${attempt.attemptNumber}: ${getResultLabel(attempt)}`;
    // Das Backend liefert zum Versuch nur die Belegung, das Semester steht am Plan mit dieser Belegung
    const plan = this.data.semesterPlans?.find(({ modules }) =>
      modules.some((enrollment) => enrollment.id === attempt.enrollmentId),
    );
    return plan ? `${label} (${plan.semesterLabel})` : label;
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
