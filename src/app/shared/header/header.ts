import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/auth/auth-service';
import { Brand } from '../brand/brand';

// Kopfzeile ueber dem Seiteninhalt: Logo (nur mobil), Profil und Abmelden
@Component({
  selector: 'app-header',
  imports: [RouterLink, MatButtonModule, MatIconModule, Brand],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  private readonly auth = inject(AuthService);

  // Klick auf "Abmelden": Sitzung beenden, der AuthService leitet zur Login-Seite
  logout(): void {
    this.auth.logout('manual');
  }
}
