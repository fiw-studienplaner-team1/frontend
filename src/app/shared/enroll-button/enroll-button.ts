import { Component, computed, inject, input, output } from '@angular/core';
import { Module } from '../../models/module';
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

  // Nur echte Semesterplaene: Luecken (id null) aus GET /semesterplans kann man nicht befuellen.
  // Einen neuen Plan legt man im Modulplaner an.
  assignableSemesterPlans = computed(() => this.semesterPlans().filter((plan) => plan.id !== null));

  // Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim Drag-and-Drop im Modulplaner)
  createEnrollment(module: Module, plan: SemesterPlan): void {
    this.moduleEnrollment.createEnrollment(module, plan, this.showPlannerLink()).subscribe(() => this.enrolled.emit());
  }
}
