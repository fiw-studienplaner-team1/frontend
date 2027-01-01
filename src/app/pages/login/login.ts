import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SNACK_BAR_CONFIG } from '../../shared/snack-bar-config/snack-bar-config';
import {
  AbstractControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
  FormBuilder,
} from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { Observable } from 'rxjs';
import { STUDY_MODE_LABELS, StudyMode } from '../../models/user';
import { AuthService } from '../../services/auth/auth-service';
import { AuthLayout } from '../../shared/auth-layout/auth-layout';
import { ResendVerification } from '../../shared/resend-verification/resend-verification';
import { SemesterSelect, SemesterOption } from '../../shared/semester-select/semester-select';
 
// gleiche Pruefung wie im Backend
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
 
// Formular-weite Pruefung: beide Passwoerter muessen gleich sein
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('passwordRepeat')?.value
    ? null
    : { mismatch: true };
}
 
// Login- und Registrierungsseite: zwei Formulare auf einer Seite, per Button umschaltbar.
// Nach der Registrierung steht dort stattdessen der Hinweis, das Postfach zu pruefen.
@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatRadioModule,
    AuthLayout,
    ResendVerification,
    SemesterSelect,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly snackBar = inject(MatSnackBar);
 
  // Was gerade sichtbar ist: eines der Formulare oder nach der Registrierung "Prüfe dein Postfach"
  mode = signal<'login' | 'register' | 'check-email'>('login');
  // true, solange eine Anfrage ans Backend laeuft (sperrt den Button)
  loading = signal(false);
  // Fehlermeldung unter dem Formular (z. B. "Ungueltige Zugangsdaten.")
  error = signal<string | null>(null);
  // Adresse, die noch bestaetigt werden muss (nach der Registrierung oder einem abgelehnten Login)
  unverifiedEmail = signal<string | null>(null);

  // Beschriftungen der Studienformen, damit das Template sie anzeigen kann
  readonly studyModeLabels = STUDY_MODE_LABELS;
 
  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    password: ['', Validators.required],
  });
 
  registerForm = this.fb.group(
    {
      username: ['', [Validators.required, Validators.pattern(/\S/)]],
      semester: [null as SemesterOption | null, Validators.required],
      // Bewusst nichts vorausgewaehlt, damit man die Studienform nicht uebersieht
      studyMode: [null as StudyMode | null, Validators.required],
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(64)]],
      passwordRepeat: ['', Validators.required],
    },
    { validators: passwordsMatch }
  );
 
  // Wechselt die Ansicht und blendet alte Meldungen aus
  switchMode(mode: 'login' | 'register' | 'check-email'): void {
    this.mode.set(mode);
    this.error.set(null);
    this.unverifiedEmail.set(null);
  }
 
  // Klick auf "Anmelden": erst Eingaben pruefen, dann ans Backend senden
  onLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const value = this.loginForm.getRawValue();
    this.send(this.auth.login(value), 'login', value.email, () => {
      this.snackBar.open('Du hast dich erfolgreich eingeloggt.', 'OK', SNACK_BAR_CONFIG);
      this.router.navigate(['/']); // die Startseite haengt von der Rolle ab
    });
  }
 
  // Klick auf "Registrieren": erst Eingaben pruefen, dann ans Backend senden
  onRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    const value = this.registerForm.getRawValue();
    this.send(
      this.auth.register({
        username: value.username,
        matriculationCycle: value.semester!.cycle,
        matriculationYear: value.semester!.year,
        studyMode: value.studyMode!, // ! ist sicher: das Formular ist oben schon als gueltig geprueft
        email: value.email,
        password: value.password,
        passwordRepeat: value.passwordRepeat,
      }),
      'register',
      value.email,
      () => this.showCheckEmail(value.email)
    );
  }
 
  // Schickt die Anfrage ab: bei Erfolg geht es mit onSuccess weiter, bei Fehler eine Meldung anzeigen
  private send(
    request: Observable<unknown>,
    mode: 'login' | 'register',
    email: string,
    onSuccess: () => void
  ): void {
    this.loading.set(true);
    this.error.set(null);
    this.unverifiedEmail.set(null);
    request.subscribe({
      next: () => {
        this.loading.set(false);
        onSuccess();
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.toMessage(error, mode));
        // 403 beim Login: Passwort stimmt, aber die E-Mail-Adresse ist noch nicht bestaetigt
        if (mode === 'login' && error.status === 403) {
          this.unverifiedEmail.set(email);
        }
      },
    });
  }

  // Nach der Registrierung: Hinweis zeigen, Passwoerter aus dem Formular loeschen, Adresse fuer den Login uebernehmen
  private showCheckEmail(email: string): void {
    this.registerForm.reset();
    this.loginForm.reset({ email });
    this.switchMode('check-email');
    // Reihenfolge wichtig: switchMode() setzt unverifiedEmail auf null zurueck. Andersherum fehlt die Adresse
    // im Hinweis, und "E-Mail erneut senden" schickt null ans Backend.
    this.unverifiedEmail.set(email);
  }
  
  // Uebersetzt den Statuscode des Backends in eine lesbare Meldung
  private toMessage(error: HttpErrorResponse, mode: 'login' | 'register'): string {
    if (error.status === 0) {
      return 'Der Server ist nicht erreichbar. Bitte versuche es später noch einmal.';
    }
    if (error.status === 401) {
      return 'Ungültige Zugangsdaten.';
    }
    if (mode === 'login' && error.status === 403) {
      return 'Deine E-Mail-Adresse ist noch nicht bestätigt. Bitte klicke auf den Link in der E-Mail, die wir dir geschickt haben.';
    }
    if (error.status === 409) {
      return 'Mit dieser E-Mail existiert bereits ein Konto. Bitte melde dich an.';
    }
    if (error.status === 400) {
      return error.error?.message ?? 'Bitte prüfe deine Eingaben.';
    }
    return mode === 'login' ? 'Anmeldung fehlgeschlagen.' : 'Registrierung fehlgeschlagen.';
  }
}
 