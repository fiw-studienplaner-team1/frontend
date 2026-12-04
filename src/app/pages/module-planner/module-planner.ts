import { Component, signal, OnInit, inject, computed} from '@angular/core';
import {MatCardModule} from '@angular/material/card';
import {MatButtonModule} from '@angular/material/button';
import {MatListModule} from '@angular/material/list';
import {MatInputModule} from '@angular/material/input';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatMenuModule} from '@angular/material/menu';
import {MatIconModule} from '@angular/material/icon';
import {MatTooltipModule} from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ModuleApi } from '../../services/module-api';
import { Enrollment, SEMESTER_PLAN_TYPE_LABEL, SemesterPlan, SemesterPlanType } from '../../models/semester-plan';
import { SemesterPlanTypeStorage } from '../../services/semester-plan-type-storage';
import { CYCLE_SHORT_LABEL, Module, getModuleSlug } from '../../models/module';
import { LoadStatus } from '../../models/load-status';
import {CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup} from '@angular/cdk/drag-drop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';
import { concatMap, filter, range } from 'rxjs';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';

// Hinweis: Lokales,komponenten-internes Hilfsinterface. Muss nicht nach /models,
// da es nur innerhalb dieser Komponente verwendet wird.
// Beim Ziehen eines bereits eingeplanten Moduls (nicht aus dem Katalog, sondern
// aus einem Semesterplan heraus) wird nicht nur die Belegung, sondern auch ihr
// bisheriger Plan mitgeschickt - noetig, um per PUT zu verschieben statt per POST
// neu einzuplanen.
interface MovedEnrollment {
  enrollment: Enrollment;
  sourcePlanId: number;
}

@Component({
  imports: [MatCardModule, MatButtonModule, MatListModule, MatInputModule, MatFormFieldModule, MatMenuModule, MatIconModule, MatTooltipModule, RouterLink,
    CdkDrag, CdkDropList, CdkDropListGroup],
  selector: 'app-module-planner',
  styleUrl: './module-planner.css',
  templateUrl: './module-planner.html',
})
export class ModulePlanner implements OnInit{
private api = inject(SemesterPlanApi);
private moduleApi = inject(ModuleApi);
private snackBar = inject(MatSnackBar);
private errorSnackbar = inject(ErrorSnackbar);
private readonly confirmService = inject(ConfirmService);
private semesterPlanTypeStorage = inject(SemesterPlanTypeStorage);

modules = signal<Module[]>([]);
semesterPlans = signal<SemesterPlan[]>([]);
plansStatus = signal<LoadStatus>('loading');
catalogStatus = signal<LoadStatus>('loading');

search = signal<string>('');

// true, solange ein neues Semester angelegt wird: sperrt den Button, damit ein
// Doppelklick nicht zweimal dasselbe Semester anlegt (Backend antwortet sonst mit 409)
isAddingSemesterPlan = signal<boolean>(false);

// Berechnet automatisch eine duplikatfreie Menge (Set) aller Modul-IDs,
// die bereits in irgendeinem Semesterplan eingeplant sind
plannedModuleIds = computed(() => new Set(this.semesterPlans().flatMap(plan => plan.modules.map(m => m.moduleId))));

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
// Vergleich ueber den Text: Format muss zu Semester.getSemesterLabel() im Backend passen
// (z. B. "SoSe 2027", "WiSe 2026/27"), sonst wird kein Semester hervorgehoben.
// Die Monatskonstanten muessen vor currentSemesterLabel stehen, da Felder von oben nach unten angelegt werden.
private readonly summerStartMonth = 4;  // April
private readonly winterStartMonth = 10; // Oktober

// Bezeichnung des aktuellen Semesters, z. B. "WiSe 2026/27". Wird einmal beim Oeffnen berechnet
// (Berechnung siehe getSemesterLabelByDate weiter unten).
readonly currentSemesterLabel = this.getSemesterLabelByDate(new Date());

// Semestertypen fuer das Auswahlmenue in der Semesterkachel und ihre Anzeigetexte
readonly semesterPlanTypes = Object.keys(SEMESTER_PLAN_TYPE_LABEL) as SemesterPlanType[];
readonly semesterPlanTypeLabel = SEMESTER_PLAN_TYPE_LABEL;

// Kurzform des Turnus fuer den Modulkatalog ("WiSe" / "SoSe")
readonly cycleShortLabel = CYCLE_SHORT_LABEL;

// Icons nur als Zierde neben dem Text (Material-Icons sind fuer Screenreader ausgeblendet)
readonly semesterPlanTypeIcon: Record<SemesterPlanType, string> = {
  REGULAER: '',
  URLAUB: 'beach_access',
  AUSLAND: 'flight',
};

// Modulnummer zu einer Belegung; leer, solange der Modulkatalog noch nicht geladen ist
getModuleNumber(enrollment: Enrollment): string {
  return this.moduleById().get(enrollment.moduleId)?.moduleNumber ?? '';
}

// Link zur Moduldetailseite mit lesbarem URL-Teil (Slug), z. B. /module/1/b11-programmierung-1.
// Mit Slug muss die Detailseite die URL nicht per zweiter Navigation korrigieren,
// dadurch fuehrt "Zurueck" (BackButton) wieder zum Modulplaner.
// Solange der Modulkatalog noch nicht geladen ist, fehlt der Slug; dann ergaenzt ihn die Detailseite.
getModuleLink(moduleId: number): (string | number)[] {
  const module = this.moduleById().get(moduleId);
  return module ? ['/module', moduleId, getModuleSlug(module)] : ['/module', moduleId];
}

// Modulkatalog nach Kuerzel oder Name gefiltert
filteredModules = computed(() => {
const query = this.search().toLowerCase().trim();
return this.modules().filter(m =>
m.moduleNumber.toLowerCase().includes(query) || m.name.toLowerCase().includes(query));
});

getTotalEcts(plan:SemesterPlan): number {
  return plan.modules.reduce((sum, module) => sum + module.ects, 0);
}

onSearch(event: Event): void {
  this.search.set((event.target as HTMLInputElement).value)
}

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
    this.addEnrollment(data, plan);
  }
}

// Luecken (id null) haben keinen echten Plan: Hier und in den Methoden darunter gibt es dann nichts zu tun.
// Normalerweise kommt es gar nicht dazu, weil das Template Luecken als Ziel ausblendet (assignableSemesterPlans).
addEnrollment(module: Module, plan: SemesterPlan): void {
  if (plan.id === null) return;
  this.api.createEnrollment(plan.id, module.id).subscribe ({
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
  if (sourcePlanId === null || targetPlan.id === null) return; // Luecke, siehe addEnrollment
  if (sourcePlanId === targetPlan.id) return; // Quelle = Ziel, nichts zu tun
 
  this.api.moveEnrollment(sourcePlanId, enrollment.id, targetPlan.id).subscribe({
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
  if (plan.id === null) return; // Luecke, siehe addEnrollment
  this.api.deleteEnrollmentById(plan.id, enrollment.id).subscribe({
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
addSemesterPlan(): void {
  this.isAddingSemesterPlan.set(true);
  this.api.createSemesterPlan().subscribe({
    next: (newPlan) => {
      this.snackBar.open(`${newPlan.semesterLabel} wurde hinzugefügt.`, 'OK', {
        duration: 3000,
      });
      this.isAddingSemesterPlan.set(false);
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => {
      this.isAddingSemesterPlan.set(false);
      this.errorSnackbar.showError(err, 'Semester konnte nicht hinzugefügt werden.');
    },
  });
}

// TODO: Entfernen, sobald das Backend mehrere Semester auf einmal anlegen kann (dann ein Aufruf statt 6).
// TODO: Anzahl spaeter aus der Regelstudienzeit ableiten statt fest 6.
private readonly semesterPlanCount = 6;

// Legt im leeren Modulplan mehrere Semester ab dem aktuellen Semester an.
// Nacheinander statt parallel, sonst(409).
addSemesterPlans(): void {
  this.isAddingSemesterPlan.set(true);
  range(0, this.semesterPlanCount)
    .pipe(concatMap(() => this.api.createSemesterPlan()))
    .subscribe({
      complete: () => {
        this.snackBar.open(`${this.semesterPlanCount} Semester wurden hinzugefügt.`, 'OK', {
          duration: 3000,
        });
        this.isAddingSemesterPlan.set(false);
        this.loadSemesterPlans();
      },
      error: (err: HttpErrorResponse) => {
        this.isAddingSemesterPlan.set(false);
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
  if (planId === null) return; // Luecke, siehe addEnrollment
  this.api.deleteSemesterPlanById(planId).subscribe({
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
      this.catalogStatus.set('ok');
    },
    error: ()=> this.catalogStatus.set('error')
  });
}

loadSemesterPlans(): void {
  this.api.getAllSemesterPlans().subscribe ({
      next: (data) => {
        this.semesterPlans.set(data);
        this.plansStatus.set('ok');
      },
      error: ()=> this.plansStatus.set('error')
    });
}

// Semesterbezeichnung zu einem Datum, gleiche Regel wie SemesterService.getOrCreateSemesterByDate im Backend.
getSemesterLabelByDate(date: Date): string {
  const month = date.getMonth() + 1; // getMonth zaehlt ab 0 (Januar = 0)
  const year = date.getFullYear();
  const isSummer = month >= this.summerStartMonth && month < this.winterStartMonth;
  if (isSummer) {
    return `SoSe ${year}`;
  }
  const winterStartYear = month >= this.winterStartMonth ? year : year - 1;
  const nextYearTwoDigits = String((winterStartYear + 1) % 100).padStart(2, '0');
  return `WiSe ${winterStartYear}/${nextYearTwoDigits}`;
}

isCurrentSemester(plan: SemesterPlan): boolean {
  return plan.semesterLabel === this.currentSemesterLabel;
}

// Typ eines Semesterplans (regulaer, Urlaub, Ausland); gespeichert vorerst nur im Browser (siehe SemesterPlanTypeStorage)
getSemesterPlanType(plan: SemesterPlan): SemesterPlanType {
  if (plan.id === null) return 'REGULAER'; // Luecken haben keinen gespeicherten Typ
  return this.semesterPlanTypeStorage.getSemesterPlanType(plan.id);
}

setSemesterPlanType(plan: SemesterPlan, type: SemesterPlanType): void {
  if (plan.id === null) return; // Luecken haben keinen echten Plan, nichts zu speichern
  this.semesterPlanTypeStorage.setSemesterPlanType(plan.id, type);
}

  ngOnInit(): void {
    this.loadModules();
    this.loadSemesterPlans();
  }
}