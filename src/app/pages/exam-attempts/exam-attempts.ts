import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, filter, forkJoin, map, of, switchMap } from 'rxjs';
import {
  ExamAttempt,
  ExamAttemptRequest,
  ModuleExamOverview,
  formatGrade,
  getMaxAttempts,
  getResultLabel,
} from '../../models/exam-attempt';
import { LoadStatus } from '../../models/load-status';
import { Module, fitsCycle, matchesSearch } from '../../models/module';
import { SemesterPlan, getSemesterLabelByDate } from '../../models/semester-plan';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleApi } from '../../services/module-api';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { ConfirmService } from '../../shared/confirm-dialog/confirm-dialog';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { PageBanner } from '../../shared/page-banner/page-banner';
import {
  ExamAttemptDialogData,
  ExamAttemptDialogService,
  SemesterChoice,
} from './exam-attempt-dialog/exam-attempt-dialog';

// Erlaubte Versuche, solange es noch keinen Versuch bei einem benoteten Modul gibt.
// Gleicher Wert wie MAX_ATTEMPTS im Backend (ExamAttemptService).
const DEFAULT_MAX_ATTEMPTS = 4;

// Stand eines Moduls als Chip. icon ist der Name aus Material Symbols, style das Ende der Klasse chip-...
interface StatusChip {
  text: string;
  icon: string;
  style: 'success' | 'info' | 'neutral' | 'warning' | 'error';
}

type Grading = 'GRADED' | 'UNGRADED';

// Stand eines Moduls, bestimmt Chip und Filter. OPEN = noch nicht bestanden, mehr als ein Versuch uebrig
type ExamState = 'NONE' | 'OPEN' | 'CRITICAL' | 'PASSED' | 'FAILED';
// Weniger Filter als Staende: Offen fasst alles noch nicht Bestandene zusammen (auch kritisch und ohne Versuch),
// endgueltig nicht bestanden gibt es nur unter Alle
type StatusFilter = 'ALL' | 'PASSED' | 'OPEN' | 'CRITICAL';
const STATES_BY_FILTER: Record<Exclude<StatusFilter, 'ALL'>, ExamState[]> = {
  PASSED: ['PASSED'],
  OPEN: ['NONE', 'OPEN', 'CRITICAL'],
  CRITICAL: ['CRITICAL'],
};

// Ein Punkt pro Versuch. open = noch nicht genutzt, locked = nach dem Bestehen nicht mehr noetig (ausgegraut)
interface AttemptDot {
  style: 'passed' | 'failed' | 'open' | 'locked';
  label: string | null; // Note (z. B. "1,3") oder bei unbenoteten Modulen ✓ / ✗, null bei offenen Versuchen
}

// Alles, was eine Modul-Kachel anzeigt
interface ModuleTile {
  module: Module;
  displayName: string; // Modulname, der nach "/" umbrechen darf
  state: ExamState;
  chip: StatusChip;
  dots: AttemptDot[];
  usageText: string; // fuer Screenreader statt der Punkte, z. B. "1 von 4 Versuchen genutzt, Ergebnisse: 5,0"
  attempts: ExamAttempt[];
  canAddAttempt: boolean; // false, wenn bestanden oder alle Versuche verbraucht
}

// Seite Pruefungsversuche: oben der Banner, darunter alle Module als gleich aufgebaute Kacheln
@Component({
  selector: 'app-exam-attempts',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    PageBanner,
  ],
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
  // Erlaubte Versuche pro benotetem Modul, aus den vorhandenen Versuchen berechnet
  maxAttempts = signal(DEFAULT_MAX_ATTEMPTS);
  attemptsInfo = computed(
    () =>
      `Pro benotetem Modul hast du höchstens ${this.maxAttempts()} Versuche. Beim letzten Versuch warnen wir dich. Unbenotete Module haben keine Begrenzung.`,
  );

  search = signal('');
  semesterFilter = signal<number | 'ALL'>('ALL'); // id des Semesterplans
  gradingFilter = signal<Grading[]>(['GRADED', 'UNGRADED']); // eins oder beides
  statusFilter = signal<StatusFilter>('ALL');

  readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Alle' },
    { value: 'PASSED', label: 'Bestanden' },
    { value: 'OPEN', label: 'Offen' },
    { value: 'CRITICAL', label: 'Kritisch' },
  ];

  // Text im geschlossenen Statusfilter: ohne Auswahl "Status" statt "Alle", damit klar ist, was gefiltert wird
  statusTriggerLabel = computed(() =>
    this.statusFilter() === 'ALL'
      ? 'Status'
      : this.statusOptions.find((option) => option.value === this.statusFilter())!.label,
  );

  // Eigene Semester zur Auswahl. Plaene ohne id sind Luecken, dort ist nichts eingeplant.
  semesterOptions = computed(() => {
    const currentSemesterLabel = getSemesterLabelByDate(new Date());
    return this.semesterPlans()
      .filter((plan) => plan.id !== null)
      .map(({ id, semesterLabel }) => ({
        value: id,
        label:
          semesterLabel === currentSemesterLabel ? `${semesterLabel} (aktuell)` : semesterLabel,
      }));
  });

  // Gewaehlter Plan im Filter, undefined = alle Semester
  selectedPlan = computed(() =>
    this.semesterPlans().find((plan) => plan.id === this.semesterFilter()),
  );

  hasActiveFilter = computed(
    () =>
      this.search() !== '' ||
      this.semesterFilter() !== 'ALL' ||
      this.gradingFilter().length < 2 ||
      this.statusFilter() !== 'ALL',
  );

  // Namen der Module mit nur noch einem Versuch, fuer die Warnung. Unabhaengig von Suche und Filter.
  criticalModuleNames = computed(() =>
    this.tiles()
      .filter((tile) => tile.state === 'CRITICAL')
      .map((tile) => tile.module.name)
      .join(', '),
  );

  // Suche und alle Filter gelten zusammen. Wie gesucht wird, steht bei matchesSearch (models/module.ts).
  // Sind benotet und unbenotet beide an oder beide aus, werden alle Module gezeigt.
  filteredTiles = computed(() => {
    const query = this.search();
    const plan = this.selectedPlan();
    const grading = this.gradingFilter();
    const status = this.statusFilter();
    return this.tiles().filter(
      ({ module, state }) =>
        matchesSearch(module, query) &&
        (!plan || plan.modules.some(({ moduleId }) => moduleId === module.id)) &&
        (grading.length !== 1 || module.gradable === (grading[0] === 'GRADED')) &&
        (status === 'ALL' || STATES_BY_FILTER[status].includes(state)),
    );
  });

  ngOnInit(): void {
    this.loadModules();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  resetFilters(): void {
    this.search.set('');
    this.semesterFilter.set('ALL');
    this.gradingFilter.set(['GRADED', 'UNGRADED']);
    this.statusFilter.set('ALL');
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
        this.maxAttempts.set(
          overviews.map(getMaxAttempts).find((max) => max !== null) ?? DEFAULT_MAX_ATTEMPTS,
        );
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

  // Oeffnet den Dialog fuer den ersten Versuch. In gesperrte Semester laesst das Backend nichts mehr einplanen.
  addAttempt(module: Module): void {
    this.openDialog({
      title: 'Versuch eintragen',
      grades: this.grades(),
      module,
      isPlanned: this.findEnrollment(module.id) !== undefined,
      assignableSemesterPlans: this.semesterPlans().filter(
        (plan) => plan.id !== null && !plan.locked && fitsCycle(module.cycle, plan.semesterLabel),
      ),
    });
  }

  // Oeffnet den Dialog mit den vorhandenen Versuchen: Note aendern, Versuch loeschen oder neuen eintragen
  editAttempts({ module, attempts, canAddAttempt }: ModuleTile): void {
    this.openDialog({
      title: canAddAttempt ? 'Noch einen Versuch eintragen' : 'Versuche bearbeiten',
      grades: this.grades(),
      module,
      isPlanned: true,
      assignableSemesterPlans: [],
      attempts,
      canAddAttempt,
      semesterPlans: this.semesterPlans(),
    });
  }

  // Bei Abbruch liefert der Dialog kein Ergebnis, dann passiert nichts
  private openDialog(data: ExamAttemptDialogData): void {
    this.examAttemptDialog.open(data).subscribe((result) => {
      switch (result?.action) {
        case 'create':
          return this.saveAttempt(data.module, result.semester, result.request);
        case 'update':
          return this.updateAttempt(result.attempt, result.request);
        case 'delete':
          return this.confirmDeleteAttempt(data.module, result.attempt);
      }
    });
  }

  private updateAttempt(attempt: ExamAttempt, request: ExamAttemptRequest): void {
    this.examAttemptApi.updateExamAttempt(attempt.id, request).subscribe({
      next: () => this.showMessageAndReload('Der Versuch wurde geändert.'),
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
        next: () => this.showMessageAndReload('Der Versuch wurde gelöscht.'),
        error: (err: HttpErrorResponse) =>
          this.errorSnackbar.showError(err, 'Der Versuch konnte nicht gelöscht werden.'),
      });
  }

  private saveAttempt(module: Module, semester: SemesterChoice, request: ExamAttemptRequest): void {
    if (semester === 'ALREADY_PLANNED') {
      const enrollment = this.findEnrollment(module.id)!; // eingeplant, also gibt es eine Belegung
      this.examAttemptApi
        .createExamAttempt(enrollment.semesterPlanId, enrollment.id, request)
        .subscribe({
          next: () => this.showMessageAndReload('Der Versuch wurde eingetragen.'),
          error: (err: HttpErrorResponse) => this.showSaveError(err),
        });
    } else {
      this.enrollAndSaveAttempt(module, semester, request);
    }
  }

  // Modul ist noch nicht eingeplant: erst einplanen, dann den Versuch zur neuen Belegung eintragen.
  // Gibt es noch kein passendes Semester, wird es vorher angelegt.
  private enrollAndSaveAttempt(
    module: Module,
    semester: number | 'CREATE_SEMESTER',
    request: ExamAttemptRequest,
  ): void {
    let isEnrolled = false;
    const planId$ = semester === 'CREATE_SEMESTER' ? this.createSuitablePlan(module) : of(semester);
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
        next: () =>
          this.showMessageAndReload('Das Modul wurde eingeplant und der Versuch eingetragen.'),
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
      displayName: module.name.replaceAll('/', '/\u200B'), // unsichtbare Stelle zum Umbrechen
      state,
      chip: this.createChip(state, overview),
      dots: this.createDots(module, overview),
      usageText: this.createUsageText(module, overview),
      attempts: overview?.examAttempts ?? [],
      canAddAttempt: !overview || overview.moduleExamStatus === 'NOCH_NICHT_BESTANDEN',
    };
  }

  // Erst ein Punkt pro Versuch, dann einer pro uebrigem Versuch. Unbenotete Module haben keine Grenze,
  // dort gibt es nur Punkte fuer die genutzten Versuche, und zwar fuer die letzten (so viele wie bei benoteten),
  // damit die Kachel nicht beliebig breit wird. Der Screenreader-Text nennt trotzdem alle Ergebnisse.
  private createDots(module: Module, overview?: ModuleExamOverview): AttemptDot[] {
    if (!overview) {
      const max = module.gradable ? this.maxAttempts() : 0;
      return Array<AttemptDot>(max).fill({ style: 'open', label: null });
    }
    const used = overview.examAttempts.slice(-this.maxAttempts()).map(({ passed, grade }): AttemptDot => ({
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
    const results = (overview?.examAttempts ?? []).map(getResultLabel);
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
      return { text: 'Noch kein Versuch', icon: 'schedule', style: 'neutral' };
    }
    if (state === 'PASSED') {
      return { text: 'Bestanden', icon: 'check', style: 'success' };
    }
    if (state === 'FAILED') {
      return { text: 'Endgültig nicht bestanden', icon: 'close', style: 'error' };
    }
    if (state === 'CRITICAL') {
      return { text: 'Kritisch – letzter Versuch', icon: 'warning', style: 'warning' };
    }
    // Unbenotete Module haben keine Begrenzung (remainingAttempts ist null)
    const text =
      overview?.remainingAttempts == null
        ? 'Noch nicht bestanden'
        : `Noch ${overview.remainingAttempts} Versuche`;
    return { text, icon: 'schedule', style: 'info' };
  }
}
