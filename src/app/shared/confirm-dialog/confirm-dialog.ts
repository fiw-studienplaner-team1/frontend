import { Component, inject, Service } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { map, Observable } from 'rxjs';

// Allgemeiner Bestaetigungs-Dialog ("Bist du sicher?"), wiederverwendbar ueberall,
// wo vor einer Aktion eine Sicherheitsabfrage noetig ist (z. B. Modul loeschen).
// ConfirmDialog zeigt nur Titel/Nachricht aus den uebergebenen Daten an.
// ConfirmService kapselt das Oeffnen: Aufrufende Komponenten muessen weder
// MatDialog injecten noch afterClosed()/undefined selbst behandeln -
// result === true normalisiert das Ergebnis (undefined bei Escape/Backdrop-Klick -> false).

// Daten, die beim Öffnen des Dialogs übergeben werden (siehe dialog.open(ConfirmDialog, { data: ... }))
export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
}

@Component({
  imports: [MatDialogModule, MatButtonModule],
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})

export class ConfirmDialog {
  data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}

@Service()
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data, width: '400px' })
      .afterClosed()
      .pipe(map((result) => result === true));
  }
}