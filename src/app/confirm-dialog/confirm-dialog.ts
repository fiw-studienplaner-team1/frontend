import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

// Daten, die beim Öffnen des Dialogs übergeben werden (siehe dialog.open(ConfirmDialog, { data: ... }))
export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
}

// Allgemeiner Dialog ("Bist du sicher?"), wiederverwendbar überall,
// wo vor einer Aktion eine Sicherheitsabfrage noetig ist (z. B. Modul loeschen).
// Gibt true zurueck, wenn bestätigt wurde, sonst false/undefined (afterClosed()).
@Component({
  imports: [MatDialogModule, MatButtonModule],
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
})
export class ConfirmDialog {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialog, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData,
  ) {}
}