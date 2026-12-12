import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, filter, forkJoin, map, of, switchMap } from 'rxjs';
import {
  ExamAttempt,
  ExamAttemptRequest,
  ModuleExamOverview,
  formatGrade,
  getBlockedReason,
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
import { ExamAttemptDialogService } from './exam-attempt-dialog/exam-attempt-dialog';

// Stand eines Moduls als Chip. style ist das Ende der Klasse pi-chip--... aus planit.css
interface StatusChip {
  text: string;
  iconPath: string;
  style: 'success' | 'info' | 'neutral' | 'warning' | 'error';
}

type GradingFilter = 'ALL' | 'GRADED' | 'UNGRADED';

// Stand eines Moduls, bestimmt Chip und Filter. OPEN = noch nicht bestanden, mehr als ein Versuch uebrig
type ExamState = 'NONE' | 'OPEN' | 'CRITICAL' | 'PASSED' | 'FAILED';
type StatusFilter = 'ALL' | ExamState;

// Ein Punkt pro Versuch. open = noch nicht genutzt, locked = nach dem Bestehen nicht mehr noetig (ausgegraut)
interface AttemptDot {
  style: 'passed' | 'failed' | 'open' | 'locked';
  label: string | null; // Note (z. B. "1,3") oder bei unbenoteten Modulen ✓ / ✗, null bei offenen Versuchen
}

// Alles, was eine Modul-Kachel anzeigt
interface ModuleTile {
  module: Module;
  state: ExamState;
  chip: StatusChip;
  dots: AttemptDot[];
  usageText: string; // fuer Screenreader statt der Punkte, z. B. "1 von 4 Versuchen genutzt, Ergebnisse: 5,0"
  attempts: ExamAttempt[];
  isCritical: boolean; // nur noch ein Versuch uebrig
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
  private readonly confirmService = inject(ConfirmService);
  private readonly errorSnackbar = inject(ErrorSnackbar);
  private readonly snackBar = inject(MatSnackBar);

  status = signal<LoadStatus>('loading');
  tiles = signal<ModuleTile[]>([]);
  semesterPlans = signal<SemesterPlan[]>([]);
  grades = signal<number[]>([]);
  // Erlaubte Versuche pro benotetem Modul, aus den Daten statt fest im Code.
  // null, solange es noch kein benotetes Modul mit Versuch gibt: Dann nennt der Banner keine Zahl.
  maxAttempts = signal<number | null>(null);

  search = signal('');
  semesterFilter = signal<number | null>(null); // null = alle Fachsemester
  gradingFilter = signal<GradingFilter>('ALL');
  statusFilter = signal<StatusFilter>('ALL');

  readonly gradingOptions: { value: GradingFilter; label: string }[] = [
    { value: 'ALL', label: 'Alle Prüfungen' },
    { value: 'GRADED', label: 'Benotet' },
    { value: 'UNGRADED', label: 'Unbenotet' },
  ];

  readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Alle Stände' },
    { value: 'NONE', label: 'Noch kein Versuch' },
    { value: 'OPEN', label: 'Noch nicht bestanden' },
    { value: 'CRITICAL', label: 'Kritisch' },
    { value: 'PASSED', label: 'Bestanden' },
    { value: 'FAILED', label: 'Endgültig nicht bestanden' },
  ];

  // Fachsemester zur Auswahl, aus den geladenen Modulen
  semesters = computed(() => {
    const semesters = this.tiles().map((tile) => tile.module.recommendedSemester);
    return [...new Set(semesters)].filter((semester) => !!semester).sort();
  });

  // Namen der Module mit nur noch einem Versuch, fuer die Warnung. Unabhaengig von Suche und Filter.
  criticalModuleNames = computed(() =>
    this.tiles()
      .filter((tile) => tile.isCritical)
      .map((tile) => tile.module.name)
      .join(', '),
  );

  // Suche und alle Filter gelten zusammen. Gesucht wird nach Modulnummer, Name oder Kuerzel (z. B. "RABS").
  filteredTiles = computed(() => {
    const query = this.search().toLowerCase().trim();
    const semester = this.semesterFilter();
    const grading = this.gradingFilter();
    const status = this.statusFilter();
    return this.tiles().filter(
      ({ module, state }) =>
        [module.moduleNumber, module.name, module.shortName].some((text) =>
          text?.toLowerCase().includes(query),
        ) &&
        (semester === null || module.recommendedSemester === semester) &&
        (grading === 'ALL' || module.gradable === (grading === 'GRADED')) &&
        (status === 'ALL' || state === status),
    );
  });

  ngOnInit(): void {
    this.loadModules();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  // "Alle Semester" hat den leeren Wert
  onSemesterFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.semesterFilter.set(value === '' ? null : Number(value));
  }

  onGradingFilterChange(event: Event): void {
    this.gradingFilter.set((event.target as HTMLSelectElement).value as GradingFilter);
  }

  onStatusFilterChange(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as StatusFilter);
  }

  // Laedt alle Module und ihren Stand, dazu Semesterplaene und Noten fuer den Dialog.
  // Das Backend liefert den Stand nur fuer Module mit Versuchen und ohne moduleId,
  // deshalb werden beide ueber die Modulnummer verknuepft.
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
        this.maxAttempts.set(overviews.map(getMaxAttempts).find((max) => max !== null) ?? null);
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
        if (result?.request) this.saveAttempt(module, result.semesterPlanId, result.request);
      });
  }

  // Oeffnet den Dialog mit den vorhandenen Versuchen: Note aendern, Versuch loeschen oder neuen eintragen
  editAttempts({ module, attempts, canAddAttempt }: ModuleTile): void {
    this.examAttemptDialog
      .open({
        title: canAddAttempt ? 'Noch einen Versuch eintragen' : 'Versuche bearbeiten',
        grades: this.grades(),
        module,
        isPlanned: true,
        assignableSemesterPlans: [],
        attempts,
        canAddAttempt,
      })
      .subscribe((result) => {
        if (!result) return;
        const { attempt, request } = result;
        if (attempt && request) this.updateAttempt(attempt, request);
        else if (attempt) this.confirmDeleteAttempt(module, attempt);
        else if (request) this.saveAttempt(module, null, request);
      });
  }

  private updateAttempt(attempt: ExamAttempt, request: ExamAttemptRequest): void {
    this.examAttemptApi.updateExamAttempt(attempt.id, request).subscribe({
      next: () => this.showMessageAndReload('Versuch wurde geändert.'),
      error: (err: HttpErrorResponse) =>
        this.errorSnackbar.showError(err, 'Der Versuch konnte nicht geändert werden.'),
    });
  }

  private confirmDeleteAttempt(module: Module, attempt: ExamAttempt): void {
    this.confirmService
      .confirm({
        title: 'Versuch löschen',
        message: `Versuch ${attempt.attemptNumber} von ${module.name} wirklich löschen?`,
        confirmText: 'Löschen',
      })
      .pipe(
        filter((confirmed) => confirmed),
        switchMap(() => this.examAttemptApi.deleteExamAttemptById(attempt.id)),
      )
      .subscribe({
        next: () => this.showMessageAndReload('Versuch wurde gelöscht.'),
        error: (err: HttpErrorResponse) =>
          this.errorSnackbar.showError(err, 'Der Versuch konnte nicht gelöscht werden.'),
      });
  }

  private saveAttempt(module: Module, newPlanId: number | null, request: ExamAttemptRequest): void {
    const enrollment = this.findEnrollment(module.id);
    if (enrollment) {
      this.examAttemptApi
        .createExamAttempt(enrollment.semesterPlanId, enrollment.id, request)
        .subscribe({
          next: () => this.showMessageAndReload('Versuch wurde eingetragen.'),
          error: (err: HttpErrorResponse) => this.showSaveError(err),
        });
    } else {
      this.enrollAndSaveAttempt(module, newPlanId, request);
    }
  }

  // Modul ist noch nicht eingeplant: erst einplanen, dann den Versuch zur neuen Belegung eintragen.
  // newPlanId null = es gibt noch kein passendes Semester, dann wird es vorher angelegt.
  private enrollAndSaveAttempt(
    module: Module,
    newPlanId: number | null,
    request: ExamAttemptRequest,
  ): void {
    let isEnrolled = false;
    const planId$ = newPlanId === null ? this.createSuitablePlan(module) : of(newPlanId);
    planId$
      .pipe(
        switchMap((planId) =>
          this.semesterPlanApi.createEnrollment(planId, module.id).pipe(
            switchMap((enrollment) => {
              isEnrolled = true;
              return this.examAttemptApi.createExamAttempt(planId, enrollment.id, request);
            }),
          ),
        ),
      )
      .subscribe({
        next: () => this.showMessageAndReload('Modul wurde eingeplant und Versuch eingetragen.'),
        error: (err: HttpErrorResponse) => {
          if (isEnrolled) {
            this.showMessageAndReload(
              'Das Modul wurde eingeplant, aber der Versuch konnte nicht eingetragen werden.',
            );
            return;
          }
          this.showSaveError(err);
          this.loadModules(); // vielleicht wurde schon ein Semester angelegt
        },
      });
  }

  // Legt das naechste Semester an, in dem das Modul angeboten wird, und liefert die id des Plans.
  // Das Backend legt immer das naechste Semester an. WiSe und SoSe wechseln sich ab:
  // Passt das erste nicht zum Turnus, passt das zweite.
  private createSuitablePlan(module: Module): Observable<number> {
    return this.semesterPlanApi.createSemesterPlan().pipe(
      switchMap((plan) =>
        fitsCycle(module.cycle, plan.semesterLabel)
          ? of(plan)
          : this.semesterPlanApi.createSemesterPlan(),
      ),
      map((plan) => plan.id!), // ein angelegter Plan hat immer eine id
    );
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
    const state = this.getState(overview);
    return {
      module,
      state,
      chip: this.createChip(state, overview),
      dots: this.createDots(module, overview),
      usageText: this.createUsageText(module, overview),
      attempts: overview?.examAttempts ?? [],
      isCritical: overview?.critical ?? false,
      canAddAttempt: !overview || getBlockedReason(overview) === null,
    };
  }

  // Erst ein Punkt pro Versuch, dann einer pro uebrigem Versuch. Unbenotete Module haben keine Grenze,
  // dort gibt es nur Punkte fuer die genutzten Versuche.
  private createDots(module: Module, overview?: ModuleExamOverview): AttemptDot[] {
    if (!overview) {
      const max = module.gradable ? (this.maxAttempts() ?? 0) : 0;
      return Array<AttemptDot>(max).fill({ style: 'open', label: null });
    }
    const used = overview.examAttempts.map(({ passed, grade }): AttemptDot => ({
      style: passed ? 'passed' : 'failed',
      label: grade === null ? (passed ? '✓' : '✗') : formatGrade(grade),
    }));
    const unused: AttemptDot = {
      style: overview.moduleExamStatus === 'BESTANDEN' ? 'locked' : 'open',
      label: null,
    };
    return [...used, ...Array<AttemptDot>(overview.remainingAttempts ?? 0).fill(unused)];
  }

  private createUsageText(module: Module, overview?: ModuleExamOverview): string {
    const used = overview?.usedAttempts ?? 0;
    const max = overview ? getMaxAttempts(overview) : module.gradable ? this.maxAttempts() : null;
    const attempts = used === 1 ? 'Versuch' : 'Versuche';
    const usage =
      max === null ? `${used} ${attempts} genutzt` : `${used} von ${max} Versuchen genutzt`;
    // Note oder bei unbenoteten Modulen das Ergebnis in Worten
    const results = (overview?.examAttempts ?? []).map(({ grade, passed }) =>
      grade === null ? (passed ? 'bestanden' : 'nicht bestanden') : formatGrade(grade),
    );
    return results.length > 0 ? `${usage}, Ergebnisse: ${results.join(' und ')}` : usage;
  }

  // Ohne overview gibt es fuer das Modul noch keinen Versuch
  private getState(overview?: ModuleExamOverview): ExamState {
    if (!overview) return 'NONE';
    if (overview.moduleExamStatus === 'BESTANDEN') return 'PASSED';
    if (overview.moduleExamStatus === 'ENDGUELTIG_NICHT_BESTANDEN') return 'FAILED';
    return overview.critical ? 'CRITICAL' : 'OPEN';
  }

  private createChip(state: ExamState, overview?: ModuleExamOverview): StatusChip {
    if (state === 'NONE') {
      return { text: 'Noch kein Versuch', iconPath: CLOCK_ICON, style: 'neutral' };
    }
    if (state === 'PASSED') {
      return { text: 'Bestanden', iconPath: CHECK_ICON, style: 'success' };
    }
    if (state === 'FAILED') {
      return { text: 'Endgültig nicht bestanden', iconPath: CROSS_ICON, style: 'error' };
    }
    if (state === 'CRITICAL') {
      return { text: 'Kritisch – letzter Versuch', iconPath: WARNING_ICON, style: 'warning' };
    }
    // Unbenotete Module haben keine Begrenzung (remainingAttempts ist null)
    const text =
      overview?.remainingAttempts == null
        ? 'Noch nicht bestanden'
        : `Noch ${overview.remainingAttempts} Versuche`;
    return { text, iconPath: CLOCK_ICON, style: 'info' };
  }
}
