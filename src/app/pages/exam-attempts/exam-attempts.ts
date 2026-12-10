import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { forkJoin, switchMap } from 'rxjs';
import { ModuleExamOverview, getBlockedReason } from '../../models/exam-attempt';
import { LoadStatus } from '../../models/load-status';
import { Module, fitsCycle } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleApi } from '../../services/module-api';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import {
  ExamAttemptDialogResult,
  ExamAttemptDialogService,
} from './exam-attempt-dialog/exam-attempt-dialog';

// Stand eines Moduls als Chip. style ist das Ende der Klasse pi-chip--... aus planit.css
interface StatusChip {
  text: string;
  iconPath: string;
  style: 'success' | 'info' | 'neutral' | 'warning' | 'error';
}

// Alles, was eine Modul-Kachel anzeigt
interface ModuleTile {
  module: Module;
  chip: StatusChip;
  canAddAttempt: boolean; // false, wenn bestanden oder alle Versuche verbraucht
}

// Status-Icons aus dem Design-System (Wiki: Design_System, Abschnitt 7), als SVG-Pfad im 24er Raster
const CHECK_ICON = 'M20 6 9 17l-5-5';
const CROSS_ICON = 'M18 6 6 18M6 6l12 12';
const CLOCK_ICON = 'M12 6v6l4 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z';
const WARNING_ICON =
  'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z';

// Seite Pruefungsversuche: oben der Banner, darunter alle Module als gleich aufgebaute Kacheln
@Component({
  selector: 'app-exam-attempts',
  templateUrl: './exam-attempts.html',
  styleUrl: './exam-attempts.css',
})
export class ExamAttempts implements OnInit {
  private readonly examAttemptApi = inject(ExamAttemptApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly examAttemptDialog = inject(ExamAttemptDialogService);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly snackBar = inject(MatSnackBar);

  status = signal<LoadStatus>('loading');
  tiles = signal<ModuleTile[]>([]);
  semesterPlans = signal<SemesterPlan[]>([]);
  grades = signal<number[]>([]);

  ngOnInit(): void {
    this.loadModules();
  }

  // Laedt alle Module und ihren Stand, dazu Semesterplaene und Noten fuer den Dialog. Das Backend liefert den Stand nur fuer Module mit Versuchen
  // und ohne moduleId, deshalb werden beide ueber die Modulnummer verknuepft.
  loadModules(): void {
    forkJoin({
      modules: this.moduleApi.getAllModules(),
      overviews: this.examAttemptApi.getAllExamAttemptsByModule(),
      semesterPlans: this.semesterPlanApi.getAllSemesterPlans(),
      grades: this.examAttemptApi.getAllGrades(),
    }).subscribe({
      next: ({ modules, overviews, semesterPlans, grades }) => {
        this.semesterPlans.set(semesterPlans);
        this.grades.set(grades);
        this.tiles.set(
          modules
            .map((module) =>
              this.createTile(
                module,
                overviews.find((overview) => overview.moduleNumber === module.moduleNumber),
              ),
            )
            .sort((a, b) =>
              a.module.moduleNumber.localeCompare(b.module.moduleNumber, 'de', { numeric: true }),
            ),
        );
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }

  // Oeffnet den Dialog und speichert den neuen Versuch. Bei Abbruch passiert nichts.
  addAttempt(module: Module): void {
    this.examAttemptDialog
      .open({
        title: 'Versuch eintragen',
        grades: this.grades(),
        module,
        isPlanned: this.findEnrollment(module.id) !== undefined,
        assignableSemesterPlans: this.semesterPlans().filter(
          (plan) => plan.id !== null && fitsCycle(module.cycle, plan.semesterLabel),
        ),
      })
      .subscribe((result) => {
        if (result) this.saveAttempt(module, result);
      });
  }

  private saveAttempt(module: Module, result: ExamAttemptDialogResult): void {
    const enrollment = this.findEnrollment(module.id);
    if (enrollment) {
      this.examAttemptApi
        .createExamAttempt(enrollment.semesterPlanId, enrollment.id, result.request)
        .subscribe({
          next: () => this.showMessageAndReload('Versuch wurde eingetragen.'),
          error: (err: HttpErrorResponse) => this.showSaveError(err),
        });
    } else if (result.semesterPlanId !== null) {
      this.enrollAndSaveAttempt(module, result.semesterPlanId, result);
    }
  }

  // Modul ist noch nicht eingeplant: erst einplanen, dann den Versuch zur neuen Belegung eintragen
  private enrollAndSaveAttempt(
    module: Module,
    planId: number,
    { request }: ExamAttemptDialogResult,
  ): void {
    let isEnrolled = false;
    this.semesterPlanApi
      .createEnrollment(planId, module.id)
      .pipe(
        switchMap((enrollment) => {
          isEnrolled = true;
          return this.examAttemptApi.createExamAttempt(planId, enrollment.id, request);
        }),
      )
      .subscribe({
        next: () => this.showMessageAndReload('Modul wurde eingeplant und Versuch eingetragen.'),
        error: (err: HttpErrorResponse) =>
          isEnrolled
            ? this.showMessageAndReload(
                'Das Modul wurde eingeplant, aber der Versuch konnte nicht eingetragen werden.',
              )
            : this.showSaveError(err),
      });
  }

  // Ist ein Modul mehrfach eingeplant (Wiederholung), gehoert ein neuer Versuch zur letzten Belegung
  private findEnrollment(moduleId: number) {
    return this.semesterPlans()
      .flatMap((plan) => plan.modules)
      .filter((enrollment) => enrollment.moduleId === moduleId)
      .at(-1);
  }

  private showMessageAndReload(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 5000 });
    this.loadModules();
  }

  private showSaveError(err: HttpErrorResponse): void {
    this.errorSnackbar.showError(err, 'Der Versuch konnte nicht eingetragen werden.');
  }

  // Baut die Kachel fuer ein Modul. Jede Kachel entsteht hier, dadurch sehen alle gleich aus.
  private createTile(module: Module, overview?: ModuleExamOverview): ModuleTile {
    return {
      module,
      chip: this.createChip(overview),
      canAddAttempt: !overview || getBlockedReason(overview) === null,
    };
  }

  // Ohne overview gibt es fuer das Modul noch keinen Versuch
  private createChip(overview?: ModuleExamOverview): StatusChip {
    if (!overview) {
      return { text: 'Noch kein Versuch', iconPath: CLOCK_ICON, style: 'neutral' };
    }
    if (overview.moduleExamStatus === 'BESTANDEN') {
      return { text: 'Bestanden', iconPath: CHECK_ICON, style: 'success' };
    }
    if (overview.moduleExamStatus === 'ENDGUELTIG_NICHT_BESTANDEN') {
      return { text: 'Endgültig nicht bestanden', iconPath: CROSS_ICON, style: 'error' };
    }
    if (overview.critical) {
      return { text: 'Letzter Versuch', iconPath: WARNING_ICON, style: 'warning' };
    }
    // Unbenotete Module haben keine Begrenzung (remainingAttempts ist null)
    const text =
      overview.remainingAttempts === null
        ? 'Noch nicht bestanden'
        : `Noch ${overview.remainingAttempts} Versuche`;
    return { text, iconPath: CLOCK_ICON, style: 'info' };
  }
}
