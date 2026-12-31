import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { CYCLE_SHORT_LABEL, Module, getModuleLink } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';
import { LoadStatus } from '../../../models/load-status';
import { EnrollButton } from '../../../shared/enroll-button/enroll-button';
import { DRAG_START_DELAY, DragState } from '../../../shared/drag-state/drag-state';
import { ModuleColors } from '../../../shared/module-colors/module-colors';

// Modulkatalog im Modulplaner: alle Module mit Suche. Module lassen sich per Drag-and-Drop
// in ein Semester ziehen oder ueber "Einplanen" (EnrollButton) einplanen.
// Beide Wege meldet der Katalog nur, einplanen tut der Modulplaner (createEnrollment): So zeigt er bei beiden
// den Ladebalken am Semester und laedt danach neu. "Einplanen" kommt per Output enroll.
@Component({
  selector: 'app-module-catalog',
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatInputModule, MatFormFieldModule, RouterLink,
    CdkDrag, CdkDropList, EnrollButton],
  templateUrl: './module-catalog.html',
  styleUrl: './module-catalog.css',
})
export class ModuleCatalog {

  readonly dragState = inject(DragState);
  readonly dragStartDelay = DRAG_START_DELAY;
  // Modulfarben fuer die Kuerzel-Kaestchen, dieselben wie in den Semesterkacheln
  readonly moduleColors = inject(ModuleColors);

  modules = input.required<Module[]>();
  modulesLoadStatus = input.required<LoadStatus>();
  // IDs der eingeplanten Module: werden im Katalog ausgeblendet
  plannedModuleIds = input.required<ReadonlySet<number>>();
  // Semesterplaene, in die man ueber "Einplanen" Button einplanen kann (ohne Luecken)
  assignableSemesterPlans = input.required<SemesterPlan[]>();

  // IDs der Module, die der Modulplaner gerade einplant: Ihr "Einplanen" ist so lange gesperrt
  savingModuleIds = input<ReadonlySet<number>>(new Set());

  // Ueber "Einplanen" wurde ein Semester gewaehlt: Der Modulplaner plant ein (mit Ladebalken am Semester)
  // und laedt danach neu, wie beim Drag-and-Drop
  enroll = output<{ module: Module; plan: SemesterPlan }>();

  search = signal<string>('');

  // Kurzform des Turnus ("WiSe" / "SoSe")
  readonly cycleShortLabel = CYCLE_SHORT_LABEL;

  // Modulkatalog ohne eingeplante Module, nach Modulnummer oder Name gefiltert
  // TODO: matchesSearch aus models/module.ts nutzen, dann findet die Suche wie bei den Pruefungsversuchen
  // auch das Kuerzel. Bleibt vorerst so, weil die US zu Filtern und Kuerzeln hier noch laeuft.
  filteredModules = computed(() => {
    const query = this.search().toLowerCase().trim();
    return this.modules().filter((m) =>
      !this.plannedModuleIds().has(m.id)
      && (m.moduleNumber.toLowerCase().includes(query) || m.name.toLowerCase().includes(query)));
  });

  // Fuer den Titel "Verfuegbare Module (12 frei)": alle noch nicht eingeplanten Module, unabhaengig von der Suche
  freeModuleCount = computed(() => this.modules().filter((m) => !this.plannedModuleIds().has(m.id)).length);

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  // Link zur Moduldetailseite mit Slug (siehe models/module.ts).
  // Damit das Template die Funktion aufrufen kann (Templates sehen nur, was in der Komponente steht)
  readonly getModuleLink = getModuleLink;
}
