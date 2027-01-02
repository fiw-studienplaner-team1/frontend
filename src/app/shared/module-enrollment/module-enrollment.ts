import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SNACK_BAR_CONFIG } from '../snack-bar-config/snack-bar-config';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, filter, map, of, switchMap, tap } from 'rxjs';
import { Module } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ErrorSnackbar } from '../error-snackbar/error-snackbar';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { ConfirmService } from '../confirm-dialog/confirm-dialog';
import { buildPrerequisiteWarning } from './prerequisite-warning';

// Plant ein Modul in einem Semesterplan ein und zeigt die Meldung dazu.
// Genutzt per Drag-and-Drop im Modulplaner und ueber "Einplanen" (EnrollButton), damit die Meldung
// immer gleich aussieht, egal wie man einplant.
@Service()
export class ModuleEnrollment {
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly router = inject(Router);
  private readonly modulePrerequisitesApi = inject(ModulePrerequisitesApi);
  private readonly confirmService = inject(ConfirmService);

  // Liefert nach erfolgreichem Einplanen einen Wert, damit die aufrufende Stelle neu laden bzw. Bescheid sagen kann.
  // Bei einem Fehler zeigt der Service die Fehlermeldung, das Observable endet dann ohne Wert.
  // showPlannerLink: Die Bestaetigung bietet "Zum Modulplaner" an (z. B. auf der Detailseite).
  // Wie jedes Observable passiert erst etwas, wenn die aufrufende Stelle subscribe() aufruft.
  createEnrollment(module: Module, plan: SemesterPlan, showPlannerLink = false): Observable<void> {
    // Luecke (id null): kein echter Plan, nicht befuellbar. Normalerweise blenden die Templates Luecken als Ziel aus.
    if (plan.id === null) return EMPTY;
    const planId = plan.id; // Konstante, damit TypeScript auch im switchMap weiss, dass die id nicht null ist

    // Erst die Voraussetzungen pruefen, als waere das Modul schon eingeplant (switchMap wartet auf das Pruefergebnis).
    // Das Backend prueft alle Plaene; das neue Modul erkennt man daran, dass es noch keine Belegung hat (enrollmentId null).
    // Sind welche nicht erfuellt, erscheint ein Warn-Dialog; nur bei "Fortfahren" wird eingeplant.
    // Bei "Abbrechen" filtert filter() das false heraus: Das Observable endet ohne Wert, also ohne Meldung/Neuladen.
    return this.modulePrerequisitesApi.checkPlannedChanges([{ moduleId: module.id, targetSemesterPlanId: planId }]).pipe(
      switchMap((results) => {
        const result = results.find((r) => r.enrollmentId === null);
        const warning = result ? buildPrerequisiteWarning(module.name, result) : null;
        return warning ? this.confirmService.confirm(warning) : of(true);
      }),
      filter((confirmed) => confirmed),
      switchMap(() => this.semesterPlanApi.createEnrollment(planId, module.id)),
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
    const snackBarRef = this.snackBar.open(`${module.name} wurde in ${plan.semesterLabel} eingeplant.`, action, SNACK_BAR_CONFIG);
    if (showPlannerLink) {
      snackBarRef.onAction().subscribe(() => this.router.navigate(['/module-planner']));
    }
  }
}
