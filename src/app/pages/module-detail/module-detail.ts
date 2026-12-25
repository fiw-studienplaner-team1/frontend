import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ModuleApi } from '../../services/module-api';
import { LoadStatus } from '../../models/load-status';
import { HttpErrorResponse } from '@angular/common/http';
import { Module, ModuleDescription, MODULE_TYPE_LABEL, CYCLE_LABEL, MODULE_FORM_LABEL, getModuleSlug } from '../../models/module';
import { ModulePrerequisites } from './module-prerequisites/module-prerequisites';
import { MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatCardSubtitle } from '@angular/material/card';
import { SemesterPlanApi } from '../../services/semester-plan-api';
import { SemesterPlan } from '../../models/semester-plan';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { EnrollButton } from '../../shared/enroll-button/enroll-button';
import { BackButton } from '../../shared/back-button/back-button';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  selector: 'app-module-detail',
  templateUrl: './module-detail.html',
  styleUrl: './module-detail.css',
  imports: [ModulePrerequisites, MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatCardSubtitle, EnrollButton, BackButton, RouterLink, MatButtonModule, MatChipsModule]
})
export class ModuleDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly moduleApi = inject(ModuleApi);
  private readonly semesterPlanApi = inject(SemesterPlanApi);
  private readonly examAttemptApi = inject(ExamAttemptApi);
  private readonly destroyRef = inject(DestroyRef);

  semesterPlans = signal<SemesterPlan[]>([]);
  status = signal<LoadStatus | 'not-found'>('loading');
  module = signal<Module | null>(null);
  moduleDescription = signal<ModuleDescription | null>(null);
  examOverviews = signal<ModuleExamOverview[]>([]);

  // Fuer den EnrollButton: Ein bestandenes Modul zeigt "Bestanden" statt "Einplanen"
  isPassed = computed(() =>
    this.examOverviews().some((o) => o.moduleNumber === this.module()?.moduleNumber && o.moduleExamStatus === 'BESTANDEN'));

  readonly typeLabel = MODULE_TYPE_LABEL;
  readonly cycleLabel = CYCLE_LABEL;
  readonly formLabel = MODULE_FORM_LABEL;

  // Reihenfolge und Ueberschriften der Beschreibungsbereiche auf der Detailseite
  private readonly descriptionSectionTitles: { key: keyof ModuleDescription; title: string }[] = [
    { key: 'learningContent', title: 'Lerninhalte' },
    { key: 'tools', title: 'Werkzeuge' },
    { key: 'practicalSkills', title: 'Praxis' },
    { key: 'methodologicalCompetence', title: 'Methodenkompetenz' },
  ];

  // Nur Bereiche mit mindestens einem Eintrag, leere Bereiche werden ausgeblendet
  descriptionSections = computed(() => {
    const description = this.moduleDescription();
    if (description === null) {
      return [];
    }
    return this.descriptionSectionTitles
      .map((section) => ({ title: section.title, items: description[section.key] }))
      .filter((section) => section.items.length > 0);
  });

  ngOnInit(): void {
    // TODO: StuPO-ID in die URL aufnehmen, sobald es das Feld gibt (Modulnummer ist nur zusammen mit der StuPO eindeutig).
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = Number(params.get('id'));
        const slug = params.get('slug');
        const current = this.module();
        if (current !== null && current.id === id) {
          // Gleiches Modul, nur der lesbare Teil der URL hat sich geaendert: nicht neu laden
          this.correctUrl(current, slug);
        } else {
          this.loadModule(id, slug);
        }
      });
    this.loadSemesterPlans();
    this.loadExamOverviews();
  }

  // Bei einem Fehler bleibt die Liste leer: Dann zeigt der Button wie bisher "Einplanen" bzw. "Eingeplant in ..."
  private loadExamOverviews(): void {
    this.examAttemptApi.getAllExamAttemptsByModule().subscribe({
      next: (data) => this.examOverviews.set(data),
      error: () => {},
    });
  }

  private loadModule(id: number, slug: string | null): void {
    // Ungueltige IDs (z. B. /module/abc ergibt NaN) gar nicht erst anfragen
    if (!Number.isInteger(id) || id <= 0) {
      this.status.set('not-found');
      return;
    }
    // Nur beim ersten Laden den Ladehinweis zeigen. Beim Wechsel zu einem anderen Modul bleibt die Seite stehen,
    // damit die Voraussetzungs-Grafik nicht neu aufgebaut wird und nicht alle Module und Kanten neu laedt.
    if (this.module() === null) {
      this.status.set('loading');
    }
    this.moduleApi.getModuleWithDetails(id).subscribe({
      next: (loaded) => {
        this.module.set(loaded.module);
        this.moduleDescription.set(loaded.moduleDescription);
        this.status.set('ok');
        this.correctUrl(loaded.module, slug);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          this.status.set('not-found');
        } else {
          this.status.set('error');
        }
      },
    });
  }

  // Fehlt der lesbare Teil der URL oder stimmt er nicht, wird er ersetzt.
  // replaceUrl: Die falsche URL wird im Browser-Verlauf ueberschrieben, damit "Zurueck" nicht darauf springt.
  private correctUrl(module: Module, slug: string | null): void {
    const correctSlug = getModuleSlug(module);
    if (slug !== correctSlug) {
      this.router.navigate(['/module', module.id, correctSlug], { replaceUrl: true });
    }
  }

  // Wird auch von der HTML-Datei aufgerufen (nach dem Einplanen ueber den EnrollButton), deshalb nicht mehr private, sondern protected
  // TODO: Methoden, die nur die eigene HTML-Datei nutzt, einheitlich auf protected umstellen. Betrifft auch andere Seiten, z. B. den Modulplaner.
  protected loadSemesterPlans(): void {
    this.semesterPlanApi.getAllSemesterPlans().subscribe({
      next: (data) => {
        this.semesterPlans.set(data);
      },
    });
}

  getWorkloadPerSemester(ects: number): number {
    return this.moduleApi.getWorkloadPerSemester(ects);
  }

  getWorkloadPerWeek(ects: number): number {
    return this.moduleApi.getWorkloadPerWeek(ects);
  }
}
