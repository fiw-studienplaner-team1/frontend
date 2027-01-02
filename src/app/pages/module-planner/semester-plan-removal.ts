import { HttpErrorResponse } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, concatMap, filter, from, map, of } from 'rxjs';
import { SemesterPlan } from '../../models/semester-plan';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ClearSemesterPlanDialogService } from '../../shared/clear-semester-plan-dialog/clear-semester-plan-dialog';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import { ChangeConfirmation } from './change-confirmation';
import { DeleteSemesterPlanAction } from './semester-plan-card/semester-plan-card';
import { SemesterPlanStore } from './semester-plan-store';

// Leert und loescht Semester im Modulplaner, jeweils mit Dialog davor:
// ein Semester ueber den Muelleimer in der Kachel, alle auf einmal ueber den Button im Banner.
// Wie SemesterPlanStore nur in ModulePlanner (providers) angelegt.
@Service({ autoProvided: false })
export class SemesterPlanRemoval {
  private readonly store = inject(SemesterPlanStore);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly confirmService = inject(ConfirmService);
  private readonly changeConfirmation = inject(ChangeConfirmation);
  private readonly clearSemesterPlanDialog = inject(ClearSemesterPlanDialogService);

  // ---------- Ein Semester leeren oder loeschen (Muelleimer) ----------

  // Muelleimer-Symbol pro Semesterkachel entfernt entweder alle Module eines Semesters,
  // das ganze (leere) Semester, oder beides - je nachdem, in welchem Zustand sich
  // der Semesterplan gerade befindet. getTrashAction() trifft diese Entscheidung zentral an einer
  // Stelle (siehe TrashAction in semester-plan-card.ts fuer die vier moeglichen Zustaende).
  getTrashAction(plan: SemesterPlan): DeleteSemesterPlanAction {
    if (plan.id === null) return 'disabled'; // Luecke, kein echter Plan, nichts zu entfernen siehe createEnrollment im Modulplaner
    if (plan.locked) return 'disabled'; // Gesperrte Semesterplaene lassen sich nicht leeren oder entfernen.

    const plans = this.store.semesterPlans();
    const isLast = plans.length > 0 && plans[plans.length - 1].id === plan.id;
    const isEmpty = plan.modules.length === 0;

    if (isEmpty) {
      return isLast ? 'deleteSemesterPlan' : 'disabled';
    }
    return isLast ? 'clearAndOrDeleteSemesterPlan' : 'clearSemesterPlan';
  }

  canDeleteSemesterPlan(plan: SemesterPlan): boolean {
    return this.getTrashAction(plan) === 'deleteSemesterPlan';
  }

  onTrashClick(plan: SemesterPlan): void {
    switch (this.getTrashAction(plan)) {
      case 'clearSemesterPlan':
        this.confirmClearSemesterPlan(plan);
        break;
      case 'deleteSemesterPlan':
        this.confirmDeleteSemesterPlan(plan);
        break;
      case 'clearAndOrDeleteSemesterPlan':
        this.confirmClearAndOrDeleteSemesterPlan(plan);
        break;
    }
  }

  confirmClearSemesterPlan(plan: SemesterPlan): void {
    if (this.getTrashAction(plan) !== 'clearSemesterPlan') return;

    this.changeConfirmation.confirmRemoval(plan, plan.modules, this.store.semesterPlans(), {
      title: 'Module entfernen',
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen?`,
    }).subscribe(() => this.runClearEnrollments(plan));
  }

  // Fall "letztes Semester, hat noch Module": dreistufiger Dialog statt Ja/Nein - die Userin kann
  // zusaetzlich entscheiden, ob das (dann leere) Semester gleich mit entfernt werden soll.
  confirmClearAndOrDeleteSemesterPlan(plan: SemesterPlan): void {
    if (this.getTrashAction(plan) !== 'clearAndOrDeleteSemesterPlan') return;

    // Ohne Pruefung der Voraussetzungen: Nach dem letzten Semester kommt kein Modul mehr, das etwas verlieren koennte
    this.clearSemesterPlanDialog.confirm({
      title: 'Semesterplan leeren oder ganz entfernen',
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen oder auch den Semesterplan mit entfernen?`,
    }).subscribe((result) => {
      if (result === 'cancel') return;

      if (result === 'enrollmentsOnly') {
        this.runClearEnrollments(plan);
        return;
      }

      // result === 'enrollmentsAndSemesterPlan': Semester wird nur geloescht, wenn das Leeren
      // vollstaendig geklappt hat - deleteSemesterPlan() zeigt bei Erfolg bereits seine eigene
      // Snackbar ("{semesterLabel} wurde entfernt.") und laedt neu.
      const stopSaving = this.store.startSaving(plan.id!); // id ist hier nie null (getTrashAction oben)
      this.clearEnrollments(plan).subscribe({
        // deleteSemesterPlan schaltet den Ladebalken selbst wieder ein, bis das Semester weg ist
        complete: () => {
          stopSaving();
          this.deleteSemesterPlan(plan);
        },
        error: (err: HttpErrorResponse) => {
          // Teilweise geleert: Ansicht zeigt den echten Stand, Plan wird NICHT geloescht.
          this.store.loadSemesterPlans(stopSaving);
          this.errorSnackbar.showError(err, 'Nicht alle Module konnten entfernt werden.');
        },
      });
    });
  }

  // Ohne anschliessendes Loeschen des Semesterplans) zeigt die Snackbar, wie viele Module entfernt wurden, und laedt die Semesterplaene neu.
  private runClearEnrollments(plan: SemesterPlan): void {
    if (plan.id === null) return; // Luecke, siehe createEnrollment im Modulplaner
    const count = plan.modules.length;
    const stopSaving = this.store.startSaving(plan.id);

    this.clearEnrollments(plan).subscribe({
      complete: () => {
        this.snackBar.open(`${count} ${count === 1 ? 'Modul' : 'Module'} aus dem Semesterplan für das ${plan.semesterLabel} entfernt.`, 'OK', SNACK_BAR_CONFIG);
        this.store.loadSemesterPlans(stopSaving);
      },
      error: (err: HttpErrorResponse) => {
        this.store.loadSemesterPlans(stopSaving);
        this.errorSnackbar.showError(err, 'Nicht alle Module konnten entfernt werden.');
      },
    });
  }

  // Entfernt nacheinander (nicht parallel) alle Belegungen eines Semesters: Es gibt keinen
  // Bulk-Endpunkt im Backend, nur DELETE pro Belegung (siehe semesterPlanApi.deleteEnrollmentById).
  // TODO: Falls Einzel-Loeschungen nicht mehr reichen (z. B. sehr viele Module pro Semester oder
  //  haeufige Teilfehler), im Backend einen Endpunkt zum Loeschen aller Belegungen eines
  //  Semesterplans in einem Schritt ergaenzen und hier darauf umstellen.
  // Schlaegt eine Loeschung mittendrin fehl, bleiben die bis dahin entfernten Module entfernt -
  // bewusst in Kauf genommen (selten, harmlos, per erneutem Klick wiederholbar).
  private clearEnrollments(plan: SemesterPlan): Observable<void> {
    if (plan.id === null) return of(undefined); // Luecke, siehe createEnrollment im Modulplaner
    const planId = plan.id;

    return from(plan.modules).pipe(
      concatMap((enrollment) => this.semesterPlanApi.deleteEnrollmentById(planId, enrollment.id)),
      map(() => undefined),
    );
  }

  confirmDeleteSemesterPlan(plan: SemesterPlan): void {
    if (!this.canDeleteSemesterPlan(plan)) return;

    this.confirmService
      .confirm({
        title: 'Semester entfernen',
        message: `Möchtest du den Semesterplan für das ${plan.semesterLabel} wirklich entfernen?`,
        confirmText: 'Entfernen',
      })
      .pipe(filter(Boolean))
      .subscribe(() => this.deleteSemesterPlan(plan));
  }

  // Fehler z. B. 409, wenn inzwischen doch Module im Semester liegen: Die Anzeige bleibt dann unveraendert
  private deleteSemesterPlan(plan: SemesterPlan): void {
    if (plan.id === null) return; // Luecke, siehe createEnrollment im Modulplaner
    this.store.saveChange(
      [plan.id],
      this.semesterPlanApi.deleteSemesterPlanById(plan.id),
      `Der Semesterplan für das ${plan.semesterLabel} wurde entfernt.`,
      'Semesterplan konnte nicht entfernt werden.',
    );
  }

  // ---------- Alle Semester leeren (Button im Banner) ----------

  // "Plaene leeren" (globaler Button im Header) ist nur aktiv, wenn es ueberhaupt etwas zu leeren gibt -
  // mindestens ein ungesperrter Plan mit mindestens einer Belegung ohne Pruefungsversuch (siehe
  // clearEnrollments in SemesterPlanService im Backend, das genau diese Belegungen entfernt).
  canClearEnrollments = computed(() =>
    this.store.semesterPlans().some(plan =>
      !plan.locked && plan.modules.some(enrollment => !enrollment.hasExamAttempt)
    )
  );

  // true, solange "Alle Semesterplaene leeren" laeuft: Der Banner-Button ist gesperrt und zeigt "Wird geleert …"
  isClearingAll = signal(false);

  // Bestaetigungsdialog fuer den globalen "Semesterplaene leeren"-Button im Header.
  // Anders als confirmClearSemesterPlan (ein Semester) betrifft dies alle ungesperrten Semester auf einmal.
  confirmClearEnrollments(): void {
    if (!this.canClearEnrollments() || this.isClearingAll()) return;

    this.confirmService
      .confirm({
        title: 'Alle Semesterpläne leeren',
        message: 'Möchtest du alle ungesperrten Semesterpläne leeren? ' +
          'Gesperrte Semesterpläne und Module mit Prüfungsversuchen werden nicht gelöscht.',
        confirmText: 'Leeren',
      })
      .pipe(filter(Boolean))
      .subscribe(() => this.runClearAllEnrollments());
  }

  // Ruft den Bulk-Endpunkt im Backend auf (ein Request statt pro Plan/Belegung einzeln,
  // anders als runClearEnrollments oben - das Backend entscheidet selbst, was gesperrt/geschuetzt ist).
  // Ladebalken an allen ungesperrten Semestern (nur die werden geleert) und Banner-Button gesperrt,
  // beides bis nach dem Neuladen, wie bei den anderen Aktionen
  private runClearAllEnrollments(): void {
    const planIds = this.store.semesterPlans()
      .filter((plan) => plan.id !== null && !plan.locked)
      .map((plan) => plan.id as number);
    const stopSaving = this.store.startSaving(...planIds);
    this.isClearingAll.set(true);
    const done = () => {
      stopSaving();
      this.isClearingAll.set(false);
    };

    this.semesterPlanApi.clearEnrollments().subscribe({
      next: () => {
        this.snackBar.open('Deine Semesterpläne wurden geleert.', 'OK', SNACK_BAR_CONFIG);
        this.store.loadSemesterPlans(done);
      },
      error: (err: HttpErrorResponse) => {
        this.store.loadSemesterPlans(done);
        this.errorSnackbar.showError(err, 'Semesterpläne konnten nicht geleert werden.');
      },
    });
  }
}
