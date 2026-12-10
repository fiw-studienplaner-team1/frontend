import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { ModuleExamOverview } from '../../models/exam-attempt';
import { LoadStatus } from '../../models/load-status';
import { Module } from '../../models/module';
import { ExamAttemptApi } from '../../services/exam-attempt-api';
import { ModuleApi } from '../../services/module-api';

// Stand eines Moduls als Chip. style ist das Ende der Klasse pi-chip--... aus planit.css
interface StatusChip {
  text: string;
  iconPath: string;
  style: 'success' | 'info' | 'neutral' | 'warning' | 'error';
}

// Alles, was eine Modul-Kachel anzeigt
interface ModuleTile {
  id: number;
  moduleNumber: string;
  name: string;
  recommendedSemester?: number;
  chip: StatusChip;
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

  status = signal<LoadStatus>('loading');
  tiles = signal<ModuleTile[]>([]);

  ngOnInit(): void {
    this.loadModules();
  }

  // Laedt alle Module und ihren Stand. Das Backend liefert den Stand nur fuer Module mit Versuchen
  // und ohne moduleId, deshalb werden beide ueber die Modulnummer verknuepft.
  loadModules(): void {
    forkJoin({
      modules: this.moduleApi.getAllModules(),
      overviews: this.examAttemptApi.getAllExamAttemptsByModule(),
    }).subscribe({
      next: ({ modules, overviews }) => {
        this.tiles.set(
          modules
            .map((module) =>
              this.createTile(
                module,
                overviews.find((overview) => overview.moduleNumber === module.moduleNumber),
              ),
            )
            .sort((a, b) => a.moduleNumber.localeCompare(b.moduleNumber, 'de', { numeric: true })),
        );
        this.status.set('ok');
      },
      error: () => this.status.set('error'),
    });
  }

  // Baut die Kachel fuer ein Modul. Jede Kachel entsteht hier, dadurch sehen alle gleich aus.
  private createTile(module: Module, overview?: ModuleExamOverview): ModuleTile {
    return {
      id: module.id,
      moduleNumber: module.moduleNumber,
      name: module.name,
      recommendedSemester: module.recommendedSemester,
      chip: this.createChip(overview),
    };
  }

  // Ohne overview gibt es fuer das Modul noch keinen Versuch
  private createChip(overview?: ModuleExamOverview): StatusChip {
    if (!overview) {
      return { text: 'Noch kein Versuch', iconPath: CLOCK_ICON, style: 'neutral' };
    }
    if (overview.moduleExamStatus === 'BESTANDEN') {
      return { text: 'Bestanden', iconPath: CHECK_ICON, style: 'success' };
    }
    if (overview.moduleExamStatus === 'ENDGUELTIG_NICHT_BESTANDEN') {
      return { text: 'Endgültig nicht bestanden', iconPath: CROSS_ICON, style: 'error' };
    }
    if (overview.critical) {
      return { text: 'Letzter Versuch', iconPath: WARNING_ICON, style: 'warning' };
    }
    // Unbenotete Module haben keine Begrenzung (remainingAttempts ist null)
    const text =
      overview.remainingAttempts === null
        ? 'Noch nicht bestanden'
        : `Noch ${overview.remainingAttempts} Versuche`;
    return { text, iconPath: CLOCK_ICON, style: 'info' };
  }
}
