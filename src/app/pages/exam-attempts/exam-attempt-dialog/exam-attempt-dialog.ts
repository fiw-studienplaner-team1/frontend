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

// Ein Modul, wie es der Dialog zur Auswahl braucht
export interface ExamModuleOption {
  module: Module;
  blockedReason: string | null; // siehe getBlockedReason, null = Versuch moeglich
  isPlanned: boolean;
  assignableSemesterPlans: SemesterPlan[]; // zum Turnus passende Plaene, falls das Modul noch nicht eingeplant ist
}

export interface ExamAttemptDialogData {
  title: string;
  grades: number[];
  options: ExamModuleOption[];
  selectedOption?: ExamModuleOption; // gesetzt = Modul steht fest, keine Auswahl
  attempt?: ExamAttempt; // gesetzt = Versuch korrigieren, sonst neuen Versuch eintragen
}

export interface ExamAttemptDialogResult {
  module: Module;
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

  selectedOption = signal<ExamModuleOption | null>(this.data.selectedOption ?? null);
  semesterPlanId = signal<number | null>(null);
  grade = signal<number | null>(this.data.attempt?.grade ?? null);
  passed = signal<boolean | null>(this.data.attempt?.passed ?? null);

  readonly formatGrade = formatGrade;
  readonly isPassingGrade = isPassingGrade;

  // Beim Korrigieren gibt es schon eine Belegung, also nur beim Eintragen relevant
  mustBePlanned = computed(() => {
    const option = this.selectedOption();
    return option !== null && !option.isPlanned && !this.data.attempt;
  });

  // Fertige Eingabe, null solange etwas fehlt (dann ist "Speichern" gesperrt)
  result = computed<ExamAttemptDialogResult | null>(() => {
    const option = this.selectedOption();
    if (option === null) return null;
    if (this.mustBePlanned() && this.semesterPlanId() === null) return null;
    const { module } = option;
    if ((module.gradable ? this.grade() : this.passed()) === null) return null;
    return {
      module,
      semesterPlanId: this.mustBePlanned() ? this.semesterPlanId() : null,
      request: module.gradable
        ? { grade: this.grade(), passed: null }
        : { grade: null, passed: this.passed() },
    };
  });

  onModuleChange(event: Event): void {
    const moduleId = this.selectedNumber(event);
    this.selectedOption.set(this.data.options.find((o) => o.module.id === moduleId) ?? null);
    // Eingaben gelten nur fuer das vorherige Modul
    this.semesterPlanId.set(null);
    this.grade.set(null);
    this.passed.set(null);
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
