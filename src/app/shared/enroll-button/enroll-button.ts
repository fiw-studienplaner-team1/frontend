import { Component, computed, inject, input, output } from '@angular/core';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Module, getModuleShortLabel } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';

@Component({
  imports: [MatButtonModule, MatMenuModule],
  selector: 'app-enroll-button',
  styleUrl: './enroll-button.css',
  templateUrl: './enroll-button.html',
})
export class EnrollButton {
  private api = inject(SemesterPlanApi);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  module = input.required<Module>();
  semesterPlans = input.required<SemesterPlan[]>();
  enrolled = output<void>();
  // true: Die Bestaetigung bietet "Zum Modulplaner" an (z. B. auf der Detailseite).
  // Standard false, weil der Link im Modulplaner selbst keinen Sinn ergibt.
  showPlannerLink = input(false);

  // Nur echte Semesterplaene: Luecken (id null) aus GET /semesterplans kann man nicht befuellen.
  // Einen neuen Plan legt man im Modulplaner an.
  assignableSemesterPlans = computed(() => this.semesterPlans().filter((plan) => plan.id !== null));

  // TODO: ModulePlanner soll diesen Button nutzen statt eigener addModule-Logik (module-planner.ts)
  addModule(module: Module, plan: SemesterPlan): void {
    if (plan.id === null) return; // Luecke: nicht befuellbar, siehe assignableSemesterPlans
    this.api.createEnrollment(plan.id, module.id).subscribe ({
      next: () => {
        const action = this.showPlannerLink() ? 'Zum Modulplaner' : 'OK';
        const snackBarRef = this.snackBar.open(`${getModuleShortLabel(module)} wurde in ${plan.semesterLabel} eingeplant.`, action, {
          duration: 3000,
        });
        if (this.showPlannerLink()) {
          snackBarRef.onAction().subscribe(() => this.router.navigate(['/module-planner']));
        }
        this.enrolled.emit();
      },
      error: (err: HttpErrorResponse) => this.showError(err, 'Modul konnte nicht eingeplant werden.'),
    });
  }

  private showError(err: HttpErrorResponse, fallback: string): void {
    const message = err.error?.message ?? fallback;
    this.snackBar.open(message, 'Schließen', { duration: 5000 });
  }

}
