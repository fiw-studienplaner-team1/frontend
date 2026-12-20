import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  buildSemesterProgress,
  calculateEarnedEcts,
  calculateGradeAverage,
  countCompletedModules,
} from '../../models/study-progress';
import { LoadStatus } from '../../models/load-status';
import { PlanSemesterButton } from './plan-semester-button/plan-semester-button';
import { WelcomeBanner } from './welcome-banner/welcome-banner';
import { UserApi } from '../../services/user-api';
import { ModuleApi } from '../../services/module-api';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { Module } from '../../models/module';
import { forkJoin } from 'rxjs';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { SemesterPlanTypeStorage } from '../../services/semester-plan-type-storage';
import { getSemesterLabelByDate, SemesterPlan } from '../../models/semester-plan';
import { CompletedModulesCard } from './completed-modules-card/completed-modules-card';
import { EctsCard } from './ects-card/ects-card';
import { GradeAverageCard } from './grade-average-card/grade-average-card';
import { SemesterProgressCard } from './semester-progress-card/semester-progress-card';

// Startseite (/home): Begruessung, Semester-Leiste und Kacheln zum Studienstand.
// Die Seite laedt alle Daten vom Backend, rechnet daraus mit den Funktionen aus models/study-progress.ts
// und gibt die Ergebnisse per Input an die Unterkomponenten weiter. Die Unterkomponenten zeigen nur an.
// Bisher nur die Ansicht fuer Studierende (keine rollenabhaengige Logik).
@Component({
  imports: [
    WelcomeBanner,
    SemesterProgressCard,
    GradeAverageCard,
    EctsCard,
    CompletedModulesCard,
    PlanSemesterButton,
  ],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  // Backend-Aufrufe: GET /users/me, /modules, /exam-attempts/by-module und /semesterplans
  private readonly userApi = inject(UserApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly examAttemptApi = inject(ExamAttemptApi);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  // Plan-Typ (Urlaub usw.) aus dem localStorage, bis das Backend ihn speichert (Issue 207)
  private readonly semesterPlanTypeStorage = inject(SemesterPlanTypeStorage);

  // ---------- Geladene Daten (Signals, damit sich die Ansicht ohne zone.js aktualisiert) ----------

  // Benutzername fuer "Hallo ...!" (UserResponseDTO.username), leer bis GET /users/me geantwortet hat
  name = signal<string>('');
  // Modulkatalog (GET /modules), gebraucht fuer die ECTS der bestandenen Module
  modules = signal<Module[]>([]);
  // Pruefungsstand je Modul (GET /exam-attempts/by-module): Status und Versuche mit Noten
  overviews = signal<ModuleExamOverview[]>([]);
  // Alle Semesterplaene in zeitlicher Reihenfolge, inklusive Luecken (GET /semesterplans)
  semesterPlans = signal<SemesterPlan[]>([]);

  // Ladezustand der Begruessung (GET /users/me)
  status = signal<LoadStatus>('loading');
  // Ladezustand von Semester-Leiste und Kacheln (alle drei Aufrufe im forkJoin zusammen)
  // TODO: statsStatus im Template nutzen: waehrend des Ladens nicht "0" bzw. "–" zeigen, bei 'error' einen Hinweis
  //  (wie auf den anderen Seiten, z. B. ErrorSnackbar). Bisher sieht man bei einem Fehler nur leere Kacheln.
  statsStatus = signal<LoadStatus>('loading');

  // ---------- Berechnete Werte (computed: rechnen neu, sobald sich die geladenen Daten aendern) ----------

  // Kachel "Abgeschlossen": Anzahl der bestandenen Module
  completedModules = computed(() => countCompletedModules(this.overviews()));
  // Kachel "ECTS-Punkte": Summe der ECTS aller bestandenen Module
  earnedEcts = computed(() => calculateEarnedEcts(this.overviews(), this.modules()));
  // Kachel "Notendurchschnitt": einfacher Schnitt der bestandenen Noten, null ohne Note
  gradeAverage = computed(() => calculateGradeAverage(this.overviews()));

  // Nur Plaene, die als Fachsemester zaehlen: keine Luecken (id null) und keine Urlaubssemester.
  // Der Typ kommt wie im Modulplaner aus dem localStorage (TODO Issue 207: dann plan.semesterPlanType vom Backend).
  countedSemesterPlans = computed(() =>
    this.semesterPlans().filter(
      (plan) =>
        plan.id !== null && this.semesterPlanTypeStorage.getSemesterPlanType(plan.id) !== 'URLAUB',
    ),
  );

  // Semester-Leiste; das aktuelle Semester wird wie im Banner aus dem heutigen Datum bestimmt
  semesterProgress = computed(() =>
    buildSemesterProgress(this.countedSemesterPlans(), getSemesterLabelByDate(new Date())),
  );

  // Beim Oeffnen der Seite alles laden
  ngOnInit() {
    // Name fuer die Begruessung. Eigener Aufruf, damit "Hallo Lea!" nicht auf die anderen Daten warten muss
    // und bei einem Fehler dort trotzdem erscheint.
    this.userApi.getCurrentUser().subscribe({
      next: (user) => {
        this.name.set(user.username);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });

    // Daten fuer Semester-Leiste und Kacheln. forkJoin startet alle drei Aufrufe gleichzeitig und meldet sich
    // erst, wenn alle geantwortet haben; schlaegt einer fehl, landet alles im error-Zweig.
    forkJoin({
      modules: this.moduleApi.getAllModules(),
      overviews: this.examAttemptApi.getAllExamAttemptsByModule(),
      semesterPlans: this.semesterPlanApi.getAllSemesterPlans(),
    }).subscribe({
      next: ({ modules, overviews, semesterPlans }) => {
        this.modules.set(modules);
        this.overviews.set(overviews);
        this.semesterPlans.set(semesterPlans);
        this.statsStatus.set('ok');
      },
      error: () => this.statsStatus.set('error'),
    });
  }
}
