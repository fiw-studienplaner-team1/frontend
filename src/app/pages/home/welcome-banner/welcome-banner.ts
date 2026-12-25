import { Component, input } from '@angular/core';
import { PlanSemesterButton } from '../plan-semester-button/plan-semester-button';
import { PageBanner } from '../../../shared/page-banner/page-banner';
import { computed } from '@angular/core';
import { getSemesterLabelByDate } from '../../../models/semester-plan';

// Begruessung oben auf der Startseite: Datum, "Hallo ...!" und aktuelles Semester im gemeinsamen PageBanner.
// Reine Anzeige: Den Namen laedt die Home-Seite und gibt ihn per Input herein.
// Datum und Semester braucht es nicht vom Backend, die berechnet der Banner selbst.
@Component({
  imports: [PageBanner, PlanSemesterButton],
  selector: 'app-welcome-banner',
  styleUrl: './welcome-banner.css',
  templateUrl: './welcome-banner.html',
})
export class WelcomeBanner {
  // Heutiges Datum fuer die kleine Zeile ueber dem Titel, z. B. "Freitag, 18. Dezember".
  // Grossbuchstaben macht die Klasse pi-eyebrow per CSS. Wird einmal beim Oeffnen berechnet.
  readonly today = new Date().toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  // Aktuelles Semester nach Kalender, z. B. "WiSe 2026/27" (Regel siehe getSemesterLabelByDate).
  // TODO: Untertitel wie im Design "Du bist im 5. Semester · WiSe 2026/27". Die Zahl (Fachsemester) fehlt noch:
  //  Das Backend kennt das Einschreibesemester (Student.matriculationSemester), schickt es aber nicht mit
  //  (GET /users/me liefert nur username und roles). Backend-Ticket: Fachsemester oder Einschreibesemester
  //  in /users/me aufnehmen (Urlaubssemester zaehlen nicht als Fachsemester). Danach im Model User ergaenzen,
  //  auf der Home-Seite wie den Namen per Input hereingeben und den Satz hier als computed bauen (wie greeting).
  //  Alternative ohne Backend: die Nummer aus der Semester-Leiste nehmen (Home.semesterProgress, Item mit
  //  status 'current' -> semesterNumber); das passt aber nur, wenn alle Semester im Modulplaner angelegt sind.
  readonly currentSemester = getSemesterLabelByDate(new Date());

  // Name der angemeldeten Person, kommt von der Home-Seite. Leer, solange er noch laedt.
  name = input<string>('');

  // Titel des Banners. computed, damit der Name erscheint, sobald das Backend geantwortet hat.
  // Ohne Namen (laedt noch oder Fehler) nur "Hallo!", damit nicht "Hallo !" dasteht.
  greeting = computed(() => {
    if (this.name()) {
      return `Hallo ${this.name()}!`;
    }
    return `Hallo!`;
  });
}
