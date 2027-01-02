import { Component, signal, OnInit, inject, computed} from '@angular/core';
import {MatCardModule} from '@angular/material/card';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatTooltipModule} from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { rxResource } from '@angular/core/rxjs-interop';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ModuleApi } from '../../services/module-api';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleExamOverview, canAddAttempt } from '../../models/exam-attempt';
import { ModulePrerequisitesApi } from '../../services/module-prerequisites-api';
import {
  Enrollment, SEMESTER_PLAN_TYPE_LABEL, SemesterPlan, SemesterPlanType, SemesterStatus,
  getNextSemesterLabel, getSemesterLabelByDate, getSemesterStatus,
} from '../../models/semester-plan';
import { Module } from '../../models/module';
import { LoadStatus } from '../../models/load-status';
import {CdkDragDrop, CdkDropListGroup} from '@angular/cdk/drag-drop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import { HttpErrorResponse } from '@angular/common/http';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { ModuleEnrollment } from '../../shared/module-enrollment/module-enrollment';
import { PlanPrerequisiteStatus, buildPlanPrerequisiteStatus } from '../../shared/module-enrollment/prerequisite-warning';
import { ChangeConfirmation } from './change-confirmation';
import { ModuleCatalog } from './module-catalog/module-catalog';
import { MovedEnrollment, SemesterPlanCard } from './semester-plan-card/semester-plan-card';
import { SemesterPlanRemoval } from './semester-plan-removal';
import { SemesterPlanStore } from './semester-plan-store';
import { PageBanner } from '../../shared/page-banner/page-banner';

// Seite Modulplaner: Semesterkacheln (SemesterPlanCard) links, Modulkatalog (ModuleCatalog) rechts.
// Die beiden Komponenten zeigen nur an und melden Aktionen per Output. Die Arbeit verteilt sich auf:
// - SemesterPlanStore: Semesterplaene laden, speichern und neu laden. So zeigen alle Teile denselben Stand.
// - SemesterPlanRemoval: Semester leeren und loeschen
// - ChangeConfirmation: Nachfrage, wenn durch eine Aenderung Voraussetzungen fehlen
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule, MatProgressSpinnerModule,
    CdkDropListGroup, ModuleCatalog, SemesterPlanCard, PageBanner],
  selector: 'app-module-planner',
  styleUrl: './module-planner.css',
  templateUrl: './module-planner.html',
  providers: [SemesterPlanStore, SemesterPlanRemoval],
})
export class ModulePlanner implements OnInit{
private readonly semesterPlanApi = inject(SemesterPlanApi);
private readonly moduleApi = inject(ModuleApi);
private readonly examAttemptApi = inject(ExamAttemptApi);
private readonly modulePrerequisitesApi = inject(ModulePrerequisitesApi);
private readonly snackBar = inject(MatSnackBar);
private readonly errorSnackbar = inject(ErrorSnackbar);
private readonly moduleEnrollment = inject(ModuleEnrollment);
private readonly changeConfirmation = inject(ChangeConfirmation);
private readonly store = inject(SemesterPlanStore);
readonly removal = inject(SemesterPlanRemoval); // Leeren und Loeschen, direkt im Template genutzt

// ---------- Daten laden ----------

modules = signal<Module[]>([]);
modulesLoadStatus = signal<LoadStatus>('loading');

// Semesterplaene aus dem Store, damit das Template sie direkt nutzen kann
readonly semesterPlans = this.store.semesterPlans;
readonly semesterPlansLoadStatus = this.store.semesterPlansLoadStatus;
readonly isCreatingStartPlans = this.store.isCreatingStartPlans;

// Stand der Module mit Pruefungsversuchen, fuer Wiederholungen im Modulkatalog
examOverviews = signal<ModuleExamOverview[]>([]);

  ngOnInit(): void {
    this.loadModules();
    this.store.loadSemesterPlans();
    this.loadExamOverviews();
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

// Versuche aendern sich im Planer nicht, deshalb nur einmal laden.
// Bei einem Fehler bleibt die Liste leer: Dann blendet der Katalog wie bisher alle eingeplanten Module aus.
loadExamOverviews(): void {
  this.examAttemptApi.getAllExamAttemptsByModule().subscribe({
    next: (data) => this.examOverviews.set(data),
    error: () => {},
  });
}

// ---------- Anzeige ----------

// Bedienhilfe als Tooltip am Info-Icon im Banner
readonly helpText = 'Ziehe Module aus dem Modulkatalog in ein Semester oder nutze „Einplanen“. ' +
  'Eingeplante Module kannst du zwischen Semestern verschieben.';

// Aktuelles Semester bewusst im Frontend berechnet: wird nur fuer die Anzeige gebraucht.
// Vergleich ueber den Text (z. B. "WiSe 2026/27"), Regel siehe getSemesterLabelByDate in models/semester-plan.ts.
// Wird einmal beim Oeffnen berechnet.
readonly currentSemesterLabel = getSemesterLabelByDate(new Date());

getSemesterStatus(plan: SemesterPlan): SemesterStatus {
  return getSemesterStatus(plan.semesterLabel, this.currentSemesterLabel);
}

// Ueberschrift ueber den Semestern: "Semester 1 bis 6", bei nur einem Semester "Semester 1"
semesterRangeTitle = computed(() => {
  const count = this.semesterPlans().length;
  return count === 1 ? 'Semester 1' : `Semester 1 bis ${count}`;
});

// Leiste "Bestanden · Semester 1–3 · 16 Module · 108 ECTS" ueber den Semestern (wie im Prototyp).
// semesterRange: die abgeschlossenen Semester (Stand PAST), sie stehen immer am Anfang der Liste.
// Module/ECTS: alle Module, deren Pruefung als bestanden eingetragen ist (examOverviews), ECTS aus dem Katalog,
// weil die Pruefungsuebersicht nur die Modulnummer kennt. null = nichts anzuzeigen, dann fehlt die Leiste.
// Erst ab einem bestandenen Modul: Sonst stuende "Bestanden · 0 Module" da, wenn noch keine Pruefung
// eingetragen ist oder die Pruefungsversuche noch laden bzw. nicht geladen werden konnten.
passedSummary = computed(() => {
  const passedNumbers = new Set(this.examOverviews()
    .filter((overview) => overview.moduleExamStatus === 'BESTANDEN')
    .map((overview) => overview.moduleNumber));
  const passedModules = this.modules().filter((module) => passedNumbers.has(module.moduleNumber));
  if (passedModules.length === 0) return null;

  const pastCount = this.semesterPlans().filter((plan) => this.getSemesterStatus(plan) === 'PAST').length;
  return {
    semesterRange: pastCount === 0 ? null : pastCount === 1 ? 'Semester 1' : `Semester 1–${pastCount}`,
    moduleCount: passedModules.length,
    ects: passedModules.reduce((sum, module) => sum + module.ects, 0),
  };
});

// Ordnet jeder Modul-ID ihr Modul aus dem Modulkatalog zu.
// Noetig, weil die Belegungen im Semesterplan nur die interne moduleId mitliefern, keine Modulnummer
// (gebraucht fuer die Anzeige und fuer den Slug im Link zur Detailseite).
// TODO: Fuer die Modulnummer entfernen, sobald das Backend sie in der Belegung mitliefert.
moduleById = computed(() => new Map(this.modules().map(m => [m.id, m])));

// Nur echte Semesterplaene, ohne Luecken (id null): Ziele fuer "Einplanen" und "Verschieben".
// Luecken entstehen nur, wenn im Backend ein Semester in der Mitte geloescht wird (siehe getTrashAction in semester-plan-removal.ts).
assignableSemesterPlans = computed(() => this.semesterPlans().filter(plan => plan.id !== null));

// IDs der eingeplanten Module, die der Modulkatalog ausblendet.
// Ausnahme Wiederholung: Haben alle Belegungen eines Moduls schon einen Versuch und ist noch einer moeglich,
// steht es wieder im Katalog. Reinziehen legt dann eine neue Belegung an.
plannedModuleIds = computed(() => {
  const retakeModuleNumbers = new Set(this.examOverviews().filter((o) => canAddAttempt(o)).map((o) => o.moduleNumber));
  return new Set(this.semesterPlans()
    .flatMap(plan => plan.modules)
    .filter(e => !e.hasExamAttempt || !retakeModuleNumbers.has(this.moduleById().get(e.moduleId)?.moduleNumber ?? ''))
    .map(e => e.moduleId));
});

// Noch nicht eingeplante Module, fuer "Modul hinzufuegen" in den Semesterkacheln (gleiche Regel wie im Modulkatalog)
availableModules = computed(() => this.modules().filter((module) => !this.plannedModuleIds().has(module.id)));

// ---------- Voraussetzungen (Icon in der Semesterkachel) ----------

// Prueft nach jedem Neuladen der Semesterplaene alle Voraussetzungen beim Backend (eine Anfrage fuer alle Plaene).
// rxResource startet die Anfrage neu, sobald sich params aendert, und verwirft dabei eine noch laufende alte Anfrage.
// undefined = keine Anfrage, solange es noch keine Plaene gibt.
prerequisiteChecks = rxResource({
  params: () => (this.semesterPlans().length > 0 ? this.semesterPlans() : undefined),
  stream: () => this.modulePrerequisitesApi.checkPlannedChanges(),
});

// Stand der Voraussetzungen je Semesterplan (Icon in der Kachel).
// Kein Eintrag und damit kein Icon: solange geprueft wird, wenn die Pruefung fehlschlaegt
// und bei Plaenen ohne gepruefte Belegung (leer, Urlaub, nur Module mit Versuch).
// null als Schluessel nur, damit das Template plan.id direkt nachschlagen kann.
prerequisiteStatusByPlanId = computed(() => {
  const checks = this.prerequisiteChecks.hasValue() ? this.prerequisiteChecks.value() : [];
  const planIds = new Set(checks.map((check) => check.semesterPlanId));
  return new Map<number | null, PlanPrerequisiteStatus>(
    [...planIds].map((id) => [id, buildPlanPrerequisiteStatus(checks.filter((check) => check.semesterPlanId === id))]));
});

// ---------- Semester auf- und zuklappen ----------

// Auf-/Zuklappen: gemerkt wird nur, was die Studentin selbst umgeschaltet hat (semesterId -> offen ja/nein).
// Ohne eigene Wahl gilt: abgeschlossene Semester zu, die anderen offen. semesterId statt id, weil Luecken id null haben.
// Bleibt beim Neuladen nach jeder Aktion erhalten, weil es nicht an den geladenen Plaenen haengt.
private expandedOverrides = signal<ReadonlyMap<number, boolean>>(new Map());

allCollapsed = computed(() => this.semesterPlans().every((plan) => !this.isExpanded(plan)));

isExpanded(plan: SemesterPlan): boolean {
  return this.expandedOverrides().get(plan.semesterId) ?? this.getSemesterStatus(plan) !== 'PAST';
}

toggleExpanded(plan: SemesterPlan): void {
  const next = new Map(this.expandedOverrides()); // neue Map, damit das Signal die Aenderung bemerkt
  next.set(plan.semesterId, !this.isExpanded(plan));
  this.expandedOverrides.set(next);
}

// "Alle einklappen" bzw. "Alle ausklappen" (wenn schon alle zu sind)
toggleAllExpanded(): void {
  const expand = this.allCollapsed();
  this.expandedOverrides.set(new Map(this.semesterPlans().map((plan) => [plan.semesterId, expand])));
}

// ---------- Ladebalken und Sperren beim Speichern ----------

// Module, die gerade eingeplant werden: Ihr "Einplanen" im Modulkatalog ist so lange gesperrt
savingModuleIds = signal<ReadonlySet<number>>(new Set());

// Ladebalken in der Kachel: beim Speichern und waehrend der Pruefung der Voraussetzungen davor
isSaving(plan: SemesterPlan): boolean {
  return plan.id !== null && (this.store.isSaving(plan.id) || this.changeConfirmation.isChecking(plan.id));
}

// ---------- Module einplanen, verschieben und entfernen ----------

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

// Unterscheidet, ob beim ziehen ein Modul aus dem Katalog gezogen und neu 
// eingeplant werden muss oder ob es sich um eine bereits bestehende Belegung handelt, 
// die nur in einen anderen Plan verschoben werden muss.
private isMovedEnrollment(data: Module | MovedEnrollment): data is MovedEnrollment {
  return !!data && 'enrollment' in data;
}

// Luecken (id null) haben keinen echten Plan: Hier und in den Methoden darunter gibt es dann nichts zu tun.
// Normalerweise kommt es gar nicht dazu, weil das Template Luecken als Ziel ausblendet (assignableSemesterPlans).
// Einplanen und Meldung uebernimmt ModuleEnrollment (gleiche Meldung wie beim "Einplanen" im EnrollButton),
// danach laedt der Planer die Semesterplaene neu.
// Das Modul merkt sich der Planer auch (savingModuleIds): Sein "Einplanen" im Katalog bleibt bis nach dem Neuladen gesperrt.
createEnrollment(module: Module, plan: SemesterPlan): void {
  if (plan.id === null) return;
  const stopSavingPlan = this.store.startSaving(plan.id);
  this.savingModuleIds.update((ids) => new Set([...ids, module.id]));
  const stopSaving = () => {
    stopSavingPlan();
    this.savingModuleIds.update((ids) => new Set([...ids].filter((id) => id !== module.id)));
  };
  let enrolled = false;
  this.moduleEnrollment.createEnrollment(module, plan).subscribe({
    next: () => {
      enrolled = true;
      this.store.loadSemesterPlans(stopSaving);
    },
    // Ohne Wert beendet = Fehler (Meldung zeigt ModuleEnrollment) oder Voraussetzungs-Dialog abgebrochen
    complete: () => {
      if (!enrolled) stopSaving();
    },
  });
}

// Verschiebt eine bestehende Belegung in einen anderen SemesterPlan,
// sowohl per Drag-and-Drop (drop()) als auch ueber den "Verschieben"-Button im Template.
// Verliert dadurch ein Modul eine notwendige Voraussetzung, fragt erst ein Dialog nach ("Trotzdem verschieben").
moveEnrollment(enrollment: Enrollment, sourcePlanId: number | null, targetPlan: SemesterPlan): void {
  const targetPlanId = targetPlan.id;
  if (sourcePlanId === null || targetPlanId === null) return; // Luecke, siehe createEnrollment
  if (sourcePlanId === targetPlanId) return; // Quelle = Ziel, nichts zu tun

  this.changeConfirmation.confirmMove(enrollment, sourcePlanId, targetPlan, this.semesterPlans()).subscribe(() =>
    this.store.saveChange(
      [sourcePlanId, targetPlanId], // Quelle und Ziel aendern sich
      this.semesterPlanApi.moveEnrollment(sourcePlanId, enrollment.id, targetPlanId),
      `${enrollment.moduleName} wurde nach ${targetPlan.semesterLabel} verschoben.`,
      'Modul konnte nicht verschoben werden.',
    ));
}

confirmDeleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  this.changeConfirmation.confirmRemoval(plan, [enrollment], this.semesterPlans(), {
    title: 'Modul entfernen',
    message: `Möchtest du ${enrollment.moduleName} wirklich aus ${plan.semesterLabel} entfernen?`,
  }).subscribe(() => this.deleteEnrollment(enrollment, plan));
}

private deleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  this.store.saveChange(
    [plan.id],
    this.semesterPlanApi.deleteEnrollmentById(plan.id, enrollment.id),
    `${enrollment.moduleName} wurde entfernt.`,
    'Modul konnte nicht entfernt werden.',
  );
}

// ---------- Semester anlegen, sperren und kennzeichnen ----------

// true, solange ein neues Semester angelegt wird: sperrt den Button, damit ein
// Doppelklick nicht zweimal dasselbe Semester anlegt (Backend antwortet sonst mit 409)
isCreatingSemesterPlan = signal<boolean>(false);

// Fuer die Kachel "Semester 7 hinzufuegen": das Semester nach dem letzten Plan (nur Anzeige, anlegen tut das Backend)
nextSemesterLabel = computed(() => {
  const plans = this.semesterPlans();
  return plans.length > 0 ? getNextSemesterLabel(plans[plans.length - 1].semesterLabel) : '';
});

// Haengt ein leeres Semester am Ende an. Welches Semester das ist, entscheidet das Backend:
// ohne Plan das aktuelle Semester, sonst das Semester nach dem letzten Plan.
createSemesterPlan(): void {
  this.isCreatingSemesterPlan.set(true);
  this.semesterPlanApi.createSemesterPlan().subscribe({
    next: (newPlan) => {
      this.snackBar.open(`${newPlan.semesterLabel} wurde hinzugefügt.`, 'OK', SNACK_BAR_CONFIG);
      this.isCreatingSemesterPlan.set(false);
      this.store.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => {
      this.isCreatingSemesterPlan.set(false);
      this.errorSnackbar.showError(err, 'Semester konnte nicht hinzugefügt werden.');
    },
  });
}

// Sperrt/entsperrt einen einzelnen Semesterplan - Reaktion auf das
// Schloss-Icon in der Semesterkachel (siehe toggleLocked-Output in semester-plan-card.ts).
toggleLocked(plan: SemesterPlan): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  const nextLocked = !plan.locked;
  this.store.saveChange(
    [plan.id],
    this.semesterPlanApi.setLocked(plan.id, nextLocked),
    `Der Semesterplan für ${plan.semesterLabel} wurde ${nextLocked ? 'gesperrt' : 'entsperrt'}.`,
    'Der Semesterplan konnte nicht gesperrt/entsperrt werden.',
  );
}

// Kennzeichnet einen Semesterplan als Regulaer, Urlaub oder Ausland - Reaktion auf das
// Typ-Auswahl-Menue in der Semesterkachel (siehe setSemesterPlanType-Output in semester-plan-card.ts).
// Bei einem Fehler (z. B. gesperrt oder Urlaub mit Modulen) wird nicht neu geladen,
// der bisherige Typ bleibt dadurch in der Ansicht unveraendert stehen.
setSemesterPlanType(plan: SemesterPlan, type: SemesterPlanType): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  this.store.saveChange(
    [plan.id],
    this.semesterPlanApi.setSemesterPlanType(plan.id, type),
    `${plan.semesterLabel} wurde als ${SEMESTER_PLAN_TYPE_LABEL[type]} gekennzeichnet.`,
    'Der Semestertyp konnte nicht geändert werden.',
  );
}
}
