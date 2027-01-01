import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ErrorSnackbar } from './error-snackbar';

// Stil an das Projekt angelehnt (siehe confirm-dialog.spec.ts): eigene Fake-Klasse statt vi.fn()
class FakeMatSnackBar {
  opened: unknown[][] = [];
  open(...args: unknown[]) { this.opened.push(args); }
}

describe('ErrorSnackbar', () => {
  let snackBar: FakeMatSnackBar;
  let errorSnackbar: ErrorSnackbar;

  beforeEach(() => {
    snackBar = new FakeMatSnackBar();
    TestBed.configureTestingModule({
      providers: [{ provide: MatSnackBar, useValue: snackBar }],
    });
    errorSnackbar = TestBed.inject(ErrorSnackbar);
  });

  it('zeigt bei 4xx die Meldung des Backends', () => {
    errorSnackbar.showError(new HttpErrorResponse({ status: 409, error: { message: 'Schon eingeplant' } }), 'Ersatztext');

    expect(snackBar.opened).toEqual([['Schon eingeplant', 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' }]]);
  });

  it('zeigt bei 4xx ohne Backend-Meldung den eigenen Text', () => {
    errorSnackbar.showError(new HttpErrorResponse({ status: 404 }), 'Ersatztext');

    expect(snackBar.opened).toEqual([['Ersatztext', 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' }]]);
  });

  it('zeigt bei 5xx den eigenen Text statt der technischen Backend-Meldung', () => {
    errorSnackbar.showError(
      new HttpErrorResponse({ status: 500, error: { message: 'Unerwarteter Fehler im Server.' } }),
      'Ersatztext',
    );

    expect(snackBar.opened).toEqual([['Ersatztext', 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' }]]);
  });

  it('zeigt den eigenen Text, wenn das Backend nicht erreichbar ist (Status 0)', () => {
    errorSnackbar.showError(new HttpErrorResponse({ status: 0 }), 'Ersatztext');

    expect(snackBar.opened).toEqual([['Ersatztext', 'OK', { duration: 6000, panelClass: 'pi-snackbar--error' }]]);
  });
});
