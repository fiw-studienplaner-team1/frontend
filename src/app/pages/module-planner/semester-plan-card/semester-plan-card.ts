import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { Module, fitsCycle, getModuleLink } from '../../../models/module';
import { Enrollment, SEMESTER_PLAN_TYPE_LABEL, SemesterPlan, SemesterPlanType } from '../../../models/semester-plan';
import { DragState } from '../../../shared/drag-state/drag-state';
import { semesterPlanSelectionHint } from '../../../models/semester-plan';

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


// Eine Semesterkachel im Modulplaner: Semester mit ECTS, Semestertyp, Entfernen-Button und den eingeplanten Modulen.
// Zeigt nur an: Einplanen, Verschieben und Entfernen (Backend-Aufruf, Neuladen) macht der Modulplaner (Outputs).
// Nur der Semestertyp wird hier gespeichert, weil er vorerst nur im Browser liegt (siehe SemesterPlanTypeStorage).
@Component({
  selector: 'app-semester-plan-card',
  imports: [MatCardModule, MatButtonModule, MatListModule, MatMenuModule, MatIconModule, MatTooltipModule, RouterLink,
    CdkDrag, CdkDropList],
  templateUrl: './semester-plan-card.html',
  styleUrl: './semester-plan-card.css',
})
export class SemesterPlanCard {
  // Hover/Klicks auf Module in einem gesperrten Semesterplan sollen ignoriert werden.
  readonly dragState = inject(DragState);

  plan = input.required<SemesterPlan>();
  // Ziele fuer "Verschieben" (ohne Luecken)
  assignableSemesterPlans = input.required<SemesterPlan[]>();
  // Module aus dem Modulkatalog nach ID, fuer Modulnummer und Slug der Belegungen; leer, solange der Katalog laedt
  moduleById = input.required<ReadonlyMap<number, Module>>();
  isCurrentSemester = input(false);
  // Nur das letzte, leere Semester darf entfernt werden (Regel siehe canDeleteSemesterPlan im Modulplaner)
  deleteSemesterPlanAction = input<DeleteSemesterPlanAction>('disabled');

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

