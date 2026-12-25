import { Component, input, computed } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TOTAL_ECTS } from '../../../models/study-progress';

// Kachel "ECTS-Punkte" auf der Startseite: erreichte ECTS von 180 mit Fortschrittsbalken.
// Reine Anzeige: Die Home-Seite rechnet die ECTS aus (calculateEarnedEcts) und gibt sie per Input herein.
@Component({
  imports: [MatCardModule, MatProgressBarModule],
  selector: 'app-ects-card',
  styleUrl: './ects-card.css',
  templateUrl: './ects-card.html',
})
export class EctsCard {
  // ECTS aller bestandenen Module
  earnedEcts = input.required<number>();

  // Als Feld, damit das Template "/ 180" anzeigen kann (dort sind nur Felder der Klasse sichtbar)
  readonly totalEcts = TOTAL_ECTS;

  // Anteil am Studium in ganzen Prozent, fuer den Balken (0 bis 100) und den Text "60 % deines Studiums geschafft"
  percent = computed(() => Math.round((this.earnedEcts() / this.totalEcts) * 100));
}
