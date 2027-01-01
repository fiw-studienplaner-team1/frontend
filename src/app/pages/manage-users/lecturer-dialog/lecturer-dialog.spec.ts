import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Account, LecturerRequest } from '../../../models/account';
import { AccountApi } from '../../../services/account-api';
import { LecturerDialog } from './lecturer-dialog';

const account: Account = {
  id: 7, title: 'Prof. Dr.', username: 'Anna Muster', email: 'anna@htw-berlin.de', roles: ['LECTURER'], status: 'INVITED',
};

describe('LecturerDialog', () => {
  let fixture: ComponentFixture<LecturerDialog>;
  const createLecturer = vi.fn<(request: LecturerRequest) => Observable<Account>>();
  const dialogRef = { close: vi.fn(), disableClose: false };

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const submitButton = () => el().querySelector<HTMLButtonElement>('button[type=submit]')!;
  const field = (name: string) => el().querySelector<HTMLInputElement>(`[formControlName=${name}]`)!;
  const failWith = (status: number, message?: string) =>
    throwError(() => new HttpErrorResponse({ status, error: { message } }));

  beforeEach(() => {
    createLecturer.mockReset();
    dialogRef.close.mockReset();
    dialogRef.disableClose = false;
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountApi, useValue: { createLecturer } },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    });
    fixture = TestBed.createComponent(LecturerDialog);
    fixture.detectChanges();
  });

  function type(name: string, value: string): void {
    field(name).value = value;
    field(name).dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    submitButton().click();
    fixture.detectChanges();
  }

  function fillAndSubmit(): void {
    type('firstName', 'Anna');
    type('lastName', 'Muster');
    type('email', 'anna@htw-berlin.de');
    submit();
  }

  it('sollte das Konto ohne Titel und Zusatzrolle anlegen und mit dem Konto schliessen', () => {
    createLecturer.mockReturnValue(of(account));
    fillAndSubmit();

    expect(createLecturer).toHaveBeenCalledExactlyOnceWith({
      title: null, firstName: 'Anna', lastName: 'Muster', email: 'anna@htw-berlin.de', additionalRoles: [],
    });
    expect(dialogRef.close).toHaveBeenCalledExactlyOnceWith(account);
  });

  it('sollte Titel und Admin-Rolle mitschicken', () => {
    createLecturer.mockReturnValue(of(account));
    type('title', ' Prof. Dr. ');
    el().querySelector<HTMLInputElement>('mat-checkbox[formControlName=isAdmin] input')!.click();
    fillAndSubmit();

    expect(createLecturer).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Prof. Dr.', additionalRoles: ['ADMIN'] }),
    );
  });

  it('sollte die Rolle Lehrende fest vorgeben', () => {
    const lecturer = el().querySelector<HTMLInputElement>('mat-checkbox input')!;

    expect(el().querySelector('mat-checkbox')!.textContent).toContain('Lehrende');
    expect(lecturer.checked).toBe(true);
    expect(lecturer.disabled).toBe(true);
  });

  it('sollte fehlende Pflichtfelder am Feld melden und nichts senden', () => {
    submit();

    expect(createLecturer).not.toHaveBeenCalled();
    expect(text()).toContain('Bitte gib einen Vornamen ein.');
    expect(text()).toContain('Bitte gib einen Nachnamen ein.');
    expect(text()).toContain('Bitte gib eine E-Mail-Adresse ein.');
  });

  it('sollte Leerzeichen als Name und eine ungueltige E-Mail ablehnen', () => {
    type('firstName', '   ');
    type('lastName', 'Muster');
    type('email', 'anna@htw');
    submit();

    expect(createLecturer).not.toHaveBeenCalled();
    expect(text()).toContain('Bitte gib einen Vornamen ein.');
    expect(text()).toContain('Bitte gib eine gültige E-Mail-Adresse ein.');
  });

  it('sollte eine vergebene E-Mail-Adresse am Feld melden, bis man sie aendert', () => {
    createLecturer.mockReturnValue(failWith(409));
    fillAndSubmit();

    expect(el().querySelector('mat-error')!.textContent).toContain('gibt es schon ein Konto');
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(field('firstName').value).toBe('Anna'); // Eingaben bleiben erhalten

    type('email', 'anna.muster@htw-berlin.de');
    expect(text()).not.toContain('gibt es schon ein Konto');
  });

  it('sollte eine vom Backend abgelehnte E-Mail-Adresse am Feld melden', () => {
    createLecturer.mockReturnValue(failWith(400, 'email: Bitte eine gültige E-Mail-Adresse eingeben'));
    fillAndSubmit();

    expect(el().querySelector('mat-error')!.textContent).toContain('Bitte gib eine gültige E-Mail-Adresse ein.');
  });

  it.each([0, 500])('sollte bei Status %i eine Meldung zeigen und offen bleiben', (status) => {
    createLecturer.mockReturnValue(failWith(status, 'Unerwarteter Fehler im Server.'));
    fillAndSubmit();

    expect(el().querySelector('[role=alert].pi-alert')!.textContent).toContain('konnte nicht angelegt werden');
    expect(submitButton().disabled).toBe(false);
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('sollte waehrend des Speicherns gesperrt sein', () => {
    const response = new Subject<Account>();
    createLecturer.mockReturnValue(response);
    fillAndSubmit();

    expect(submitButton().disabled).toBe(true);
    expect(dialogRef.disableClose).toBe(true);

    response.error(new HttpErrorResponse({ status: 500 }));
    fixture.detectChanges();
    expect(submitButton().disabled).toBe(false);
    expect(dialogRef.disableClose).toBe(false);
  });
});
