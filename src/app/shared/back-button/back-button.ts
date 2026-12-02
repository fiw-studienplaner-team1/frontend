import { Component, inject, input } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';

// Fuehrt zur vorherigen Seite in der App, wie der Zurueck-Pfeil im Browser.
// Wurde die Seite direkt geoeffnet (Lesezeichen, geteilter Link, neuer Tab), gibt es kein "vorher in der App",
// dann geht es stattdessen auf fallbackUrl.
// TODO: Soll ueberall in der Anwendung verwendet werden, wo es einen zurueck-Button gibt
@Component({
  selector: 'app-back-button',
  imports: [MatButtonModule],
  templateUrl: './back-button.html',
})
export class BackButton {
  private location = inject(Location);
  private router = inject(Router);

  fallbackUrl = input('/module');

  goBack(): void {
    if (this.hasPreviousPageInApp()) {
      this.location.back();
    } else {
      this.router.navigateByUrl(this.fallbackUrl());
    }
  }

  // TODO: Robuster machen, damit "Zurueck" von allen Seiten aus richtig funktioniert.
  //  Angular merkt sich nur eine Navigation zurueck (previousNavigation der vorherigen Navigation ist immer null).
  //  Fuehrt ein Link ohne lesbaren URL-Teil (Slug) auf die Detailseite (z. B. aus dem Modulplaner), ergaenzt die
  //  Detailseite ihn per zweiter Navigation mit replaceUrl. Danach findet die Schleife unten keine vorherige Seite
  //  mehr und es geht auf fallbackUrl ("Alle Module") statt zurueck zum Modulplaner.
  private hasPreviousPageInApp(): boolean {
    let navigation = this.router.lastSuccessfulNavigation();
    // Navigationen mit replaceUrl ersetzen nur den aktuellen Eintrag im Browser-Verlauf
    // (z. B. die Korrektur des lesbaren URL-Teils auf der Detailseite) und zaehlen deshalb nicht als eigene Seite.
    while (navigation?.extras.replaceUrl) {
      navigation = navigation.previousNavigation;
    }
    return navigation?.previousNavigation != null;
  }
}
