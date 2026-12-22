import { Component, inject, Service, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { map, Observable } from 'rxjs';

// Allgemeiner Bestaetigungs-Dialog ("Bist du sicher?"), wiederverwendbar ueberall,
// wo vor einer Aktion eine Sicherheitsabfrage noetig ist (z. B. Modul loeschen).
// ConfirmDialog zeigt nur Titel/Nachricht aus den uebergebenen Daten an.
// ConfirmService kapselt das Oeffnen: Aufrufende Komponenten muessen weder
// MatDialog injecten noch afterClosed()/undefined selbst behandeln -
// result === true normalisiert das Ergebnis (undefined bei Escape/Backdrop-Klick -> false).

// Daten, die beim Öffnen des Dialogs übergeben werden (siehe dialog.open(ConfirmDialog, { data: ... }))
export interface ConfirmDialogSection {
  heading: string;
  items: string[];
}

export interface ConfirmDialogData {
  title: string;
  message?: string; // Text oben im Dialog
  sections?: ConfirmDialogSection[]; // je Abschnitt eine Ueberschrift mit Aufzaehlung, unter message
  note?: string; // Text unter den Abschnitten
  confirmText?: string;
  cancelText?: string;
  confirmStyle?: 'danger' | 'normal'; // ohne Angabe: 'danger' (roter Bestaetigen-Button)
  acknowledgeText?: string; // gesetzt: Checkbox mit diesem Text, Bestaetigen erst nach Anhaken moeglich
}

@Component({
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule],
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
})

export class ConfirmDialog {
  data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  acknowledged = signal(false); // Zustand der Checkbox (nur relevant, wenn acknowledgeText gesetzt ist)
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