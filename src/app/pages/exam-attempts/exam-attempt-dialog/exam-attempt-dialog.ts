import { Component, Service, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import {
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
  attempt?: ExamAttempt; // gesetzt = Versuch korrigieren, sonst neuen Versuch eintragen
}

export interface ExamAttemptDialogResult {
  semesterPlanId: number | null; // nur gesetzt, wenn das Modul erst noch eingeplant werden muss
  request: ExamAttemptRequest;
}

// Dialog zum Eintragen und Korrigieren eines Pruefungsversuchs.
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
  grade = signal<number | null>(this.data.attempt?.grade ?? null);
  passed = signal<boolean | null>(this.data.attempt?.passed ?? null);

  readonly formatGrade = formatGrade;
  readonly isPassingGrade = isPassingGrade;

  // Beim Korrigieren gibt es schon eine Belegung, also nur beim Eintragen relevant
  readonly mustBePlanned = !this.data.isPlanned && !this.data.attempt;

  // Fertige Eingabe, null solange etwas fehlt (dann ist "Speichern" gesperrt)
  result = computed<ExamAttemptDialogResult | null>(() => {
    if (this.mustBePlanned && this.semesterPlanId() === null) return null;
    const { gradable } = this.data.module;
    if ((gradable ? this.grade() : this.passed()) === null) return null;
    return {
      semesterPlanId: this.mustBePlanned ? this.semesterPlanId() : null,
      request: gradable
        ? { grade: this.grade(), passed: null }
        : { grade: null, passed: this.passed() },
    };
  });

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
