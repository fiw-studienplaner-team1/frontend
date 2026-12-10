import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, filter, forkJoin, switchMap } from 'rxjs';
import {
  ExamAttempt,
  ModuleExamOverview,
  getMaxAttempts,
} from '../../models/exam-attempt';
import { LoadStatus } from '../../models/load-status';
import { Module, fitsCycle } from '../../models/module';
import { SemesterPlan } from '../../models/semester-plan';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleApi } from '../../services/module-api';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import {
  ExamAttemptDialogResult,
  ExamAttemptDialogService,
} from './exam-attempt-dialog/exam-attempt-dialog';
import { ModuleExamRow } from './module-exam-row/module-exam-row';

type ExamFilter = 'ALL' | 'OPEN' | 'CRITICAL' | 'PASSED' | 'FAILED';

// Eine Zeile der Liste: ein Modul mit seinem Stand
interface ModuleExamEntry {
  module: Module;
  overview: ModuleExamOverview;
}

// Seite Pruefungsversuche: alle Module mit ihrem Stand, filterbar. Module mit Versuchen stehen oben.
// Die Seite laedt und speichert. Die Zeilen (ModuleExamRow) zeigen nur an, der Dialog (ExamAttemptDialog)
// sammelt nur die Eingaben ein. Nach jeder Aenderung wird neu geladen, damit alles denselben Stand zeigt.
@Component({
  selector: 'app-exam-attempts',
  imports: [ModuleExamRow],
  templateUrl: './exam-attempts.html',
  styleUrl: './exam-attempts.css',
})
export class ExamAttempts implements OnInit {
  private readonly examAttemptApi = inject(ExamAttemptApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly examAttemptDialog = inject(ExamAttemptDialogService);
  private readonly confirmService = inject(ConfirmService);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly snackBar = inject(MatSnackBar);

  status = signal<LoadStatus>('loading');
  overviews = signal<ModuleExamOverview[]>([]);
  modules = signal<Module[]>([]);
  semesterPlans = signal<SemesterPlan[]>([]);
  grades = signal<number[]>([]);
  selectedFilter = signal<ExamFilter>('ALL');

  readonly filterOptions: { value: ExamFilter; label: string }[] = [
    { value: 'ALL', label: 'Alle Module' },
    { value: 'OPEN', label: 'Offen' },
    { value: 'CRITICAL', label: 'Kritisch' },
    { value: 'PASSED', label: 'Bestanden' },
    { value: 'FAILED', label: 'Endgültig nicht bestanden' },
  ];

  // Erlaubte Versuche pro benotetem Modul, aus den Daten statt fest im Code.
  // null, solange es noch kein benotetes Modul mit Versuch gibt: Dann nennt der Hinweis keine Zahl.
  maxAttempts = computed(() => {
    const limited = this.overviews().find((overview) => getMaxAttempts(overview) !== null);
    return limited ? getMaxAttempts(limited) : null;
  });

  // Namen der Module mit nur noch einem Versuch, fuer die Warnung oben. Leer = keine Warnung.
  criticalModuleNames = computed(() =>
    this.overviews()
      .filter((overview) => overview.critical)
      .map((overview) => overview.moduleName)
      .join(', '),
  );

  // Alle Module aus dem Katalog. Verknuepft ueber die Modulnummer, weil das Backend in der Uebersicht
  // keine moduleId mitliefert.
  entries = computed<ModuleExamEntry[]>(() => {
    const overviewByNumber = new Map(this.overviews().map((o) => [o.moduleNumber, o]));
    return this.modules()
      .map((module) => ({
        module,
        overview: overviewByNumber.get(module.moduleNumber) ?? this.createEmptyOverview(module),
      }))
      .sort(
        (a, b) =>
          this.getSortRank(a.overview) - this.getSortRank(b.overview) ||
          a.module.moduleNumber.localeCompare(b.module.moduleNumber, 'de', { numeric: true }),
      );
  });

  filteredEntries = computed(() =>
    this.entries().filter(({ overview }) => this.matchesFilter(overview, this.selectedFilter())),
  );

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    forkJoin({
      overviews: this.examAttemptApi.getAllExamAttemptsByModule(),
      modules: this.moduleApi.getAllModules(),
      semesterPlans: this.semesterPlanApi.getAllSemesterPlans(),
      grades: this.examAttemptApi.getAllGrades(),
    }).subscribe({
      next: (data) => {
        this.overviews.set(data.overviews);
        this.modules.set(data.modules);
        this.semesterPlans.set(data.semesterPlans);
        this.grades.set(data.grades);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }

  onFilterChange(event: Event): void {
    this.selectedFilter.set((event.target as HTMLSelectElement).value as ExamFilter);
  }

  addAttempt(module: Module): void {
    this.openDialog('Versuch eintragen', module).subscribe((result) =>
      this.createAttempt(module, result),
    );
  }

  editAttempt(module: Module, attempt: ExamAttempt): void {
    this.openDialog(`Versuch ${attempt.attemptNumber} bearbeiten`, module, attempt).subscribe(
      (result) =>
        this.save(
          this.examAttemptApi.updateExamAttempt(attempt.id, result.request),
          'Versuch wurde geändert.',
          'Der Versuch konnte nicht geändert werden.',
        ),
    );
  }

  confirmDeleteAttempt(module: Module, attempt: ExamAttempt): void {
    this.confirmService
      .confirm({
        title: 'Versuch löschen',
        message: `Versuch ${attempt.attemptNumber} von ${module.name} wirklich löschen?`,
        confirmText: 'Löschen',
      })
      .pipe(filter((confirmed) => confirmed))
      .subscribe(() =>
        this.save(
          this.examAttemptApi.deleteExamAttemptById(attempt.id),
          'Versuch wurde gelöscht.',
          'Der Versuch konnte nicht gelöscht werden.',
        ),
      );
  }

  // Liefert nur etwas, wenn gespeichert werden soll (bei Abbruch nichts)
  private openDialog(
    title: string,
    module: Module,
    attempt?: ExamAttempt,
  ): Observable<ExamAttemptDialogResult> {
    return this.examAttemptDialog
      .open({
        title,
        grades: this.grades(),
        module,
        isPlanned: this.findEnrollment(module.id) !== undefined,
        assignableSemesterPlans: this.semesterPlans().filter(
          (plan) => plan.id !== null && fitsCycle(module.cycle, plan.semesterLabel),
        ),
        attempt,
      })
      .pipe(filter((result) => !!result));
  }

  private createAttempt(
    module: Module,
    { semesterPlanId, request }: ExamAttemptDialogResult,
  ): void {
    const successMessage = 'Versuch wurde eingetragen.';
    const errorMessage = 'Der Versuch konnte nicht eingetragen werden.';

    const enrollment = this.findEnrollment(module.id);
    if (enrollment) {
      this.save(
        this.examAttemptApi.createExamAttempt(enrollment.semesterPlanId, enrollment.id, request),
        successMessage,
        errorMessage,
      );
      return;
    }

    if (semesterPlanId === null) return;
    // Erst einplanen, dann den Versuch zu der neuen Belegung eintragen
    let isEnrolled = false;
    this.semesterPlanApi
      .createEnrollment(semesterPlanId, module.id)
      .pipe(
        switchMap((created) => {
          isEnrolled = true;
          return this.examAttemptApi.createExamAttempt(semesterPlanId, created.id, request);
        }),
      )
      .subscribe({
        next: () => this.showSuccessAndReload(successMessage),
        error: (err: HttpErrorResponse) => {
          if (!isEnrolled) {
            this.errorSnackbar.showError(err, errorMessage);
            return;
          }
          this.snackBar.open(
            'Das Modul wurde eingeplant, aber der Versuch konnte nicht eingetragen werden.',
            'Schließen',
            { duration: 5000 },
          );
          this.loadData();
        },
      });
  }

  // Bei einem Fehler wird nichts neu geladen: Der alte Stand bleibt sichtbar
  private save(request$: Observable<unknown>, successMessage: string, errorMessage: string): void {
    request$.subscribe({
      next: () => this.showSuccessAndReload(successMessage),
      error: (err: HttpErrorResponse) => this.errorSnackbar.showError(err, errorMessage),
    });
  }

  private showSuccessAndReload(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
    this.loadData();
  }

  // Stand fuer ein Modul ohne Versuche, das Backend liefert dazu nichts
  private createEmptyOverview(module: Module): ModuleExamOverview {
    return {
      moduleNumber: module.moduleNumber,
      moduleName: module.name,
      gradable: module.gradable,
      usedAttempts: 0,
      remainingAttempts: module.gradable ? this.maxAttempts() : null,
      moduleExamStatus: 'NOCH_NICHT_BESTANDEN',
      critical: false,
      examAttempts: [],
    };
  }

  // Kritische Module zuerst, dann offene mit Versuchen, dann abgeschlossene, zuletzt Module ohne Versuch
  private getSortRank(overview: ModuleExamOverview): number {
    if (overview.critical) return 0;
    if (overview.usedAttempts === 0) return 3;
    return overview.moduleExamStatus === 'NOCH_NICHT_BESTANDEN' ? 1 : 2;
  }

  // Ist ein Modul mehrfach eingeplant (Wiederholung), gehoert ein neuer Versuch zur letzten Belegung
  private findEnrollment(moduleId: number) {
    return this.semesterPlans()
      .flatMap((plan) => plan.modules)
      .filter((enrollment) => enrollment.moduleId === moduleId)
      .at(-1);
  }

  private matchesFilter(overview: ModuleExamOverview, examFilter: ExamFilter): boolean {
    switch (examFilter) {
      case 'ALL':
        return true;
      case 'OPEN': // enthaelt auch kritische Module, sie sind ebenfalls noch offen
        return overview.moduleExamStatus === 'NOCH_NICHT_BESTANDEN';
      case 'CRITICAL':
        return overview.critical;
      case 'PASSED':
        return overview.moduleExamStatus === 'BESTANDEN';
      case 'FAILED':
        return overview.moduleExamStatus === 'ENDGUELTIG_NICHT_BESTANDEN';
    }
  }
}
