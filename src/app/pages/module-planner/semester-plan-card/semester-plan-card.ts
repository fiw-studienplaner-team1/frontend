import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { Module, fitsCycle, getModuleLink } from '../../../models/module';
import {
  Enrollment, SEMESTER_PLAN_TYPE_LABEL, SEMESTER_STATUS_LABEL, SemesterPlan, SemesterPlanType, SemesterStatus,
} from '../../../models/semester-plan';
import { DRAG_START_DELAY, DragState } from '../../../shared/drag-state/drag-state';
import { ModuleColors } from '../../../shared/module-colors/module-colors';
import { semesterPlanSelectionHint } from '../../../models/semester-plan';
import { PlanPrerequisiteStatus, PrerequisiteStatus } from '../../../shared/module-enrollment/prerequisite-warning';

// Hilfsinterface fuer Drag-and-Drop zwischen Modulplaner und Semesterkachel, muss nicht nach /models.
// Beim Ziehen eines bereits eingeplanten Moduls (nicht aus dem Katalog, sondern
// aus einem Semesterplan heraus) wird nicht nur die Belegung, sondern auch ihr
// bisheriger Plan mitgeschickt - noetig, um per PUT zu verschieben statt per POST
// neu einzuplanen.
export interface MovedEnrollment {
  enrollment: Enrollment;
  sourcePlanId: number;
}

export type DeleteSemesterPlanAction = 'disabled' | 'clearSemesterPlan' | 'deleteSemesterPlan' | 'clearAndOrDeleteSemesterPlan';


// Eine Semesterkachel im Modulplaner: Zeile mit Fachsemester-Nummer, Stand, ECTS und Buttons, darunter (aufklappbar)
// die eingeplanten Module.
// Zeigt nur an: Einplanen, Verschieben, Entfernen und Auf-/Zuklappen merkt bzw. macht der Modulplaner (Outputs).
// Nur der Semestertyp wird hier gespeichert, weil er vorerst nur im Browser liegt (siehe SemesterPlanTypeStorage).
@Component({
  selector: 'app-semester-plan-card',
  imports: [MatCardModule, MatButtonModule, MatMenuModule, MatIconModule, MatTooltipModule, MatProgressBarModule, RouterLink,
    CdkDrag, CdkDropList],
  templateUrl: './semester-plan-card.html',
  styleUrl: './semester-plan-card.css',
})
export class SemesterPlanCard {
  // Hover/Klicks auf Module in einem gesperrten Semesterplan sollen ignoriert werden.
  readonly dragState = inject(DragState);
  readonly dragStartDelay = DRAG_START_DELAY;
  private readonly moduleColors = inject(ModuleColors);

  plan = input.required<SemesterPlan>();
  // Ziele fuer "Verschieben" (ohne Luecken)
  assignableSemesterPlans = input.required<SemesterPlan[]>();
  // Module aus dem Modulkatalog nach ID, fuer Modulnummer und Slug der Belegungen; leer, solange der Katalog laedt
  moduleById = input.required<ReadonlyMap<number, Module>>();
  // Noch nicht eingeplante Module, fuer das Menue "Modul hinzufuegen"
  availableModules = input<Module[]>([]);
  // Fachsemester = Position in der Liste (1, 2, 3 ...), Urlaubssemester zaehlen mit
  semesterNumber = input.required<number>();
  // Abgeschlossen, aktuell oder geplant (berechnet der Modulplaner aus dem aktuellen Semester)
  status = input<SemesterStatus>('FUTURE');
  // Zugeklappt sind die Module ausgeblendet; Ziehen auf die Zeile geht trotzdem
  expanded = input(true);
  // true, solange eine Aenderung an diesem Semester gespeichert wird: Ladebalken oben in der Kachel
  saving = input(false);
  // Nur das letzte, leere Semester darf entfernt werden (Regel siehe canDeleteSemesterPlan im Modulplaner)
  deleteSemesterPlanAction = input<DeleteSemesterPlanAction>('disabled');
  // Stand der Voraussetzungen fuer das Icon im Kopf; undefined = nicht geprueft (laedt, Fehler, Luecke), kein Icon
  prerequisiteStatus = input<PlanPrerequisiteStatus>();

  toggleExpanded = output<void>();
  addModule = output<Module>();
  dropped = output<CdkDragDrop<SemesterPlan, unknown, Module | MovedEnrollment>>();
  moveEnrollment = output<{ enrollment: Enrollment; targetPlan: SemesterPlan }>();
  deleteEnrollment = output<Enrollment>();
  deleteSemesterPlan = output<void>();
  toggleLocked = output<void>();
  setSemesterPlanType = output<SemesterPlanType>();

  // Semestertypen fuer das Auswahlmenue und ihre Anzeigetexte
  readonly semesterPlanTypes = Object.keys(SEMESTER_PLAN_TYPE_LABEL) as SemesterPlanType[];
  readonly semesterPlanTypeLabel = SEMESTER_PLAN_TYPE_LABEL;

  // Icons nur als Zierde neben dem Text (Material-Icons sind fuer Screenreader ausgeblendet)
  readonly semesterPlanTypeIcon: Record<SemesterPlanType, string> = {
    REGULAER: '',
    URLAUB: 'event_busy',
    AUSLAND: 'flight',
  };

  // Icon je Stand der Voraussetzungen: gruener Haken, oranges Dreieck, rote Warnung (Farben in der CSS)
  readonly prerequisiteStatusIcon: Record<PrerequisiteStatus, string> = {
    ok: 'check_circle',
    recommended: 'warning',
    required: 'error',
  };

  // Chip zum Stand: Text, Icon und Farbe (pi-chip-Klassen aus planit.css). Farbe nie allein, Text steht immer dabei.
  readonly statusLabel = SEMESTER_STATUS_LABEL;
  readonly statusIcon: Record<SemesterStatus, string> = { PAST: 'check', CURRENT: 'schedule', FUTURE: 'event' };
  readonly statusChipClass: Record<SemesterStatus, string> = {
    PAST: 'pi-chip--neutral',
    CURRENT: 'pi-chip--success',
    FUTURE: 'pi-chip--info',
  };

  // Mehr als 30 ECTS in einem Semester: ECTS-Chip als Warnung (siehe pi-chip--warning in planit.css)
  readonly maxRecommendedEcts = 30;

  // Fachsemester zweistellig, wie im Prototyp: 1 -> "01"
  paddedSemesterNumber = computed(() => String(this.semesterNumber()).padStart(2, '0'));

  // Auswahl fuer "Modul hinzufuegen": nur Module, die zum Turnus dieses Semesters passen (wie bei "Einplanen")
  addableModules = computed(() =>
    this.availableModules().filter((module) => fitsCycle(module.cycle, this.plan().semesterLabel)));

  totalEcts = computed(() => this.plan().modules.reduce((sum, enrollment) => sum + enrollment.ects, 0));

  changeSemesterPlanType(type: SemesterPlanType): void {
    if (this.plan().id === null) return;
    this.setSemesterPlanType.emit(type);
  }

  // Ziele fuer "Verschieben": alle anderen Semester, die zum Turnus des Moduls passen.
  // Die Belegung kennt den Turnus nicht, deshalb ueber moduleById; solange der Katalog laedt, 
  // passen alle Semester.
  // Gesperrte Zielsemester bleiben in der Liste, werden im Template aber
  // deaktiviert und mit einem Hinweis versehen (siehe moveMenu in semester-plan-card.html) 
  getMoveTargets(enrollment: Enrollment): SemesterPlan[] {
    const cycle = this.moduleById().get(enrollment.moduleId)?.cycle ?? null;
    return this.assignableSemesterPlans().filter(
      (targetPlan) => targetPlan.id !== this.plan().id && fitsCycle(cycle, targetPlan.semesterLabel));
  }

  // Logik/Texte zentral in models/semester-plan.ts, damit Verschieben-
  // und Einplanen (EnrollButton) denselben Hinweis zeigen.
  getMoveTargetHint(targetPlan: SemesterPlan): string {
    return semesterPlanSelectionHint(targetPlan);
  }

  // Zusaetzliche Absicherung zu cdkDropListDisabled - verhindert das Eintreten in einen
  // gesperrten Semesterplan explizit, unabhaengig vom CDK-internen disabled-Handling.
  canEnterDropList = (): boolean => this.plan().id !== null && !this.plan().locked && this.plan().semesterPlanType !== 'URLAUB';

  // Verschieben, Entfernen und Ziehen gehen nicht im gesperrten Semester und nicht mit Pruefungsversuch
  // (das Backend lehnt beides mit 409 ab). Dann sind die Buttons ausgeblendet.
  isEditable(enrollment: Enrollment): boolean {
    return !this.plan().locked && !enrollment.hasExamAttempt;
  }

  // Farbklasse der Modulkachel, z. B. "pi-mod--3"; leer (neutral), solange die Farben laden
  getModuleColorClass(enrollment: Enrollment): string {
    return this.moduleColors.classFor(enrollment.moduleId);
  }

  // Modulnummer zu einer Belegung; leer, solange der Modulkatalog noch nicht geladen ist
  getModuleNumber(enrollment: Enrollment): string {
    return this.moduleById().get(enrollment.moduleId)?.moduleNumber ?? '';
  }

  // Link zur Moduldetailseite einer Belegung, mit Slug ueber getModuleLink (siehe models/module.ts).
  // Die Belegung kennt nur die moduleId: Solange der Modulkatalog noch nicht geladen ist,
  // gibt es das Modul und damit den Slug noch nicht; dann ergaenzt ihn die Detailseite.
  getEnrollmentLink(enrollment: Enrollment): (string | number)[] {
    const module = this.moduleById().get(enrollment.moduleId);
    return module ? getModuleLink(module) : ['/module', enrollment.moduleId];
  }

  deleteSemesterPlanTooltip = computed<string>(() => {
    switch (this.deleteSemesterPlanAction()) {
      case 'clearSemesterPlan':
        return 'Alle Module entfernen';
      case 'deleteSemesterPlan':
        return 'Semester entfernen';
      case 'clearAndOrDeleteSemesterPlan':
        return 'Module aus dem Plan oder ganzes Semester entfernen';
      default:
        return 'Ein leerer Semesterplan kann nur entfernt werden, wenn er der Letzte ist.';
    }
  });
 
  deleteSemesterPlanAriaLabel = computed<string>(() => {
    const semesterLabel = this.plan().semesterLabel;
    switch (this.deleteSemesterPlanAction()) {
      case 'clearSemesterPlan':
      case 'clearAndOrDeleteSemesterPlan':
        return `Alle Module aus ${semesterLabel} entfernen`;
      case 'deleteSemesterPlan':
        return `${semesterLabel} entfernen`;
      default:
        return `${semesterLabel}: Entfernen nicht möglich`;
    }
  });

  expandAriaLabel = computed<string>(() =>
    `Module von Semester ${this.semesterNumber()} ${this.expanded() ? 'einklappen' : 'ausklappen'}`);

  lockIcon = computed<string>(() => this.plan().locked ? 'lock' : 'lock_open');
 
  lockTooltip = computed<string>(() => this.plan().locked ? 'Semesterplan entsperren' : 'Semesterplan sperren');
 
  lockAriaLabel = computed<string>(() => {
    const semesterLabel = this.plan().semesterLabel;
    return this.plan().locked ? `Semesterplan für ${semesterLabel} entsperren` : `Semesterplan für ${semesterLabel} sperren`;
  });

  semesterPlanTypeMenuTooltip = computed<string>(() => {
    const semesterLabel = this.plan().semesterLabel;
    return this.plan().locked ? `Semesterplan für ${semesterLabel} ist gesperrt - Der Semestertyp kann nicht geändert werden.` : 'Semestertyp ändern';
  });

}

