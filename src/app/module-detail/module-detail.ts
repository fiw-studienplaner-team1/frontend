import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ModulApi } from '../services/modul-api';
import { HttpErrorResponse } from '@angular/common/http';
import { Module, ModuleDescription, MODULE_TYPE_LABEL, CYCLE_LABEL, MODULE_FORM_LABEL } from '../models/module';
import { ModulePrerequisites } from './module-prerequisites/module-prerequisites';
import { MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatCardSubtitle } from '@angular/material/card';
import { SemesterplanApi } from '../services/semesterplan-api';
import { Semesterplan } from '../models/semesterplan';
import { EnrollButton } from '../enroll-button/enroll-button';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  selector: 'app-module-detail',
  templateUrl: './module-detail.html',
  styleUrl: './module-detail.css',
  imports: [ModulePrerequisites, MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatCardSubtitle, EnrollButton, RouterLink, MatButtonModule, MatChipsModule]
})
export class ModuleDetail implements OnInit {
  private route = inject(ActivatedRoute);
  private moduleApi = inject(ModulApi);
  private api = inject(SemesterplanApi);
  private destroyRef = inject(DestroyRef);

  semesterPlans = signal<Semesterplan[]>([]);
  status = signal<'loading' | 'error' | 'not-found' | 'ok'>('loading');
  module = signal<Module | null>(null);
  moduleDescription = signal<ModuleDescription | null>(null);

  readonly typeLabel = MODULE_TYPE_LABEL;
  readonly cycleLabel = CYCLE_LABEL;
  readonly formLabel = MODULE_FORM_LABEL;

  // Reihenfolge und Ueberschriften der Beschreibungsbereiche auf der Detailseite
  private readonly descriptionSectionTitles: { key: keyof ModuleDescription; title: string }[] = [
    { key: 'learningContent', title: 'Lerninhalte' },
    { key: 'tools', title: 'Werkzeuge' },
    { key: 'practice', title: 'Praxis' },
    { key: 'methodCompetence', title: 'Methodenkompetenz' },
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
    // TODO: URL anpassen, sobald es die Felder gibt: StuPO-ID, Modulkuerzel und Modul-ID statt nur der Modul-ID.
    // Dabei auch ungueltige Werte abfangen (z. B. /module/abc -> Number() ergibt NaN -> Request auf /modules/NaN).
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.loadModule(Number(params.get('id')));
      });
    this.loadSemesterPlans();
  }

  private loadModule(id: number): void {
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

  private loadSemesterPlans(): void {
    this.api.getSemesterplan().subscribe({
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
