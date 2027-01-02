import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Module, fitsCycle } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { ModuleExamStatus } from '../../models/exam-attempt';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { ModuleEnrollment } from '../module-enrollment/module-enrollment';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { finalize } from 'rxjs';
import { isSelectableSemesterPlan, semesterPlanSelectionHint } from '../../models/semester-plan';

@Component({
  imports: [MatButtonModule, MatMenuModule, MatTooltipModule, MatProgressSpinnerModule],
  selector: 'app-enroll-button',
  styleUrl: './enroll-button.css',
  templateUrl: './enroll-button.html',
})
export class EnrollButton {
  private readonly moduleEnrollment = inject(ModuleEnrollment);

  module = input.required<Module>();
  semesterPlans = input.required<SemesterPlan[]>();
  enrolled = output<void>();
  // true: Die Bestaetigung bietet "Zum Modulplaner" an (z. B. auf der Detailseite).
  // Standard false, weil der Link im Modulplaner selbst keinen Sinn ergibt.
  showPlannerLink = input(false);

  // Nur Semesterplaene, in die man das Modul einplanen kann zeigen.
  // Methode ausgelagert in die Models/module.ts, weil sie auch in der Modulplaner-Seite genutzt wird.
  assignableSemesterPlans = computed(() =>
    this.semesterPlans().filter((plan) => plan.id !== null && fitsCycle(this.module().cycle, plan.semesterLabel)));

  // Bestanden und endgueltig nicht bestanden: Der Button zeigt den Stand statt "Einplanen".
  // Den Stand kennt nur die Seite (aus den Pruefungsversuchen); undefined = noch kein Versuch.
  examStatus = input<ModuleExamStatus>();

  // Semester einer Belegung ohne Pruefungsversuch. Eine Belegung mit Versuch zaehlt nicht:
  // Nach dem Nichtbestehen soll man das Modul wieder einplanen koennen.
  enrolledSemesterPlan = computed(() =>
    this.semesterPlans().find((plan) =>
      plan.modules.some((enrollment) => enrollment.moduleId === this.module().id && !enrollment.hasExamAttempt)));

  isSelectable(plan: SemesterPlan): boolean {
    return isSelectableSemesterPlan(plan);
  }
  
  selectionHint(plan: SemesterPlan): string {
    return semesterPlanSelectionHint(plan);
  }
  
  // false: Der Button plant nicht selbst ein, sondern meldet nur das gewaehlte Semester (planSelected).
  // So im Modulkatalog: Dort plant der Modulplaner ein, damit er Ladebalken und Neuladen steuert.
  selfEnroll = input(true);
  planSelected = output<SemesterPlan>();
  // Von aussen gesperrt, solange die Seite das Modul einplant (nur mit selfEnroll = false noetig)
  busy = input(false);

  // true, solange eingeplant wird (Voraussetzungen pruefen, ggf. Dialog, Einplanen): Button zeigt "Wird eingeplant …"
  saving = signal(false);
  isBusy = computed(() => this.saving() || this.busy());

  // Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim Drag-and-Drop im Modulplaner)
  // finalize laeuft immer am Ende: nach Erfolg, nach einem Fehler und wenn der Voraussetzungs-Dialog abgebrochen wurde
  createEnrollment(module: Module, plan: SemesterPlan): void {
    if (!this.selfEnroll()) {
      this.planSelected.emit(plan);
      return;
    }
    this.saving.set(true);
    this.moduleEnrollment.createEnrollment(module, plan, this.showPlannerLink())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe(() => this.enrolled.emit());
  }
}
