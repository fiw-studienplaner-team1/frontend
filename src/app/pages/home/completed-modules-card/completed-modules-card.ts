import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

// Kachel "Abgeschlossen" auf der Startseite: Anzahl der bestandenen Module.
// Reine Anzeige: Die Home-Seite zaehlt (countCompletedModules) und gibt die Zahl per Input herein.
// "Noch X Module bis zum Abschluss" fehlt bewusst: Wie viele Module es insgesamt braucht, liefert das Backend nicht.
@Component({
  imports: [MatCardModule],
  selector: 'app-completed-modules-card',
  styleUrl: './completed-modules-card.css',
  templateUrl: './completed-modules-card.html',
})
export class CompletedModulesCard {
  // Anzahl der bestandenen Module
  count = input.required<number>();
}
