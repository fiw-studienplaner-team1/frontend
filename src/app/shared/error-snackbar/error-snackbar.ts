import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

// Zeigt Fehler aus Backend-Aufrufen einheitlich als Snackbar an (genutzt von Modulplaner und EnrollButton).
@Service()
export class ErrorSnackbar {
  private readonly snackBar = inject(MatSnackBar);

  // 4xx (z. B. 404, 409): Das Backend erklaert, was an der Anfrage nicht passt -> seine Meldung zeigen.
  // 5xx oder Backend nicht erreichbar (Status 0): Die Backend-Meldung ist technisch und hilft der Userin nicht
  // ("Unerwarteter Fehler im Server.") -> eigenen, verstaendlichen Text des Frontends zeigen.
  showError(err: HttpErrorResponse, fallbackMessage: string): void {
    const isClientError = err.status >= 400 && err.status < 500;
    const backendMessage = err.error?.message;
    const message = isClientError && backendMessage ? backendMessage : fallbackMessage;
    // Pink (Klasse in styles.css) und etwas laenger sichtbar als die normalen Meldungen (4 s, SNACK_BAR_CONFIG),
    // weil Fehlermeldungen oft laenger sind und man sie in Ruhe lesen soll
    this.snackBar.open(message, 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' });
  }
}
