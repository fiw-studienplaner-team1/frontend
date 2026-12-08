import { Component, computed, inject, input, output } from '@angular/core';
import { CYCLE_SHORT_LABEL, Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { ModuleEnrollment } from '../module-enrollment/module-enrollment';

@Component({
  imports: [MatButtonModule, MatMenuModule],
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

  // Nur Semesterplaene, in die man das Modul einplanen kann, ohne Luecken und passend zum Turnus.
  assignableSemesterPlans = computed(() => {
    const cycle = this.module().cycle;
    const fitsCycle = (plan: SemesterPlan) =>
      cycle === null || cycle === 'SONST' || plan.semesterLabel.startsWith(CYCLE_SHORT_LABEL[cycle]);
    return this.semesterPlans().filter((plan) => plan.id !== null && fitsCycle(plan));
  });

  enrolledPlan = computed(() =>
    this.semesterPlans().find((plan) => plan.modules.some((enrollment) => enrollment.moduleId === this.module().id)));

  // Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim Drag-and-Drop im Modulplaner)
  createEnrollment(module: Module, plan: SemesterPlan): void {
    this.moduleEnrollment.createEnrollment(module, plan, this.showPlannerLink()).subscribe(() => this.enrolled.emit());
  }
}
