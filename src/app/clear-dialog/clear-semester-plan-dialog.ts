import { Component, inject, Injectable } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { map, Observable } from 'rxjs';

// Dialog fuer den Mülleimer im letzten Semester, solange dort noch Module liegen. 
// Anders als bei ConfirmDialog (ja/nein) muss die Userin hier zwischen verschiedenen 
// Aktionen waehlen: nur die Module entfernen oder zusaetzlich das dann leere Semester mit entfernen
// oder abbrechen - deshalb ein eigener Dialog mit drei moeglichen Ergebnissen statt einem Boolean
// wie bei ConfirmDialog.
export interface ClearSemesterPlanDialogData {
  title: string;
  message: string;
  cancelText?: string;
  clearText?: string;
  clearAndDeleteText?: string;
}

export type ClearSemesterPlanDialogResult = 'cancel' | 'enrollmentsOnly' | 'enrollmentsAndSemesterPlan';

@Component({
  imports: [MatDialogModule, MatButtonModule],
  selector: 'app-clear-semester-plan-dialog',
  templateUrl: './clear-semester-plan-dialog.html',
})
export class ClearSemesterPlanDialog {
  data = inject<ClearSemesterPlanDialogData>(MAT_DIALOG_DATA);
}

@Injectable({ providedIn: 'root' })
export class ClearSemesterPlanDialogService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ClearSemesterPlanDialogData): Observable<ClearSemesterPlanDialogResult> {
    return this.dialog
      .open<ClearSemesterPlanDialog, ClearSemesterPlanDialogData, ClearSemesterPlanDialogResult>(
        ClearSemesterPlanDialog,
        { data, width: '420px' },
      )
      .afterClosed()
      // Escape/Backdrop-Klick liefert undefined -> wie Abbrechen behandeln
      .pipe(map((result) => result ?? 'cancel'));
  }
}