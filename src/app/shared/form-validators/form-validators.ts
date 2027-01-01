import { AbstractControl, ValidationErrors, Validators } from '@angular/forms';

// Pruefungen, die mehrere Formulare brauchen (Login, Passwort festlegen, Lehrendenkonto anlegen)

// gleiche Pruefung wie im Backend
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// mindestens ein Zeichen, das kein Leerzeichen ist
export const NOT_BLANK_PATTERN = /\S/;

// Regeln fuer ein neues Passwort, gleiche Laenge wie im Backend. Die Meldungen dazu zeigt PasswordFields.
export const PASSWORD_VALIDATORS = [
  Validators.required,
  Validators.minLength(8),
  Validators.maxLength(64),
];

// Formular-weite Pruefung: beide Passwoerter muessen gleich sein
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('passwordRepeat')?.value
    ? null
    : { mismatch: true };
}
