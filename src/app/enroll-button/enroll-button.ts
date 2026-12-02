import { Component, computed, inject, input, output } from '@angular/core';
import { SemesterplanApi } from '../services/semesterplan-api';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Module, getModuleShortLabel } from '../models/module';
import { Semesterplan } from '../models/semesterplan';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';

@Component({
  imports: [MatButtonModule, MatMenuModule],
  selector: 'app-enroll-button',
  styleUrl: './enroll-button.css',
  templateUrl: './enroll-button.html',
})
export class EnrollButton {
  private api = inject(SemesterplanApi);
  private snackBar = inject(MatSnackBar);

  module = input.required<Module>();
  semesterPlans = input.required<Semesterplan[]>();
  enrolled = output<void>();

  // Nur echte Semesterplaene: Luecken (id null) aus GET /semesterplans kann man nicht befuellen.
  // Einen neuen Plan legt man im Modulplaner an.
  availablePlans = computed(() => this.semesterPlans().filter((plan) => plan.id !== null));

  // TODO: Moduleplanner soll diesen Button nutzen statt eigener addModule-Logik (moduleplanner.ts)
  addModule(module: Module, plan: Semesterplan): void {
    this.api.addEnrollment(plan.id, module.id).subscribe ({
      next: () => {
        this.snackBar.open(`${getModuleShortLabel(module)} wurde in ${plan.semesterLabel} eingeplant.`, 'OK', {
         duration: 3000,
        });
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
