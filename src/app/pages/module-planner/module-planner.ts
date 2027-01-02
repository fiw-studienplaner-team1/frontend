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
import { PrerequisiteEdge } from '../../models/prerequisite';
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
import { catchError, concatMap, filter, forkJoin, from, map, Observable, of } from 'rxjs';
import { ConfirmDialogItem, ConfirmDialogSection, ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { EnrollmentChanges, findBrokenPrerequisites } from './broken-prerequisites';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { ModuleEnrollment } from '../../shared/module-enrollment/module-enrollment';
import { EnrollmentPrerequisiteCheck, PlanPrerequisiteStatus, buildPlanPrerequisiteStatus } from '../../shared/module-enrollment/prerequisite-warning';
import { ModuleCatalog } from './module-catalog/module-catalog';
import { DeleteSemesterPlanAction, MovedEnrollment, SemesterPlanCard } from './semester-plan-card/semester-plan-card';
import { ClearSemesterPlanDialogService } from '../../shared/clear-semester-plan-dialog/clear-semester-plan-dialog';
import { PageBanner } from '../../shared/page-banner/page-banner';

// Seite Modulplaner: Semesterkacheln (SemesterPlanCard) links, Modulkatalog (ModuleCatalog) rechts.
// Die Seite haelt alle Daten und ruft das Backend auf; die beiden Komponenten zeigen nur an und melden
// Aktionen per Output. So laedt nach jeder Aenderung eine Stelle neu, und alle Teile zeigen denselben Stand.
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule, MatProgressSpinnerModule,
    CdkDropListGroup, ModuleCatalog, SemesterPlanCard, PageBanner],
  selector: 'app-module-planner',
  styleUrl: './module-planner.css',
  templateUrl: './module-planner.html',
})
export class ModulePlanner implements OnInit{
private readonly semesterPlanApi = inject(SemesterPlanApi);
private readonly moduleApi = inject(ModuleApi);
private readonly examAttemptApi = inject(ExamAttemptApi);
private readonly modulePrerequisitesApi = inject(ModulePrerequisitesApi);
private readonly snackBar = inject(MatSnackBar);
private readonly errorSnackbar = inject(ErrorSnackbar);
private readonly moduleEnrollment = inject(ModuleEnrollment);
private readonly confirmService = inject(ConfirmService);
private readonly clearSemesterPlanDialog = inject(ClearSemesterPlanDialogService);

modules = signal<Module[]>([]);
semesterPlans = signal<SemesterPlan[]>([]);
semesterPlansLoadStatus = signal<LoadStatus>('loading');
modulesLoadStatus = signal<LoadStatus>('loading');

// true, solange ein neues Semester angelegt wird: sperrt den Button, damit ein
// Doppelklick nicht zweimal dasselbe Semester anlegt (Backend antwortet sonst mit 409)
isCreatingSemesterPlan = signal<boolean>(false);

// Semester, die gerade speichern (IDs der Plaene): Ihre Kachel zeigt oben einen Ladebalken.
// Eine ID bleibt drin, bis die Plaene neu geladen sind, denn erst dann sieht man die Aenderung.
private savingPlanIds = signal<ReadonlySet<number>>(new Set());
// Module, die gerade eingeplant werden: Ihr "Einplanen" im Modulkatalog ist so lange gesperrt
savingModuleIds = signal<ReadonlySet<number>>(new Set());

// true, sobald die Startplaene einmal angefragt wurden. Wird bewusst nicht zurueckgesetzt:
// So wird hoechstens einmal pro Seitenbesuch angelegt, auch wenn loadSemesterPlans() oefter laeuft.
// Loescht die Studentin danach alle Semester, kommen sie nicht sofort wieder.
private startPlansRequested = false;

// true, solange die Startplaene angelegt werden: Der Ladehinweis nennt dann den Grund fuer die Wartezeit
isCreatingStartPlans = signal<boolean>(false);

// Stand der Module mit Pruefungsversuchen, fuer Wiederholungen im Modulkatalog
examOverviews = signal<ModuleExamOverview[]>([]);

// Alle Voraussetzungen als Kanten (Vorgaenger -> Nachfolger), fuer den Warnhinweis vor dem Entfernen/Verschieben
prerequisiteEdges = signal<PrerequisiteEdge[]>([]);

// Prueft nach jedem Neuladen der Semesterplaene die Voraussetzungen der Belegungen beim Backend.
// rxResource startet die Anfragen neu, sobald sich params aendert, und verwirft dabei noch laufende alte Anfragen.
// Geprueft werden alle Belegungen ohne Pruefungsversuch (mit Versuch: schon gelaufen), auch solche, deren Modul
// nur ECTS-Voraussetzungen hat (z. B. Bachelorarbeit, steht nicht in den Kanten).
// forkJoin schickt alle Anfragen gleichzeitig und liefert die Ergebnisse, wenn alle da sind.
prerequisiteChecks = rxResource({
  params: () => this.semesterPlans(),
  stream: ({ params: plans }) => {
    const checks = plans.flatMap((plan) => {
      const planId = plan.id;
      if (planId === null) return [];
      return plan.modules
        .filter((enrollment) => !enrollment.hasExamAttempt)
        .map((enrollment) => this.modulePrerequisitesApi.getCheckedPrerequisitesOfModule(enrollment.moduleId, planId)
          .pipe(
            map((result): CheckOrFailure => ({ enrollment, result })),
            // Fehler nur fuer diese Belegung merken, sonst bricht forkJoin alle Pruefungen ab
            catchError(() => of<CheckOrFailure>({ enrollment, result: null })),
          ));
    });
    // forkJoin([]) liefert keinen Wert, deshalb ohne Anfragen direkt eine leere Liste
    return checks.length > 0 ? forkJoin(checks) : of([]);
  },
});

// IDs der bestandenen Module: Deren Belegungen erfuellen Voraussetzungen, auch wenn sie einen Versuch haben
private readonly passedModuleIds = computed(() => {
  const passed = new Set(this.examOverviews().filter((o) => o.moduleExamStatus === 'BESTANDEN').map((o) => o.moduleNumber));
  return new Set(this.modules().filter((m) => passed.has(m.moduleNumber)).map((m) => m.id));
});

// Module, die durch eine geplante Aenderung eine notwendige Voraussetzung verlieren (Warnhinweis im Dialog davor).
// Leer, wenn nichts betroffen ist.
private brokenPrerequisites(changes: EnrollmentChanges): ConfirmDialogItem[] {
  // Pruefergebnisse fuer die ECTS; fehlen sie (Pruefung laeuft noch oder ist fehlgeschlagen), werden nur die Modul-Voraussetzungen geprueft
  const checks = this.prerequisiteChecks.hasValue() ? this.prerequisiteChecks.value().filter(isSuccessful) : [];
  return findBrokenPrerequisites(this.semesterPlans(), this.prerequisiteEdges(), checks, changes, this.passedModuleIds());
}

// Stand der Voraussetzungen je Semesterplan (Icon in der Kachel).
// Leer, solange geprueft wird: Dann zeigen die Kacheln kein Icon.
// Luecken (id null) bekommen keinen Eintrag; null als Schluessel nur, damit das Template plan.id direkt nachschlagen kann.
prerequisiteStatusByPlanId = computed(() => {
  const byPlanId = new Map<number | null, PlanPrerequisiteStatus>();
  if (!this.prerequisiteChecks.hasValue()) return byPlanId;
  const checks = this.prerequisiteChecks.value();
  for (const plan of this.semesterPlans()) {
    if (plan.id === null) continue;
    const planChecks = checks.filter((c) => c.enrollment.semesterPlanId === plan.id);
    // Kein Icon, wenn nichts geprueft wurde (leer, Urlaub, nur Module mit Versuch)
    // oder eine Pruefung in diesem Semester fehlgeschlagen ist (sonst evtl. falscher gruener Haken)
    if (planChecks.length === 0 || !planChecks.every(isSuccessful)) continue;
    byPlanId.set(plan.id, buildPlanPrerequisiteStatus(planChecks));
  }
  return byPlanId;
});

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

// Bedienhilfe als Tooltip am Info-Icon im Banner
readonly helpText = 'Ziehe Module aus dem Modulkatalog in ein Semester oder nutze „Einplanen“. ' +
  'Eingeplante Module kannst du zwischen Semestern verschieben.';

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

// Fuer die Kachel "Semester 7 hinzufuegen": das Semester nach dem letzten Plan (nur Anzeige, anlegen tut das Backend)
nextSemesterLabel = computed(() => {
  const plans = this.semesterPlans();
  return plans.length > 0 ? getNextSemesterLabel(plans[plans.length - 1].semesterLabel) : '';
});

// Auf-/Zuklappen: gemerkt wird nur, was die Studentin selbst umgeschaltet hat (semesterId -> offen ja/nein).
// Ohne eigene Wahl gilt: abgeschlossene Semester zu, die anderen offen. semesterId statt id, weil Luecken id null haben.
// Bleibt beim Neuladen nach jeder Aktion erhalten, weil es nicht an den geladenen Plaenen haengt.
private expandedOverrides = signal<ReadonlyMap<number, boolean>>(new Map());

allCollapsed = computed(() => this.semesterPlans().every((plan) => !this.isExpanded(plan)));

// "Plaene leeren" (globaler Button im Header) ist nur aktiv, wenn es ueberhaupt etwas zu leeren gibt -
// mindestens ein ungesperrter Plan mit mindestens einer Belegung ohne Pruefungsversuch (siehe
// clearEnrollments in SemesterPlanService im Backend, das genau diese Belegungen entfernt).
// true, solange "Alle Semesterplaene leeren" laeuft: Der Banner-Button ist gesperrt und zeigt "Wird geleert …"
isClearingAll = signal(false);

canClearEnrollments = computed(() =>
  this.semesterPlans().some(plan =>
    !plan.locked && plan.modules.some(enrollment => !enrollment.hasExamAttempt)
  )
);

// Unterscheidet, ob beim ziehen ein Modul aus dem Katalog gezogen und neu 
// eingeplant werden muss oder ob es sich um eine bereits bestehende Belegung handelt, 
// die nur in einen anderen Plan verschoben werden muss.
private isMovedEnrollment(data: Module | MovedEnrollment): data is MovedEnrollment {
  return !!data && 'enrollment' in data;
}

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
// Das Modul merkt sich der Planer auch (savingModuleIds): Sein "Einplanen" im Katalog bleibt bis nach dem Neuladen gesperrt.
createEnrollment(module: Module, plan: SemesterPlan): void {
  if (plan.id === null) return;
  const stopSavingPlan = this.startSaving(plan.id);
  this.savingModuleIds.update((ids) => new Set([...ids, module.id]));
  const stopSaving = () => {
    stopSavingPlan();
    this.savingModuleIds.update((ids) => new Set([...ids].filter((id) => id !== module.id)));
  };
  let enrolled = false;
  this.moduleEnrollment.createEnrollment(module, plan).subscribe({
    next: () => {
      enrolled = true;
      this.loadSemesterPlans(stopSaving);
    },
    // Ohne Wert beendet = Fehler (Meldung zeigt ModuleEnrollment) oder Voraussetzungs-Dialog abgebrochen
    complete: () => {
      if (!enrolled) stopSaving();
    },
  });
}

// Ladebalken fuer diese Semester einschalten. Gibt eine Funktion zurueck, die ihn wieder ausschaltet:
// bei Erfolg nach dem Neuladen (loadSemesterPlans(stopSaving)), bei einem Fehler sofort.
private startSaving(...planIds: number[]): () => void {
  this.savingPlanIds.update((ids) => new Set([...ids, ...planIds])); // neue Menge, damit das Signal es bemerkt
  return () => this.savingPlanIds.update((ids) => new Set([...ids].filter((id) => !planIds.includes(id))));
}

isSaving(plan: SemesterPlan): boolean {
  return plan.id !== null && this.savingPlanIds().has(plan.id);
}

// Verschiebt eine bestehende Belegung in einen anderen SemesterPlan,
// sowohl per Drag-and-Drop (drop()) als auch ueber den "Verschieben"-Button im Template.
// Verliert dadurch ein Modul eine notwendige Voraussetzung, fragt erst ein Dialog nach ("Trotzdem verschieben").
moveEnrollment(enrollment: Enrollment, sourcePlanId: number | null, targetPlan: SemesterPlan): void {
  const targetPlanId = targetPlan.id;
  if (sourcePlanId === null || targetPlanId === null) return; // Luecke, siehe createEnrollment
  if (sourcePlanId === targetPlanId) return; // Quelle = Ziel, nichts zu tun

  const broken = this.brokenPrerequisites(new Map([[enrollment.id, targetPlanId]]));
  const confirmed = broken.length === 0 ? of(true) : this.confirmService.confirm({
    title: 'Modul verschieben',
    message: `Möchtest du ${enrollment.moduleName} wirklich nach ${targetPlan.semesterLabel} verschieben?`,
    sections: brokenPrerequisitesSections(broken),
    confirmText: 'Trotzdem verschieben',
  });

  confirmed.pipe(filter(Boolean)).subscribe(() => {
    const stopSaving = this.startSaving(sourcePlanId, targetPlanId); // Quelle und Ziel aendern sich
    this.semesterPlanApi.moveEnrollment(sourcePlanId, enrollment.id, targetPlanId).subscribe({
      next: () => {
        this.snackBar.open(`${enrollment.moduleName} wurde nach ${targetPlan.semesterLabel} verschoben.`, 'OK', SNACK_BAR_CONFIG);
        this.loadSemesterPlans(stopSaving);
      },
      error: (err: HttpErrorResponse) => {
        stopSaving();
        this.errorSnackbar.showError(err, 'Modul konnte nicht verschoben werden.');
      },
    });
  });
}
 
// Verliert dadurch ein Modul eine notwendige Voraussetzung, steht das im Dialog ("Trotzdem entfernen").
confirmDeleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  const broken = this.brokenPrerequisites(new Map([[enrollment.id, null]]));
  this.confirmService
    .confirm({
      title: 'Modul entfernen',
      message: `Möchtest du ${enrollment.moduleName} wirklich aus ${plan.semesterLabel} entfernen?`,
      sections: brokenPrerequisitesSections(broken),
      confirmText: broken.length > 0 ? 'Trotzdem entfernen' : 'Entfernen',
    })
    .pipe(filter(Boolean))
    .subscribe(() => this.deleteEnrollment(enrollment, plan));
}
 
private deleteEnrollment(enrollment: Enrollment, plan: SemesterPlan): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  const stopSaving = this.startSaving(plan.id);
  this.semesterPlanApi.deleteEnrollmentById(plan.id, enrollment.id).subscribe({
    next: () => {
      this.snackBar.open(`${enrollment.moduleName} wurde entfernt.`, 'OK', SNACK_BAR_CONFIG);
      this.loadSemesterPlans(stopSaving);
    },
    error: (err: HttpErrorResponse) => {
      stopSaving();
      this.errorSnackbar.showError(err, 'Modul konnte nicht entfernt werden.');
    },
  });
}

// Haengt ein leeres Semester am Ende an. Welches Semester das ist, entscheidet das Backend:
// ohne Plan das aktuelle Semester, sonst das Semester nach dem letzten Plan.
createSemesterPlan(): void {
  this.isCreatingSemesterPlan.set(true);
  this.semesterPlanApi.createSemesterPlan().subscribe({
    next: (newPlan) => {
      this.snackBar.open(`${newPlan.semesterLabel} wurde hinzugefügt.`, 'OK', SNACK_BAR_CONFIG);
      this.isCreatingSemesterPlan.set(false);
      this.loadSemesterPlans();
    },
    error: (err: HttpErrorResponse) => {
      this.isCreatingSemesterPlan.set(false);
      this.errorSnackbar.showError(err, 'Semester konnte nicht hinzugefügt werden.');
    },
  });
}

// Muelleimer-Symbol pro Semesterkachel entfernt entweder alle Module eines Semesters,
// das ganze (leere) Semester, oder beides - je nachdem, in welchem Zustand sich
// der Semesterplan gerade befindet. getTrashAction() trifft diese Entscheidung zentral an einer
// Stelle (siehe TrashAction in semester-plan-card.ts fuer die vier moeglichen Zustaende).
getTrashAction(plan: SemesterPlan): DeleteSemesterPlanAction {
  if (plan.id === null) return 'disabled'; // Luecke, kein echter Plan, nichts zu entfernen siehe createEnrollment
  if (plan.locked) return 'disabled'; // Gesperrte Semesterplaene lassen sich nicht leeren oder entfernen.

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

// Sperrt/entsperrt einen einzelnen Semesterplan - Reaktion auf das
// Schloss-Icon in der Semesterkachel (siehe toggleLocked-Output in semester-plan-card.ts).
toggleLocked(plan: SemesterPlan): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  const planId = plan.id;
  const nextLocked = !plan.locked;
 
  const stopSaving = this.startSaving(planId);
  this.semesterPlanApi.setLocked(planId, nextLocked).subscribe({
    next: () => {
      this.snackBar.open(
        nextLocked ? `Der Semesterplan für ${plan.semesterLabel} wurde gesperrt.` : `Der Semesterplan für ${plan.semesterLabel} wurde entsperrt.`,
        'OK',
        SNACK_BAR_CONFIG,
      );
      this.loadSemesterPlans(stopSaving);
    },
    error: (err: HttpErrorResponse) => {
      stopSaving();
      this.errorSnackbar.showError(err, 'Der Semesterplan konnte nicht gesperrt/entsperrt werden.');
    },
  });
}

// Kennzeichnet einen Semesterplan als Regulaer, Urlaub oder Ausland - Reaktion auf das
// Typ-Auswahl-Menue in der Semesterkachel (siehe setSemesterPlanType-Output in semester-plan-card.ts).
// Bei einem Fehler (z. B. gesperrt oder Urlaub mit Modulen) wird nicht neu geladen,
// der bisherige Typ bleibt dadurch in der Ansicht unveraendert stehen.
setSemesterPlanType(plan: SemesterPlan, type: SemesterPlanType): void {
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  const planId = plan.id;

  const stopSaving = this.startSaving(planId);
  this.semesterPlanApi.setSemesterPlanType(planId, type).subscribe({
    next: () => {
      this.snackBar.open(
        `${plan.semesterLabel} wurde als ${SEMESTER_PLAN_TYPE_LABEL[type]} gekennzeichnet.`,
        'OK',
        SNACK_BAR_CONFIG,
      );
      this.loadSemesterPlans(stopSaving);
    },
    error: (err: HttpErrorResponse) => {
      stopSaving();
      this.errorSnackbar.showError(err, 'Der Semestertyp konnte nicht geändert werden.');
    },
  });
}
 
confirmClearSemesterPlan(plan: SemesterPlan): void {
  if (this.getTrashAction(plan) !== 'clearSemesterPlan') return;

  const broken = this.brokenPrerequisites(removeAll(plan));
  this.confirmService
    .confirm({
      title: 'Module entfernen',
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen?`,
      sections: brokenPrerequisitesSections(broken),
      confirmText: broken.length > 0 ? 'Trotzdem entfernen' : 'Entfernen',
    })
    .pipe(filter(Boolean))
    .subscribe(() => this.runClearEnrollments(plan));
}
 
// Fall "letztes Semester, hat noch Module": dreistufiger Dialog statt Ja/Nein - die Userin kann
// zusaetzlich entscheiden, ob das (dann leere) Semester gleich mit entfernt werden soll.
confirmClearAndOrDeleteSemesterPlan(plan: SemesterPlan): void {
  if (this.getTrashAction(plan) !== 'clearAndOrDeleteSemesterPlan') return;

  // Der Dialog kennt keine Abschnitte, deshalb steht der Warnhinweis hier mit im Text
  const broken = this.brokenPrerequisites(removeAll(plan));
  const warning = broken.length > 0 ? ` Dadurch fehlen notwendige Voraussetzungen: ${broken.map((item) => `${item.text}: ${item.info}`).join('; ')}.` : '';
  this.clearSemesterPlanDialog
    .confirm({
      title: 'Semesterplan leeren oder ganz entfernen',
      message: `Möchtest du alle Module aus dem Semesterplan für das ${plan.semesterLabel} entfernen oder auch den Semesterplan mit entfernen?${warning}`,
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
      const stopSaving = this.startSaving(plan.id!); // id ist hier nie null (getTrashAction oben)
      this.clearEnrollments(plan).subscribe({
        // deleteSemesterPlan schaltet den Ladebalken selbst wieder ein, bis das Semester weg ist
        complete: () => {
          stopSaving();
          this.deleteSemesterPlan(plan);
        },
        error: (err: HttpErrorResponse) => {
          // Teilweise geleert: Ansicht zeigt den echten Stand, Plan wird NICHT geloescht.
          this.loadSemesterPlans(stopSaving);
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
  if (plan.id === null) return; // Luecke, siehe createEnrollment
  const count = plan.modules.length;
  const stopSaving = this.startSaving(plan.id);

  this.clearEnrollments(plan).subscribe({
    complete: () => {
      this.snackBar.open(`${count} ${count === 1 ? 'Modul' : 'Module'} aus dem Semesterplan für das ${plan.semesterLabel} entfernt.`, 'OK', SNACK_BAR_CONFIG);
      this.loadSemesterPlans(stopSaving);
    },
    error: (err: HttpErrorResponse) => {
      this.loadSemesterPlans(stopSaving);
      this.errorSnackbar.showError(err, 'Nicht alle Module konnten entfernt werden.');
    },
  });
}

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
  const planIds = this.semesterPlans()
    .filter((plan) => plan.id !== null && !plan.locked)
    .map((plan) => plan.id as number);
  const stopSaving = this.startSaving(...planIds);
  this.isClearingAll.set(true);
  const done = () => {
    stopSaving();
    this.isClearingAll.set(false);
  };

  this.semesterPlanApi.clearEnrollments().subscribe({
    next: () => {
      this.snackBar.open('Deine Semesterpläne wurden geleert.', 'OK', SNACK_BAR_CONFIG);
      this.loadSemesterPlans(done);
    },
    error: (err: HttpErrorResponse) => {
      this.loadSemesterPlans(done);
      this.errorSnackbar.showError(err, 'Semesterpläne konnten nicht geleert werden.');
    },
  });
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

private deleteSemesterPlan(plan: SemesterPlan): void {
  const planId = plan.id;
  if (planId === null) return; // Luecke, siehe createEnrollment
  const stopSaving = this.startSaving(planId);
  this.semesterPlanApi.deleteSemesterPlanById(planId).subscribe({
    next: () => {
      this.snackBar.open(`Der Semesterplan für das ${plan.semesterLabel} wurde entfernt.`, 'OK', SNACK_BAR_CONFIG);
      this.loadSemesterPlans(stopSaving);
    },
    // z. B. 409, wenn inzwischen doch Module im Semester liegen: Anzeige bleibt unveraendert
    error: (err: HttpErrorResponse) => {
      stopSaving();
      this.errorSnackbar.showError(err, 'Semesterplan konnte nicht entfernt werden.');
    },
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

// Laedt die Semesterplaene. Hat die Studentin noch keinen, werden einmalig die Startplaene angelegt.
// onLoaded (optional): laeuft, sobald die neuen Plaene angezeigt werden oder das Laden fehlschlug,
// z. B. stopSaving nach einer Aenderung, damit der Ladebalken genau dann verschwindet.
loadSemesterPlans(onLoaded?: () => void): void {
  this.semesterPlanApi.getAllSemesterPlans().subscribe ({
      next: (data) => {
        if (data.length === 0 && !this.startPlansRequested) {
          onLoaded?.();
          this.createStartPlans();
          return; // Status bleibt 'loading', bis die Startplaene da sind
        }
        this.semesterPlans.set(data);
        this.semesterPlansLoadStatus.set('ok');
        onLoaded?.();
      },
      error: () => {
        onLoaded?.();
        this.semesterPlansLoadStatus.set('error');
      },
    });
}

// Legt die Plaene ab dem Startsemester an. Die Antwort enthaelt schon alle Plaene, deshalb kein Neuladen.
private createStartPlans(): void {
  this.startPlansRequested = true; // vor dem Aufruf setzen, damit ein zweiter Aufruf gar nicht erst startet
  this.isCreatingStartPlans.set(true);
  this.semesterPlanApi.createStartPlans().subscribe({
    next: (plans) => {
      this.isCreatingStartPlans.set(false);
      this.semesterPlans.set(plans);
      this.semesterPlansLoadStatus.set('ok');
      if (plans.length > 0) {
        this.snackBar.open(`Deine Semesterpläne ab ${plans[0].semesterLabel} wurden angelegt.`, 'OK', SNACK_BAR_CONFIG);
      }
    },
    error: (err: HttpErrorResponse) => {
      this.isCreatingStartPlans.set(false);
      // 404: Konto ohne Studierendenprofil (Lehrende, Admins). Kein Fehler: leere Liste zeigen,
      // damit sie ueber "Semester hinzufuegen" trotzdem Plaene anlegen koennen
      if (err.status === 404) {
        this.semesterPlans.set([]);
        this.semesterPlansLoadStatus.set('ok');
        return;
      }
      // 409: Ein zweiter Tab hat die Startplaene gerade angelegt -> einfach neu laden.
      // Keine Schleife: startPlansRequested ist schon true, die Startplaene werden nicht noch einmal angelegt
      if (err.status === 409) {
        this.loadSemesterPlans();
        return;
      }
      this.semesterPlansLoadStatus.set('error');
      this.errorSnackbar.showError(err, 'Deine Semesterpläne konnten nicht angelegt werden.');
    },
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

// Voraussetzungen aendern sich im Planer nicht, deshalb nur einmal laden.
// Bei einem Fehler bleibt die Liste leer: Dann warnt der Hinweis vor dem Entfernen/Verschieben nur noch bei ECTS.
loadPrerequisiteEdges(): void {
  this.modulePrerequisitesApi.getAllPrerequisites().subscribe({
    next: (data) => this.prerequisiteEdges.set(data),
    error: () => {},
  });
}

getSemesterStatus(plan: SemesterPlan): SemesterStatus {
  return getSemesterStatus(plan.semesterLabel, this.currentSemesterLabel);
}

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

  ngOnInit(): void {
    this.loadModules();
    this.loadSemesterPlans();
    this.loadExamOverviews();
    this.loadPrerequisiteEdges();
  }
}

// Aenderung "alle Belegungen des Plans entfernen" (Semester leeren)
function removeAll(plan: SemesterPlan): EnrollmentChanges {
  return new Map(plan.modules.map((enrollment) => [enrollment.id, null]));
}

// Warnhinweis als Abschnitt im Bestaetigungsdialog, leer ohne betroffene Module
function brokenPrerequisitesSections(broken: ConfirmDialogItem[]): ConfirmDialogSection[] {
  return broken.length > 0 ? [{ heading: 'Dadurch fehlen notwendige Voraussetzungen für:', items: broken }] : [];
}

// Pruefergebnis einer Belegung; result ist null, wenn die Anfrage fehlgeschlagen ist
type CheckOrFailure = EnrollmentPrerequisiteCheck | { enrollment: Enrollment; result: null };

function isSuccessful(check: CheckOrFailure): check is EnrollmentPrerequisiteCheck {
  return check.result !== null;
}
