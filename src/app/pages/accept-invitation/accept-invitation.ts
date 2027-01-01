import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth/auth-service';
import { AuthLayout } from '../../shared/auth-layout/auth-layout';
import { passwordsMatch } from '../../shared/form-validators/form-validators';

// form = Passwort eingeben, alles andere ist ein Ergebnis ohne Formular
type InvitationStatus = 'form' | 'success' | 'expired' | 'used' | 'invalid';

// Ziel des Links aus der Einladungs-Mail (/accept-invitation?token=...): Lehrende legen hier ihr Passwort fest.
// Ohne Login erreichbar. Ob der Link noch gilt, sagt das Backend erst beim Absenden.
// Die Texte siezen wie die Einladungs-Mail.
@Component({
  selector: 'app-accept-invitation',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    AuthLayout,
  ],
  templateUrl: './accept-invitation.html',
  styleUrl: './accept-invitation.css',
})
export class AcceptInvitation {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  status = signal<InvitationStatus>(this.token ? 'form' : 'invalid');
  saving = signal(false); // sperrt den Button, solange die Anfrage laeuft
  error = signal<string | null>(null); // Meldung unter dem Formular, man kann es danach erneut versuchen

  form = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(64)]],
      passwordRepeat: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.auth.acceptInvitation({ token: this.token!, ...this.form.getRawValue() }).subscribe({
      next: () => this.status.set('success'),
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.showError(error);
      },
    });
  }

  // Liegt es am Link, hilft kein neuer Versuch: Meldung statt Formular. Sonst bleibt das Formular stehen.
  private showError(error: HttpErrorResponse): void {
    switch (error.status) {
      case 404: // Token falsch oder durch einen neueren Link ersetzt
        return this.status.set('invalid');
      case 409:
        return this.status.set('used');
      case 410:
        return this.status.set('expired');
      case 400:
        return this.error.set(error.error?.message ?? 'Bitte prüfen Sie Ihre Eingaben.');
      default:
        return this.error.set(
          'Ihr Passwort konnte gerade nicht gespeichert werden. Bitte versuchen Sie es später noch einmal.',
        );
    }
  }
}
