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
import { concatMap, filter, range } from 'rxjs';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { ModuleCatalog } from './module-catalog/module-catalog';
import { MovedEnrollment, SemesterPlanCard } from './semester-plan-card/semester-plan-card';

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
private readonly confirmService = inject(ConfirmService);
private readonly semesterPlanTypeStorage = inject(SemesterPlanTypeStorage);

modules = signal<Module[]>([]);
semesterPlans = signal<SemesterPlan[]>([]);
semesterPlansLoadStatus = signal<LoadStatus>('loading');
modulesLoadStatus = signal<LoadStatus>('loading');

// true, solange ein neues Semester angelegt wird: sperrt den Button, damit ein
// Doppelklick nicht zweimal dasselbe Semester anlegt (Backend antwortet sonst mit 409)
isCreatingSemesterPlan = signal<boolean>(false);

// Berechnet automatisch eine duplikatfreie Menge (Set) aller Modul-IDs,
// die bereits in irgendeinem Semesterplan eingeplant sind
plannedModuleIds = computed(() => new Set(this.semesterPlans().flatMap(plan => plan.modules.map(enrollment => enrollment.moduleId))));

// Ordnet jeder eingeplanten Modul-ID ihre Belegung und ihren Semesterplan zu.
// Damit kann der Modulkatalog eingeplante Module ausgrauen und zeigen, in welchem Semester sie liegen.
enrollmentByModuleId = computed(() => new Map(
  this.semesterPlans().flatMap(plan => plan.modules.map(enrollment => [enrollment.moduleId, { enrollment, plan }] as const))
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

// Prueft, ob ein bestimmtes Modul bereits eingeplant ist,
// z.B. um im Modulkatalog "Eingeplant" anzuzeigen
isPlanned(moduleId: number): boolean {
  return this.plannedModuleIds().has(moduleId);
}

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
createEnrollment(module: Module, plan: SemesterPlan): void {
  if (plan.id === null) return;
  this.semesterPlanApi.createEnrollment(plan.id, module.id).subscribe ({
    next: () => {
      this.snackBar.open(`${module.name} wurde in ${plan.semesterLabel} eingeplant.`, 'OK', {
        duration: 3000,
      });
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, 'Modul konnte nicht eingeplant werden.'),
  });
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

// Entfernen nur fuer das LETZTE Semester und nur, wenn es leer ist.
// Das Backend kann auch Semester in der Mitte entfernen; GET /semesterplans liefert dort dann eine
// Luecke (id null, mit semesterId), die per POST /semesterplans { semesterId } wieder gefuellt wird.
// Bewusst nicht genutzt: Ein leeres Semester in der Mitte bleibt stehen. Gruende wie Urlaub,
// Praxis oder Ausland sollen spaeter als Status am Semesterplan abgebildet werden, nicht als Luecke.
// TODO: Bei der Abbildung des Studienverlaufs entscheiden, ob Luecken gebraucht werden;
//  sonst die Luecken-Logik im Backend entfernen.
canDeleteSemesterPlan(plan: SemesterPlan): boolean {
  const plans = this.semesterPlans();
  const isLast = plans.length > 0 && plans[plans.length - 1].id === plan.id;
  return isLast && plan.modules.length === 0;
}

confirmDeleteSemesterPlan(plan: SemesterPlan): void {
  if (!this.canDeleteSemesterPlan(plan)) return;

  this.confirmService
    .confirm({
      title: 'Semester entfernen',
      message: `Möchtest du ${plan.semesterLabel} wirklich aus deinem Modulplan entfernen?`,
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
      this.snackBar.open(`${plan.semesterLabel} wurde entfernt.`, 'OK', {
        duration: 3000,
      });
      // Gespeicherten Semestertyp mit entfernen, damit kein verwaister Eintrag im Browser bleibt
      this.semesterPlanTypeStorage.removeSemesterPlanType(planId);
      this.loadSemesterPlans();
    },
    // z. B. 409, wenn inzwischen doch Module im Semester liegen: Anzeige bleibt unveraendert
    error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, 'Semester konnte nicht entfernt werden.'),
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