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
import { AuthPage } from '../../shared/auth-page/auth-page';
import { SemesterSelect, SemesterOption } from '../../shared/semester-select/semester-select';
 
// gleiche Pruefung wie im Backend TODO: ergaenzen wenn email-verifizierung implementiert wird
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
 
// Formular-weite Pruefung: beide Passwoerter muessen gleich sein
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('passwordRepeat')?.value
    ? null
    : { mismatch: true };
}
 
// Login- und Registrierungsseite: zwei Formulare auf einer Seite, per Button umschaltbar
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatRadioModule, AuthPage, SemesterSelect],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly snackBar = inject(MatSnackBar);
 
  // Welches Formular gerade sichtbar ist
  mode = signal<'login' | 'register'>('login');
  // true, solange eine Anfrage ans Backend laeuft (sperrt den Button)
  loading = signal(false);
  // Fehlermeldung unter dem Formular (z. B. "Ungueltige Zugangsdaten.")
  error = signal<string | null>(null);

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
 
  // Wechselt zwischen Login und Registrierung und blendet alte Fehler aus
  switchMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.error.set(null);
  }
 
  // Klick auf "Anmelden": erst Eingaben pruefen, dann ans Backend senden
  onLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.send(this.auth.login(this.loginForm.getRawValue()), 'login');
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
      'register'
    );
  }
 
  // Schickt die Anfrage ab: bei Erfolg Meldung zeigen und zur Startseite, bei Fehler eine Meldung anzeigen
  private send(request: Observable<unknown>, mode: 'login' | 'register'): void {
    this.loading.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.showSuccess(mode);
        this.router.navigate(['/']); // die Startseite haengt von der Rolle ab
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.toMessage(error, mode));
      },
    });
  }

  // Zeigt kurz (3 Sekunden) eine Erfolgsmeldung als Pop-up am oberen Rand
  private showSuccess(mode: 'login' | 'register'): void {
    const message =
      mode === 'register'
        ? 'Du hast dich erfolgreich registriert und bist nun eingeloggt.'
        : 'Du hast dich erfolgreich eingeloggt.';
    this.snackBar.open(message, 'OK', SNACK_BAR_CONFIG);
  }
  
  // Uebersetzt den Statuscode des Backends in eine lesbare Meldung
  private toMessage(error: HttpErrorResponse, mode: 'login' | 'register'): string {
    if (error.status === 0) {
      return 'Der Server ist nicht erreichbar. Bitte versuche es später noch einmal.';
    }
    if (error.status === 401) {
      return 'Ungültige Zugangsdaten.';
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
 