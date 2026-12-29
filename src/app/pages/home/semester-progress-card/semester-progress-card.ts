import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  SEMESTER_PROGRESS_STATUS_LABEL,
  SemesterProgressItem,
} from '../../../models/study-progress';
import { getShortSemesterLabel } from '../../../models/semester-plan';

// Semester-Leiste auf der Startseite: ein Balken pro Fachsemester (Sem. 1, Sem. 2, ...).
// Reine Anzeige: Die Home-Seite laedt die Semesterplaene, baut daraus die Items (buildSemesterProgress)
// und gibt sie per Input herein. Die Anzahl ist nicht fest; passen nicht alle Semester hinein, scrollt die Leiste in der Karte.
@Component({
  imports: [MatCardModule, MatProgressBarModule],
  selector: 'app-semester-progress-card',
  styleUrl: './semester-progress-card.css',
  templateUrl: './semester-progress-card.html',
})
export class SemesterProgressCard {
  items = input.required<SemesterProgressItem[]>();

  // Status als Text fuer Screenreader ("vergangen", "aktuell", "geplant"), siehe Template
  readonly statusLabel = SEMESTER_PROGRESS_STATUS_LABEL;

  // Kurze Semesterbezeichnung fuer die Leiste ("WiSe 24/25"), damit das Template die Funktion kennt
  readonly getShortSemesterLabel = getShortSemesterLabel;

  // Das laufende Semester, oder undefined, wenn es nicht in der Leiste ist (z. B. Urlaubssemester)
  currentItem = computed(() => this.items().find((item) => item.status === 'current'));

  // Text fuer Screenreader, z. B. "Semesteruebersicht: Semester 5 von 6"
  ariaLabel = computed(() => {
    const current = this.currentItem();
    const total = this.items().length;
    if (current === undefined) {
      return `Semesterübersicht: ${total} Semester`;
    }
    return `Semesterübersicht: Semester ${current.semesterNumber} von ${total}`;
  });
}
