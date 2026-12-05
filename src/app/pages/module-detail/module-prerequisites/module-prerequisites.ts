import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Router } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { ModulePrerequisitesApi } from '../../../services/module-prerequisites-api';
import { ModuleApi } from '../../../services/module-api';
import { PrerequisiteEdge } from '../../../models/prerequisite';
import { Module, getModuleSlug } from '../../../models/module';
import { LoadStatus } from '../../../models/load-status';
import { buildLayout, formatModuleLabel } from './prerequisite-graph-layout';
import { getPredecessorEdges, getSuccessorEdges } from './prerequisite-graph-builder';
import { DESKTOP, GraphEdge, GraphLayout, MOBILE } from './prerequisite-graph.model';

// TODO: durch zentrale Mobile-Erkennung ersetzen (MOBILE_QUERY, BreakpointObserver und isMobile), sobald wir eine festgelegt haben
const MOBILE_QUERY = '(max-width: 599.98px)';

@Component({
  selector: 'app-module-prerequisites',
  styleUrl: './module-prerequisites.css',
  templateUrl: './module-prerequisites.html',
})
export class ModulePrerequisites implements OnInit {
  private readonly prerequisitesApi = inject(ModulePrerequisitesApi);
  private readonly moduleApi = inject(ModuleApi);
  private readonly router = inject(Router);
  private readonly breakpointObserver = inject(BreakpointObserver);

  moduleId = input.required<number>();
  modules = signal<Module[]>([]);
  allPrerequisites = signal<PrerequisiteEdge[]>([]);
  prerequisitesLoadStatus = signal<LoadStatus>('loading');
  hoveredId = signal<number | null>(null);
  selectedId = signal<number | null>(null);

  isMobile = toSignal(
    this.breakpointObserver.observe(MOBILE_QUERY).pipe(map((result) => result.matches)),
    { initialValue: this.breakpointObserver.isMatched(MOBILE_QUERY) },
  );

  // Auf dem Handy zaehlt nur die Auswahl per Antippen. Sonst bliebe die Hervorhebung ueber (focus) haengen,
  // nachdem man einen Kasten wieder abgewaehlt hat.
  activeId = computed(() => (this.isMobile() ? this.selectedId() : (this.selectedId() ?? this.hoveredId())));

  // TODO: refactoren – Module mit sehr vielen Vorgaengern (z. B. B66 mit allen Modulen aus Sem. 1-3) machen die
  // Grafik unuebersichtlich. Allgemeine Regel finden (z. B. ab N Vorgaengern zu einem Sammelknoten zusammenfassen
  // und nur die Kante vom aktuellen Modul anzeigen), statt alle Vorgaenger einzeln zu zeichnen.
  predecessorEdges = computed<PrerequisiteEdge[]>(() => {
    if (this.allPrerequisites().length === 0) return [];
    return getPredecessorEdges(this.allPrerequisites(), this.moduleId());
  });

  successorEdges = computed<PrerequisiteEdge[]>(() => {
    if (this.allPrerequisites().length === 0) return [];
    return getSuccessorEdges(this.allPrerequisites(), this.moduleId());
  });

  hasEdges = computed(() => this.predecessorEdges().length + this.successorEdges().length > 0);

  layout = computed<GraphLayout>(() =>
    buildLayout(
      {
        currentId: this.moduleId(),
        modules: this.modules(),
        predecessorEdges: this.predecessorEdges(),
        successorEdges: this.successorEdges(),
      },
      this.isMobile() ? MOBILE : DESKTOP,
    ),
  );

  ngOnInit(): void {
    // Beide zusammen laden: die Grafik braucht die Kanten und die Module (Nummer, Name, Semester)
    forkJoin({
      modules: this.moduleApi.getAllModules(),
      prerequisites: this.prerequisitesApi.getAllPrerequisites(),
    }).subscribe({
      next: ({ modules, prerequisites }) => {
        this.modules.set(modules);
        this.allPrerequisites.set(prerequisites);
        this.prerequisitesLoadStatus.set('ok');
      },
      error: () => this.prerequisitesLoadStatus.set('error'),
    });
  }

  onNodeClick(id: number): void {
    if (this.isMobile()) {
      this.selectedId.set(this.selectedId() === id ? null : id);
    } else {
      this.openModule(id);
    }
  }

  openModule(id: number): void {
    if (id === this.moduleId()) return;
    this.hoveredId.set(null);
    this.selectedId.set(null);
    const module = this.modules().find((m) => m.id === id);
    // Mit lesbarem Teil, damit die Detailseite nicht erst umleiten muss
    this.router.navigate(module ? ['/module', id, getModuleSlug(module)] : ['/module', id]);
  }

  isEdgeActive(edge: GraphEdge): boolean {
    const active = this.activeId();
    return active === null || edge.predecessorModuleId === active || edge.successorModuleId === active;
  }

  isNodeDimmed(id: number): boolean {
    const active = this.activeId();
    if (active === null || id === active) return false;
    const isNeighbour = this.layout().edges.some(
      (e) =>
        (e.predecessorModuleId === active && e.successorModuleId === id) ||
        (e.successorModuleId === active && e.predecessorModuleId === id),
    );
    return !isNeighbour;
  }

  getModuleLabel(id: number): string {
    return formatModuleLabel(this.modules(), id);
  }

  isCurrentModule(id: number): boolean {
    return id === this.moduleId();
  }
}