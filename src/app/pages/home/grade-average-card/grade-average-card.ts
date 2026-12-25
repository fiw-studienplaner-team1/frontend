import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { formatGrade } from '../../../models/exam-attempt';

// Kachel "Notendurchschnitt" auf der Startseite: Schnitt als Zahl und als Ring.
// Reine Anzeige: Die Home-Seite rechnet den Schnitt aus (calculateGradeAverage) und gibt ihn per Input herein.
// TODO: "0,2 besser als letztes Semester" ergaenzen; dafuer muesste jeder Versuch ueber enrollmentId einem Semester zugeordnet werden.
@Component({
  imports: [MatCardModule, MatProgressSpinnerModule],
  selector: 'app-grade-average-card',
  styleUrl: './grade-average-card.css',
  templateUrl: './grade-average-card.html',
})
export class GradeAverageCard {
  // Ungerundeter Schnitt, z. B. 1.75. null, solange noch kein Modul benotet bestanden ist.
  average = input<number | null>(null);

  // Schnitt in deutscher Schreibweise, z. B. "1,8", ohne Note "–".
  // Wert erst in einer const speichern: Bei zwei Aufrufen von this.average() weiss TypeScript nicht,
  // dass der zweite auch nicht null ist.
  formattedAverage = computed(() => {
    const average = this.average();
    if (average === null) {
      return '–';
    }
    return formatGrade(average);
  });

  // Fuellung des Rings in Prozent (0 bis 100): 1,0 = voll, 4,0 = leer, ohne Note leer.
  // 3 = Abstand zwischen bester (1,0) und schlechtester Bestehensnote (4,0). Der Schnitt besteht nur aus
  // bestandenen Noten, liegt also immer zwischen 1,0 und 4,0.
  ringPercent = computed(() => {
    const average = this.average();
    if (average === null) {
      return 0;
    }
    return ((4 - average) / 3) * 100;
  });
}
