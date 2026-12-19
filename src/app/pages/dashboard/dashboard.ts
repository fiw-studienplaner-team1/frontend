import { Component, OnInit } from '@angular/core';
import { signal, inject } from '@angular/core';
import { computed } from '@angular/core';
import {
  calculateEarnedEcts,
  calculateGradeAverage,
  countCompletedModules,
  SemesterProgressItem,
} from '../../models/study-progress';
import { SemesterProgressStatus } from '../../models/study-progress';
import { SEMESTER_PROGRESS_STATUS_LABEL } from '../../models/study-progress';
import { LoadStatus } from '../../models/load-status';
import { PlanSemesterButton } from './plan-semester-button/plan-semester-button';
import { WelcomeBanner } from './welcome-banner/welcome-banner';
import { UserApi } from '../../services/user-api';
import { ModuleApi } from '../../services/module-api';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { Module } from '../../models/module';
import { forkJoin } from 'rxjs';
import { CompletedModulesCard } from './completed-modules-card/completed-modules-card';
import { EctsCard } from './ects-card/ects-card';
import { GradeAverageCard } from './grade-average-card/grade-average-card';
import { SemesterProgressCard } from './semester-progress-card/semester-progress-card';

@Component({
  imports: [WelcomeBanner, GradeAverageCard, EctsCard, CompletedModulesCard, PlanSemesterButton],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly userApi = inject(UserApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly examAttemptApi = inject(ExamAttemptApi);

  name = signal<string>('');
  modules = signal<Module[]>([]);
  overviews = signal<ModuleExamOverview[]>([]);

  status = signal<LoadStatus>('loading');
  statsStatus = signal<LoadStatus>('loading');

  completedModules = computed(() => countCompletedModules(this.overviews()));
  earnedEcts = computed(() => calculateEarnedEcts(this.overviews(), this.modules()));
  gradeAverage = computed(() => calculateGradeAverage(this.overviews()));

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
    }).subscribe({
      next: ({ modules, overviews }) => {
        this.modules.set(modules);
        this.overviews.set(overviews);
        this.statsStatus.set('ok');
      },
      error: () => this.statsStatus.set('error'),
    });
  }
}
