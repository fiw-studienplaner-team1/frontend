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
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  fallbackUrl = input('/module');

  goBack(): void {
    if (this.hasPreviousPageInApp()) {
      this.location.back();
    } else {
      this.router.navigateByUrl(this.fallbackUrl());
    }
  }

  // Wichtig: Links auf die Detailseite immer mit lesbarem URL-Teil (Slug) bauen, am besten mit getModuleLink aus models/module.ts.
  //  Angular merkt sich nur eine Navigation zurueck (previousNavigation der vorherigen Navigation ist immer null).
  //  Fehlt der Slug, ergaenzt ihn die Detailseite per zweiter Navigation mit replaceUrl. Danach findet die Schleife
  //  unten keine vorherige Seite mehr und es geht auf fallbackUrl ("Alle Module") statt zurueck.
  //  Soll "Zurueck" auch ohne Slug funktionieren, die Navigationen selbst mitzaehlen (Vorlage: Lucijas BackButton).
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
