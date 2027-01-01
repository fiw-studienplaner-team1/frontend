import type { MatSnackBarConfig } from '@angular/material/snack-bar';

// Einheitliche Einstellungen fuer alle Snackbars (Meldungen nach einer Aktion), an einer Stelle.
// Jede Stelle gibt sie mit: this.snackBar.open(text, 'OK', SNACK_BAR_CONFIG). Das Aussehen steht in styles.css.
// Bewusst nicht als MAT_SNACK_BAR_DEFAULT_OPTIONS in app.config.ts: Dieser Import holt die ganze Snackbar
// (rund 70 kB) ins Start-Bundle. "import type" oben verschwindet dagegen beim Bauen.
export const SNACK_BAR_CONFIG: MatSnackBarConfig = { duration: 4000 };
