import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';

// Seite fuer unbekannte URLs (Route **), z. B. alte Lesezeichen oder Tippfehler in der Adresse.
// Unbekannte Modul-IDs (/module/9999) zeigt dagegen die Detailseite selbst an (status 'not-found').
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MatButtonModule],
  templateUrl: './not-found.html',
})
export class NotFound {}
