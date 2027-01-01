import { Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

// Felder "Passwort" und "Passwort wiederholen" fuer ein neues Passwort, mit allen Fehlermeldungen.
// Das Formular braucht dazu PASSWORD_VALIDATORS und passwordsMatch (shared/form-validators).
// Die Texte sind ohne Anrede: Die Registrierung duzt, die Seite zur Einladung siezt.
@Component({
  selector: 'app-password-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule],
  templateUrl: './password-fields.html',
  styleUrl: './password-fields.css',
})
export class PasswordFields {
  // Die beiden Felder aus dem umgebenden Formular
  password = input.required<FormControl<string>>();
  passwordRepeat = input.required<FormControl<string>>();
}
