import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, map, tap } from 'rxjs';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ErrorSnackbar } from '../error-snackbar/error-snackbar';

// Plant ein Modul in einem Semesterplan ein und zeigt die Meldung dazu.
// Genutzt per Drag-and-Drop im Modulplaner und ueber "Einplanen" (EnrollButton), damit die Meldung
// immer gleich aussieht, egal wie man einplant.
@Service()
export class ModuleEnrollment {
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly router = inject(Router);

  // Liefert nach erfolgreichem Einplanen einen Wert, damit die aufrufende Stelle neu laden bzw. Bescheid sagen kann.
  // Bei einem Fehler zeigt der Service die Fehlermeldung, das Observable endet dann ohne Wert.
  // showPlannerLink: Die Bestaetigung bietet "Zum Modulplaner" an (z. B. auf der Detailseite).
  // Wie jedes Observable passiert erst etwas, wenn die aufrufende Stelle subscribe() aufruft.
  createEnrollment(module: Module, plan: SemesterPlan, showPlannerLink = false): Observable<void> {
    // Luecke (id null): kein echter Plan, nicht befuellbar. Normalerweise blenden die Templates Luecken als Ziel aus.
    if (plan.id === null) return EMPTY;
    return this.semesterPlanApi.createEnrollment(plan.id, module.id).pipe(
      tap(() => this.showSuccess(module, plan, showPlannerLink)),
      map(() => undefined),
      catchError((err: HttpErrorResponse) => {
        this.errorSnackbar.showError(err, 'Modul konnte nicht eingeplant werden.');
        return EMPTY;
      }),
    );
  }

  private showSuccess(module: Module, plan: SemesterPlan, showPlannerLink: boolean): void {
    const action = showPlannerLink ? 'Zum Modulplaner' : 'OK';
    const snackBarRef = this.snackBar.open(`${module.name} wurde in ${plan.semesterLabel} eingeplant.`, action, {
      duration: 3000,
    });
    if (showPlannerLink) {
      snackBarRef.onAction().subscribe(() => this.router.navigate(['/module-planner']));
    }
  }
}
