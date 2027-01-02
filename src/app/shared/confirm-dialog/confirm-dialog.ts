import { Component, inject, Service, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { map, Observable } from 'rxjs';

// Allgemeiner Bestaetigungs-Dialog ("Bist du sicher?"), wiederverwendbar ueberall,
// wo vor einer Aktion eine Sicherheitsabfrage noetig ist (z. B. Modul loeschen).
// ConfirmDialog zeigt nur Titel/Nachricht aus den uebergebenen Daten an.
// ConfirmService kapselt das Oeffnen: Aufrufende Komponenten muessen weder
// MatDialog injecten noch afterClosed()/undefined selbst behandeln -
// result === true normalisiert das Ergebnis (undefined bei Escape/Backdrop-Klick -> false).

// Daten, die beim Öffnen des Dialogs übergeben werden (siehe dialog.open(ConfirmDialog, { data: ... }))
export interface ConfirmDialogItem {
  text: string;
  info?: string; // gesetzt: Info-Icon hinter dem Text, info steht im Tooltip
}

export interface ConfirmDialogSection {
  heading: string;
  items: ConfirmDialogItem[];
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
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule, MatIconModule, MatTooltipModule],
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})

export class ConfirmDialog {
  data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  acknowledged = signal(false); // Zustand der Checkbox (nur relevant, wenn acknowledgeText gesetzt ist)
}

@Service()
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    // autoFocus: Sonst bekommt das erste Info-Icon den Fokus und sein Tooltip oeffnet sich von selbst
    return this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data, width: '480px', autoFocus: 'dialog' })
      .afterClosed()
      .pipe(map((result) => result === true));
  }
}