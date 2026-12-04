import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatMenuModule } from '@angular/material/menu';
import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { CYCLE_SHORT_LABEL, Module, getModuleSlug } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';
import { LoadStatus } from '../../../models/load-status';

// Modulkatalog im Modulplaner: alle Module mit Suche. Module lassen sich per Drag-and-Drop
// in ein Semester ziehen oder ueber "Einplanen" einplanen.
// Zeigt nur an: Das Einplanen selbst (Backend-Aufruf, Neuladen) macht der Modulplaner (Output enroll).
@Component({
  selector: 'app-module-catalog',
  imports: [MatCardModule, MatButtonModule, MatListModule, MatInputModule, MatFormFieldModule, MatMenuModule, RouterLink,
    CdkDrag, CdkDropList],
  templateUrl: './module-catalog.html',
  styleUrl: './module-catalog.css',
})
export class ModuleCatalog {
  modules = input.required<Module[]>();
  status = input.required<LoadStatus>();
  // Eingeplante Module mit ihrem Semesterplan: werden ausgegraut und zeigen "eingeplant in ..."
  enrollmentByModuleId = input.required<ReadonlyMap<number, { plan: SemesterPlan }>>();
  // Semesterplaene, in die man ueber "Einplanen" einplanen kann (ohne Luecken)
  assignableSemesterPlans = input.required<SemesterPlan[]>();

  enroll = output<{ module: Module; plan: SemesterPlan }>();

  search = signal<string>('');

  // Kurzform des Turnus ("WiSe" / "SoSe")
  readonly cycleShortLabel = CYCLE_SHORT_LABEL;

  // Modulkatalog nach Modulnummer oder Name gefiltert
  filteredModules = computed(() => {
    const query = this.search().toLowerCase().trim();
    return this.modules().filter((m) =>
      m.moduleNumber.toLowerCase().includes(query) || m.name.toLowerCase().includes(query));
  });

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  // Link zur Moduldetailseite mit Slug, damit "Zurueck" zum Modulplaner fuehrt (siehe BackButton)
  getModuleLink(module: Module): (string | number)[] {
    return ['/module', module.id, getModuleSlug(module)];
  }
}
