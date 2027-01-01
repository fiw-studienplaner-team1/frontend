import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../services/auth/auth-service';
import { ErrorSnackbar } from '../error-snackbar/error-snackbar';

// So lange verschickt auch das Backend keine zweite E-Mail an dasselbe Konto
const COOLDOWN_SECONDS = 60;

// Button "E-Mail erneut senden" mit Sperrzeit, genutzt nach der Registrierung und beim Login ohne bestaetigte E-Mail
@Component({
  selector: 'app-resend-verification',
  imports: [MatButtonModule],
  templateUrl: './resend-verification.html',
})
export class ResendVerification implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly errorSnackbar = inject(ErrorSnackbar);

  email = input.required<string>();
  // true direkt nach der Registrierung: Da ging gerade erst eine E-Mail raus, also gleich gesperrt starten
  justSent = input(false);

  sending = signal(false);
  sent = signal(false);
  secondsLeft = signal(0); // groesser als 0 = Button gesperrt

  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  ngOnInit(): void {
    if (this.justSent()) {
      this.startCooldown();
    }
  }

  resend(): void {
    this.sending.set(true);
    this.sent.set(false);
    this.auth.resendVerification(this.email()).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.startCooldown();
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        this.errorSnackbar.showError(
          error,
          'Die E-Mail konnte nicht angefordert werden. Bitte versuche es später noch einmal.',
        );
      },
    });
  }

  // Zaehlt jede Sekunde herunter und gibt den Button bei 0 wieder frei
  private startCooldown(): void {
    clearInterval(this.timer);
    this.secondsLeft.set(COOLDOWN_SECONDS);
    this.timer = setInterval(() => {
      this.secondsLeft.update((seconds) => seconds - 1);
      if (this.secondsLeft() <= 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }
}
