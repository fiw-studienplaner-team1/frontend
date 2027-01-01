import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../services/auth/auth-service';
import { AuthLayout } from '../../shared/auth-layout/auth-layout';

type VerifyStatus = 'loading' | 'success' | 'expired' | 'used' | 'invalid' | 'error';

// Ziel des Links aus der Bestaetigungs-Mail (/verify-email?token=...): schickt das Token ans Backend
// und zeigt das Ergebnis. Ohne Login erreichbar.
@Component({
  selector: 'app-verify-email',
  imports: [RouterLink, MatButtonModule, MatProgressSpinnerModule, AuthLayout],
  templateUrl: './verify-email.html',
})
export class VerifyEmail {
  private readonly auth = inject(AuthService);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  status = signal<VerifyStatus>('loading');

  constructor() {
    this.verify();
  }

  // Auch fuer "Erneut versuchen", wenn der Server nicht erreichbar war
  verify(): void {
    if (!this.token) {
      this.status.set('invalid');
      return;
    }
    this.status.set('loading');
    this.auth.verifyEmail(this.token).subscribe({
      next: () => this.status.set('success'),
      error: (error: HttpErrorResponse) => this.status.set(this.toStatus(error.status)),
    });
  }

  // Uebersetzt den Statuscode des Backends in die passende Meldung
  private toStatus(httpStatus: number): VerifyStatus {
    switch (httpStatus) {
      case 400: // Token leer
      case 404: // Token falsch oder durch einen neueren Link ersetzt
        return 'invalid';
      case 409:
        return 'used';
      case 410:
        return 'expired';
      default:
        return 'error';
    }
  }
}
