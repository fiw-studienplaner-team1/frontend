import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, filter, map, of, switchMap, tap } from 'rxjs';
import { PlannedChange } from '../../models/prerequisite';
import { Enrollment, SemesterPlan } from '../../models/semester-plan';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import { ConfirmDialogItem, ConfirmDialogSection, ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { buildBrokenPrerequisites } from '../../shared/module-enrollment/prerequisite-warning';

// Fragt im Modulplaner vor dem Verschieben und Entfernen von Belegungen nach. Verliert dadurch ein Modul
// eine notwendige Voraussetzung (das prueft das Backend), steht das als Warnhinweis im Dialog.
// confirmMove und confirmRemoval liefern nur dann einen Wert, wenn die Aenderung passieren soll. Sie enden ohne Wert:
// - wenn im Dialog abgebrochen wurde
// - wenn schon eine Pruefung laeuft (sonst oeffnet ein Doppelklick zwei Dialoge)
// - wenn die Pruefung fehlschlaegt (mit Fehlermeldung)
@Service()
export class ChangeConfirmation {
  private readonly modulePrerequisitesApi = inject(ModulePrerequisitesApi);
  private readonly confirmService = inject(ConfirmService);
  private readonly errorSnackbar = inject(ErrorSnackbar);

  // Semester, fuer die gerade eine Pruefung laeuft (IDs der Plaene), leer = keine Pruefung
  private readonly checkingPlanIds = signal<number[]>([]);

  // Fuer den Ladebalken in der Semesterkachel
  isChecking(planId: number): boolean {
    return this.checkingPlanIds().includes(planId);
  }

  // Fragt nur nach, wenn durch das Verschieben eine Voraussetzung verloren geht.
  // plans: alle Semesterplaene, fuer die Semesternamen im Warnhinweis
  confirmMove(enrollment: Enrollment, sourcePlanId: number, targetPlan: SemesterPlan, plans: SemesterPlan[]): Observable<boolean> {
    if (targetPlan.id === null) return EMPTY; // Luecke, siehe createEnrollment im Modulplaner
    const change = { enrollmentId: enrollment.id, targetSemesterPlanId: targetPlan.id };

    return this.findBrokenPrerequisites([change], [sourcePlanId, targetPlan.id], plans).pipe(
      switchMap((broken) => broken.length === 0 ? of(true) : this.confirmService.confirm({
        title: 'Modul verschieben',
        message: `Möchtest du ${enrollment.moduleName} wirklich nach ${targetPlan.semesterLabel} verschieben?`,
        sections: brokenPrerequisitesSections(broken),
        confirmText: 'Trotzdem verschieben',
      })),
      filter(Boolean),
    );
  }

  // Fragt immer nach. enrollments: die Belegungen aus plan, die entfernt werden sollen
  confirmRemoval(
    plan: SemesterPlan, enrollments: Enrollment[], plans: SemesterPlan[], text: { title: string; message: string },
  ): Observable<boolean> {
    if (plan.id === null) return EMPTY; // Luecke, siehe createEnrollment im Modulplaner
    const changes = enrollments.map((enrollment) => ({ enrollmentId: enrollment.id }));

    return this.findBrokenPrerequisites(changes, [plan.id], plans).pipe(
      switchMap((broken) => this.confirmService.confirm({
        ...text,
        sections: brokenPrerequisitesSections(broken),
        confirmText: broken.length > 0 ? 'Trotzdem entfernen' : 'Entfernen',
      })),
      filter(Boolean),
    );
  }

  // Module, die durch die Aenderungen eine notwendige Voraussetzung verlieren, leer = nichts betroffen
  private findBrokenPrerequisites(changes: PlannedChange[], planIds: number[], plans: SemesterPlan[]): Observable<ConfirmDialogItem[]> {
    if (this.checkingPlanIds().length > 0) return EMPTY;
    this.checkingPlanIds.set(planIds);
    const stopChecking = () => this.checkingPlanIds.set([]);

    return this.modulePrerequisitesApi.checkPlannedChanges(changes).pipe(
      tap({ next: stopChecking, error: stopChecking }), // schon vor dem Dialog, nicht erst danach
      map((checks) => buildBrokenPrerequisites(checks, plans)),
      catchError((err: HttpErrorResponse) => {
        this.errorSnackbar.showError(err, 'Die Voraussetzungen konnten nicht geprüft werden. Bitte versuche es erneut.');
        return EMPTY;
      }),
    );
  }
}

// Warnhinweis als Abschnitt im Bestaetigungsdialog, leer ohne betroffene Module
function brokenPrerequisitesSections(broken: ConfirmDialogItem[]): ConfirmDialogSection[] {
  return broken.length > 0 ? [{ heading: 'Dadurch fehlen notwendige Voraussetzungen für:', items: broken }] : [];
}
