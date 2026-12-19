import { Component, computed, inject, input, output } from '@angular/core';
import { Module, fitsCycle } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { ModuleEnrollment } from '../module-enrollment/module-enrollment';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  imports: [MatButtonModule, MatMenuModule, MatTooltipModule],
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

  enrolledSemesterPlan = computed(() =>
    this.semesterPlans().find((plan) => plan.modules.some((enrollment) => enrollment.moduleId === this.module().id)));

  // Urlaubssemester bleiben im Menue sichtbar, sind aber deaktiviert und tragen einen Hinweis
  // (Tooltip), statt herausgefiltert zu werden - analog zu gesperrten Zielsemestern im
  // Verschieben-Menue der Semesterkachel. Gesperrte Semester bleiben hier bewusst auswaehlbar:
  // Das Backend lehnt ab und die verstaendliche Meldung kommt ueber die ErrorSnackbar.
  isLeaveSemester(plan: SemesterPlan): boolean {
    return plan.semesterPlanType === 'URLAUB';
  }
  
  // Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim Drag-and-Drop im Modulplaner)
  createEnrollment(module: Module, plan: SemesterPlan): void {
    this.moduleEnrollment.createEnrollment(module, plan, this.showPlannerLink()).subscribe(() => this.enrolled.emit());
  }
}
