import { HttpErrorResponse } from '@angular/common/http';
import { Component, Service, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Observable } from 'rxjs';
import { Account } from '../../../models/account';
import { ROLE_LABELS } from '../../../models/user';
import { AccountApi } from '../../../services/account-api';
import { EMAIL_PATTERN, NOT_BLANK_PATTERN } from '../../../shared/form-validators/form-validators';

// Dialog "Lehrendenkonto anlegen". Er speichert selbst und schliesst erst nach Erfolg,
// damit Fehler vom Backend (z. B. E-Mail-Adresse vergeben) direkt am Feld stehen und nichts neu getippt werden muss.
@Component({
  selector: 'app-lecturer-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './lecturer-dialog.html',
  styleUrl: './lecturer-dialog.css',
})
export class LecturerDialog {
  private readonly accountApi = inject(AccountApi);
  private readonly dialogRef = inject<MatDialogRef<LecturerDialog, Account>>(MatDialogRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  saving = signal(false);
  error = signal<string | null>(null); // Fehler, der zu keinem Feld gehoert

  readonly roleLabels = ROLE_LABELS;

  // Hoechstlaengen wie im Backend (LecturerRequestDTO)
  form = this.fb.group({
    title: ['', Validators.maxLength(50)],
    firstName: ['', [Validators.required, Validators.pattern(NOT_BLANK_PATTERN), Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.pattern(NOT_BLANK_PATTERN), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(255)]],
    isAdmin: [false],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { title, firstName, lastName, email, isAdmin } = this.form.getRawValue();
    this.setSaving(true);
    this.error.set(null);
    this.accountApi
      .createLecturer({
        title: title.trim() || null,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email,
        additionalRoles: isAdmin ? ['ADMIN'] : [],
      })
      .subscribe({
        next: (account) => this.dialogRef.close(account),
        error: (error: HttpErrorResponse) => {
          this.setSaving(false);
          this.showError(error);
        },
      });
  }

  // Waehrend des Speicherns nicht schliessbar, sonst wuesste man nicht, ob das Konto angelegt wurde
  private setSaving(saving: boolean): void {
    this.saving.set(saving);
    this.dialogRef.disableClose = saving;
  }

  // Fehler zur E-Mail-Adresse stehen am Feld und verschwinden, sobald man sie aendert
  private showError(error: HttpErrorResponse): void {
    const message: string | undefined = error.error?.message;
    if (error.status === 409) {
      this.form.controls.email.setErrors({ taken: true });
    } else if (error.status === 400 && message?.startsWith('email:')) {
      // Das Backend prueft strenger als EMAIL_PATTERN, z. B. zwei Punkte hintereinander
      this.form.controls.email.setErrors({ pattern: true });
    } else {
      this.error.set(
        (error.status === 400 && message) ||
          'Das Konto konnte nicht angelegt werden. Bitte versuche es später noch einmal.',
      );
    }
  }
}

@Service()
export class LecturerDialogService {
  private readonly dialog = inject(MatDialog);

  // Liefert das angelegte Konto oder undefined, wenn abgebrochen wurde
  open(): Observable<Account | undefined> {
    return this.dialog
      .open<LecturerDialog, undefined, Account>(LecturerDialog, { width: '520px' })
      .afterClosed();
  }
}
