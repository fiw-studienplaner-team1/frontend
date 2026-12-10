import { Component, signal, OnInit, inject, computed} from '@angular/core';
import {MatCardModule} from '@angular/material/card';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatTooltipModule} from '@angular/material/tooltip';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ModuleApi } from '../../services/module-api';
import { Enrollment, SemesterPlan, getSemesterLabelByDate } from '../../models/semester-plan';
import { SemesterPlanTypeStorage } from '../../services/semester-plan-type-storage';
import { Module } from '../../models/module';
import { LoadStatus } from '../../models/load-status';
import {CdkDragDrop, CdkDropListGroup} from '@angular/cdk/drag-drop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { concatMap, filter, range, from, map, Observable, of } from 'rxjs';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { ModuleEnrollment } from '../../shared/module-enrollment/module-enrollment';
import { ModuleCatalog } from './module-catalog/module-catalog';
import { DeleteSemesterPlanAction, MovedEnrollment, SemesterPlanCard } from './semester-plan-card/semester-plan-card';
import { ClearSemesterPlanDialogService } from '../../shared/clear-semester-plan-dialog/clear-semester-plan-dialog';

// Seite Modulplaner: Semesterkacheln (SemesterPlanCard) links, Modulkatalog (ModuleCatalog) rechts.
// Die Seite haelt alle Daten und ruft das Backend auf; die beiden Komponenten zeigen nur an und melden
// Aktionen per Output. So laedt nach jeder Aenderung eine Stelle neu, und alle Teile zeigen denselben Stand.
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule,
    CdkDropListGroup, ModuleCatalog, SemesterPlanCard],
  selector: 'app-module-planner',
  styleUrl: './module-planner.css',
  templateUrl: './module-planner.html',
})
export class ModulePlanner implements OnInit{
private readonly semesterPlanApi = inject(SemesterPlanApi);
private readonly moduleApi = inject(ModuleApi);
private readonly snackBar = inject(MatSnackBar);
private readonly errorSnackbar = inject(ErrorSnackbar);
private readonly moduleEnrollment = inject(ModuleEnrollment);
private readonly confirmService = inject(ConfirmService);
private readonly semesterPlanTypeStorage = inject(SemesterPlanTypeStorage);
private readonly clearSemesterPlanDialog = inject(ClearSemesterPlanDialogService);

modules = signal<Module[]>([]);
semesterPlans = signal<SemesterPlan[]>([]);
semesterPlansLoadStatus = signal<LoadStatus>('loading');
modulesLoadStatus = signal<LoadStatus>('loading');

// true, solange ein neues Semester angelegt wird: sperrt den Button, damit ein
// Doppelklick nicht zweimal dasselbe Semester anlegt (Backend antwortet sonst mit 409)
isCreatingSemesterPlan = signal<boolean>(false);

// IDs aller eingeplanten Module (ueber alle Semesterplaene).
// Damit blendet der Modulkatalog bereits eingeplante Module aus.
plannedModuleIds = computed(() => new Set(
  this.semesterPlans().flatMap(plan => plan.modules.map(enrollment => enrollment.moduleId))
));

// Ordnet jeder Modul-ID ihr Modul aus dem Modulkatalog zu.
// Noetig, weil die Belegungen im Semesterplan nur die interne moduleId mitliefern, keine Modulnummer
// (gebraucht fuer die Anzeige und fuer den Slug im Link zur Detailseite).
// TODO: Fuer die Modulnummer entfernen, sobald das Backend sie in der Belegung mitliefert.
moduleById = computed(() => new Map(this.modules().map(m => [m.id, m])));

// Nur echte Semesterplaene, ohne Luecken (id null): Ziele fuer "Einplanen" und "Verschieben".
// Luecken entstehen nur, wenn im Backend ein Semester in der Mitte geloescht wird (siehe canDeleteSemesterPlan).
assignableSemesterPlans = computed(() => this.semesterPlans().filter(plan => plan.id !== null));

// Aktuelles Semester bewusst im Frontend berechnet: wird nur fuer die Anzeige gebraucht.
// Vergleich ueber den Text (z. B. "WiSe 2026/27"), Regel siehe getSemesterLabelByDate in models/semester-plan.ts.
// Wird einmal beim Oeffnen berechnet.
readonly currentSemesterLabel = getSemesterLabelByDate(new Date());

// Unterscheidet, ob beim ziehen ein Modul aus dem Katalog gezogen und neu 
// eingeplant werden muss oder ob es sich um eine bereits bestehende Belegung handelt, 
// die nur in einen anderen Plan verschoben werden muss.
private isMovedEnrollment(data: Module | MovedEnrollment): data is MovedEnrollment {
  return !!data && 'enrollment' in data;
}
 
// ANGEPASST: gab es vorher schon nur fuer Module aus dem Katalog - ist jetzt um die
// Verschieben-Logik fuer bereits eingeplante Module erweitert (siehe isMovedEnrollment).
drop(event: CdkDragDrop<SemesterPlan, unknown, Module | MovedEnrollment>, plan: SemesterPlan): void {
  if (event.previousContainer === event.container) return;
 
  const data = event.item.data;
  if (!data) return;
 
  if (this.isMovedEnrollment(data)) {
    this.moveEnrollment(data.enrollment, data.sourcePlanId, plan);
  } 
  else {
    this.createEnrollment(data, plan);
  }
}

// Luecken (id null) haben keinen echten Plan: Hier und in den Methoden darunter gibt es dann nichts zu tun.
// Normalerweise kommt es gar nicht dazu, weil das Template Luecken als Ziel ausblendet (assignableSemesterPlans).
// Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim "Einplanen" im EnrollButton),
// danach laedt der Planer die Semesterplaene neu.
createEnrollment(module: Module, plan: SemesterPlan): void {
  this.moduleEnrollment.createEnrollment(module, plan).subscribe(() => this.loadSemesterPlans());
}

// Verschiebt eine bestehende Belegung in einen anderen SemesterPlan,
// sowohl per Drag-and-Drop (drop()) als auch ueber den "Verschieben"-Button im Template.
moveEnrollment(enrollment: Enrollment, sourcePlanId: number | null, targetPlan: SemesterPlan): void {
  if (sourcePlanId === null || targetPlan.id === null) return; // Luecke, siehe createEnrollment
  if (sourcePlanId === targetPlan.id) return; // Quelle = Ziel, nichts zu tun
 
  this.semesterPlanApi.moveEnrollment(sourcePlanId, enrollment.id, targetPlan.id).subscribe({
    next: () => {
      this.snackBar.open(`${enrollment.moduleName} wurde nach ${targetPlan.semesterLabel} verschoben.`, 'OK', {
        duration: 3000,
      });
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, 'Modul konnte nicht verschoben werden.'),
  });
}
 
confirmDeleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  this.confirmService
    .confirm({
      title: 'Modul entfernen',
      message: `Möchtest du ${enrollment.moduleName} wirklich aus ${plan.semesterLabel} entfernen?`,
      confirmText: 'Entfernen',
    })
    .pipe(filter(Boolean))
    .subscribe(() => this.deleteEnrollment(enrollment, plan));
}
 
private deleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  this.semesterPlanApi.deleteEnrollmentById(plan.id, enrollment.id).subscribe({
    next: () => {
      this.snackBar.open(`${enrollment.moduleName} wurde entfernt.`, 'OK', {
        duration: 3000,
      });
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, 'Modul konnte nicht entfernt werden.'),
  });
}

// Haengt ein leeres Semester am Ende an. Welches Semester das ist, entscheidet das Backend:
// ohne Plan das aktuelle Semester, sonst das Semester nach dem letzten Plan.
createSemesterPlan(): void {
  this.isCreatingSemesterPlan.set(true);
  this.semesterPlanApi.createSemesterPlan().subscribe({
    next: (newPlan) => {
      this.snackBar.open(`${newPlan.semesterLabel} wurde hinzugefügt.`, 'OK', {
        duration: 3000,
      });
      this.isCreatingSemesterPlan.set(false);
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => {
      this.isCreatingSemesterPlan.set(false);
      this.errorSnackbar.showError(err, 'Semester konnte nicht hinzugefügt werden.');
    },
  });
}

// TODO: Entfernen, sobald das Backend mehrere Semester auf einmal anlegen kann (dann ein Aufruf statt 6).
// TODO: Anzahl spaeter aus der Regelstudienzeit ableiten statt fest 6.
private readonly semesterPlanCount = 6;

// Legt im leeren Modulplan mehrere Semester ab dem aktuellen Semester an.
// Nacheinander statt parallel, sonst(409).
createSemesterPlans(): void {
  this.isCreatingSemesterPlan.set(true);
  range(0, this.semesterPlanCount)
    .pipe(concatMap(() => this.semesterPlanApi.createSemesterPlan()))
    .subscribe({
      complete: () => {
        this.snackBar.open(`${this.semesterPlanCount} Semester wurden hinzugefügt.`, 'OK', {
          duration: 3000,
        });
        this.isCreatingSemesterPlan.set(false);
        this.loadSemesterPlans();
      },
      error: (err: HttpErrorResponse) => {
        this.isCreatingSemesterPlan.set(false);
        this.errorSnackbar.showError(err, 'Nicht alle Semester konnten hinzugefügt werden.');
        // Bereits angelegte Semester trotzdem anzeigen
        this.loadSemesterPlans();
      },
    });
}

<<<<<<< HEAD
<<<<<<< HEAD
// Muelleimer-Symbol pro Semesterkachel entfernt entweder alle Module eines Semesters,
// das ganze (leere) Semester, oder beides - je nachdem, in welchem Zustand sich
// der Semesterplan gerade befindet. getTrashAction() trifft diese Entscheidung zentral an einer
// Stelle (siehe TrashAction in semester-plan-card.ts fuer die vier moeglichen Zustaende).
getTrashAction(plan: SemesterPlan): DeleteSemesterPlanAction {
  if (plan.id === null) return 'disabled'; // Luecke, kein echter Plan, nichts zu entfernen siehe createEnrollment

=======
// Muelleimer-Symbol pro Semesterkachel entfernt entweder alle Module eines
// Semesters, das ganze (leere) Semester, oder beides - je nachdem, in welchem Zustand sich
// der Semesterplan gerade befindet. getTrashAction() trifft diese Entscheidung zentral an einer
// Stelle (siehe TrashAction in semester-plan-card.ts fuer die vier moeglichen Zustaende).
getTrashAction(plan: SemesterPlan): DeleteSemesterPlanAction {
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
// Muelleimer-Symbol pro Semesterkachel entfernt entweder alle Module eines Semesters,
// das ganze (leere) Semester, oder beides - je nachdem, in welchem Zustand sich
// der Semesterplan gerade befindet. getTrashAction() trifft diese Entscheidung zentral an einer
// Stelle (siehe TrashAction in semester-plan-card.ts fuer die vier moeglichen Zustaende).
getTrashAction(plan: SemesterPlan): DeleteSemesterPlanAction {
  if (plan.id === null) return 'disabled'; // Luecke, kein echter Plan, nichts zu entfernen siehe createEnrollment

>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
  const plans = this.semesterPlans();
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
<<<<<<< HEAD
<<<<<<< HEAD
=======
  const count = plan.modules.length;
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
 
  this.confirmService
    .confirm({
      title: 'Module entfernen',
<<<<<<< HEAD
<<<<<<< HEAD
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen?`,
=======
      message: `Möchtest du ${count} ${count === 1 ? 'Modul' : 'Module'} aus ${plan.semesterLabel} entfernen? Das Semester bleibt bestehen.`,
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
      message: `Möchtest du alle Module aus dem Semesterplan entfernen?`,
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
      confirmText: 'Entfernen',
    })
    .pipe(filter(Boolean))
    .subscribe(() => this.runClearEnrollments(plan));
}
 
// Fall "letztes Semester, hat noch Module": dreistufiger Dialog statt Ja/Nein - die Userin kann
// zusaetzlich entscheiden, ob das (dann leere) Semester gleich mit entfernt werden soll.
confirmClearAndOrDeleteSemesterPlan(plan: SemesterPlan): void {
  if (this.getTrashAction(plan) !== 'clearAndOrDeleteSemesterPlan') return;
<<<<<<< HEAD
<<<<<<< HEAD
=======
  const count = plan.modules.length;
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
 
  this.clearSemesterPlanDialog
    .confirm({
      title: 'Semester leeren oder ganz entfernen',
<<<<<<< HEAD
<<<<<<< HEAD
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen oder auch den Semesterplan mit entfernen?`,
=======
      message: `${count} ${count === 1 ? 'Modul' : 'Module'} aus ${plan.semesterLabel} entfernen oder auch ${plan.semesterLabel} mit entfernen?`,
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
      message: `Möchtest du alle Module aus dem Semesterplan entfernen oder auch den Semesterplan mit entfernen?`,
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
    })
    .subscribe((result) => {
      if (result === 'cancel') return;
 
      if (result === 'enrollmentsOnly') {
        this.runClearEnrollments(plan);
        return;
      }
 
      // result === 'enrollmentsAndSemesterPlan': Semester wird nur geloescht, wenn das Leeren
      // vollstaendig geklappt hat - deleteSemesterPlan() zeigt bei Erfolg bereits seine eigene
      // Snackbar ("{semesterLabel} wurde entfernt.") und laedt neu.
      this.clearEnrollments(plan).subscribe({
        complete: () => this.deleteSemesterPlan(plan),
        error: (err: HttpErrorResponse) => {
          // Teilweise geleert: Ansicht zeigt den echten Stand, Plan wird NICHT geloescht.
          this.loadSemesterPlans();
          this.errorSnackbar.showError(err, 'Nicht alle Module konnten entfernt werden.');
        },
      });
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
  if (plan.id === null) return of(undefined); // Luecke, siehe createEnrollment
  const planId = plan.id;
 
  return from(plan.modules).pipe(
    concatMap((enrollment) => this.semesterPlanApi.deleteEnrollmentById(planId, enrollment.id)),
    map(() => undefined),
  );
}
 
// Ohne anschliessendes Loeschen des Semesterplans) zeigt die Snackbar, wie viele Module entfernt wurden, und laedt die Semesterplaene neu. 
private runClearEnrollments(plan: SemesterPlan): void {
  const count = plan.modules.length;
 
  this.clearEnrollments(plan).subscribe({
    complete: () => {
<<<<<<< HEAD
<<<<<<< HEAD
      this.snackBar.open(`${count} ${count === 1 ? 'Modul' : 'Module'} aus dem Semesterplan für das ${plan.semesterLabel} entfernt.`, 'OK', {
=======
      this.snackBar.open(`${count} ${count === 1 ? 'Modul' : 'Module'} aus ${plan.semesterLabel} entfernt.`, 'OK', {
>>>>>>> e52846f (refactor: Muelleimer-Funktion erweitern)
=======
      this.snackBar.open(`${count} ${count === 1 ? 'Modul' : 'Module'} aus dem Semesterplan für das ${plan.semesterLabel} entfernt.`, 'OK', {
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
        duration: 3000,
      });
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => {
      this.loadSemesterPlans();
      this.errorSnackbar.showError(err, 'Nicht alle Module konnten entfernt werden.');
    },
  });
}

confirmDeleteSemesterPlan(plan: SemesterPlan): void {
  if (!this.canDeleteSemesterPlan(plan)) return;

  this.confirmService
    .confirm({
      title: 'Semester entfernen',
<<<<<<< HEAD
      message: `Möchtest du den Semesterplan für das ${plan.semesterLabel} wirklich entfernen?`,
=======
      message: `Möchtest du den Semesterplan wirklich entfernen?`,
>>>>>>> 1223140 (refactor: Snackbar und Messages ueberarbeiten)
      confirmText: 'Entfernen',
    })
    .pipe(filter(Boolean))
    .subscribe(() => this.deleteSemesterPlan(plan));
}

private deleteSemesterPlan(plan: SemesterPlan): void {
  const planId = plan.id;
  if (planId === null) return; // Luecke, siehe createEnrollment
  this.semesterPlanApi.deleteSemesterPlanById(planId).subscribe({
    next: () => {
      this.snackBar.open(`Der Semesterplan für das ${plan.semesterLabel} wurde entfernt.`, 'OK', {
        duration: 3000,
      });
      // Gespeicherten Semestertyp mit entfernen, damit kein verwaister Eintrag im Browser bleibt
      this.semesterPlanTypeStorage.removeSemesterPlanType(planId);
      this.loadSemesterPlans();
    },
    // z. B. 409, wenn inzwischen doch Module im Semester liegen: Anzeige bleibt unveraendert
    error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, 'Semesterplan konnte nicht entfernt werden.'),
  });
}

loadModules(): void {
  this.moduleApi.getAllModules().subscribe ({
    next: (data) => {
      this.modules.set(data);
      this.modulesLoadStatus.set('ok');
    },
    error: ()=> this.modulesLoadStatus.set('error')
  });
}

loadSemesterPlans(): void {
  this.semesterPlanApi.getAllSemesterPlans().subscribe ({
      next: (data) => {
        this.semesterPlans.set(data);
        this.semesterPlansLoadStatus.set('ok');
      },
      error: ()=> this.semesterPlansLoadStatus.set('error')
    });
}

isCurrentSemester(plan: SemesterPlan): boolean {
  return plan.semesterLabel === this.currentSemesterLabel;
}

  ngOnInit(): void {
    this.loadModules();
    this.loadSemesterPlans();
  }
}