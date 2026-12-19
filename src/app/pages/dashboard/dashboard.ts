import { Component, OnInit } from '@angular/core';
import { signal, inject } from '@angular/core';
import { computed } from '@angular/core';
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
  private readonly userApi = inject(UserApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly examAttemptApi = inject(ExamAttemptApi);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly semesterPlanTypeStorage = inject(SemesterPlanTypeStorage);

  name = signal<string>('');
  modules = signal<Module[]>([]);
  overviews = signal<ModuleExamOverview[]>([]);
  semesterPlans = signal<SemesterPlan[]>([]);

  status = signal<LoadStatus>('loading');
  statsStatus = signal<LoadStatus>('loading');

  completedModules = computed(() => countCompletedModules(this.overviews()));
  earnedEcts = computed(() => calculateEarnedEcts(this.overviews(), this.modules()));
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

  ngOnInit() {
    this.userApi.getCurrentUser().subscribe({
      next: (user) => {
        this.name.set(user.username);
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });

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
