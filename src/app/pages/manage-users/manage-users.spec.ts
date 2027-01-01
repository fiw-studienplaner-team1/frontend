import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { By } from '@angular/platform-browser';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Account } from '../../models/account';
import { AccountApi } from '../../services/account-api';
import { FilterList } from '../../shared/filter-list/filter-list';
import { ErrorSnackbar } from '../../shared/error-snackbar/error-snackbar';
import { LecturerDialogService } from './lecturer-dialog/lecturer-dialog';
import { ManageUsers } from './manage-users';

const invited: Account = {
  id: 1, title: 'Prof. Dr.', username: 'Anna Muster', email: 'anna@htw-berlin.de', roles: ['LECTURER', 'ADMIN'], status: 'INVITED',
};
const active: Account = {
  id: 2, title: null, username: 'Berta Beispiel', email: 'berta@htw-berlin.de', roles: ['STUDENT'], status: 'ACTIVE',
};
const unverified: Account = { ...active, id: 3, username: 'Clara Neu', status: 'UNVERIFIED' };
const archived: Account = { ...active, id: 4, username: 'Dora Alt', status: 'ARCHIVED' };

describe('ManageUsers', () => {
  let fixture: ComponentFixture<ManageUsers>;
  const getAllAccounts = vi.fn<() => Observable<Account[]>>();
  const resendInvitation = vi.fn<(id: number) => Observable<void>>();
  const openDialog = vi.fn<() => Observable<Account | undefined>>();
  const snackBar = { open: vi.fn() };
  const errorSnackbar = { showError: vi.fn() };

  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('li.account'));
  const names = () => rows().map((row) => row.querySelector('h3')!.textContent);
  const resendButton = () => el().querySelector<HTMLButtonElement>('.resend')!;
  const select = (id: string) =>
    TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness.with({ selector: `#${id}` }));
  const choose = async (id: string, text: string) => (await select(id)).clickOptions({ text });

  beforeEach(() => {
    [getAllAccounts, resendInvitation, openDialog, snackBar.open, errorSnackbar.showError].forEach((mock) => mock.mockReset());
    getAllAccounts.mockReturnValue(of([invited, active, unverified, archived]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountApi, useValue: { getAllAccounts, resendInvitation } },
        { provide: LecturerDialogService, useValue: { open: openDialog } },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: ErrorSnackbar, useValue: errorSnackbar },
      ],
    });
  });

  function open(): void {
    fixture = TestBed.createComponent(ManageUsers);
    fixture.detectChanges();
  }

  function search(text: string): void {
    const input = el().querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function clickAdd(): void {
    el().querySelector<HTMLButtonElement>('.add')!.click();
    fixture.detectChanges();
  }

  it('sollte Name mit Titel, E-Mail, Rollen und Status zeigen', () => {
    open();

    expect(names()).toEqual(['Prof. Dr. Anna Muster', 'Berta Beispiel', 'Clara Neu', 'Dora Alt']);
    expect(rows()[0].textContent).toContain('anna@htw-berlin.de');
    expect(Array.from(rows()[0].querySelectorAll('.name .role')).map((role) => role.textContent)).toEqual(['Lehrende', 'Admin']);
    expect(rows()[0].querySelector('.avatar')!.textContent).toBe('AM');
    ['Eingeladen', 'Aktiv', 'Nicht bestätigt', 'Archiviert'].forEach((label, index) =>
      expect(rows()[index].querySelector('.status')!.textContent).toContain(label),
    );
  });

  it('sollte beim Scrollen nur die Kennzahlen einklappen, nicht das Banner', () => {
    open();
    const statsArea = el().querySelector<HTMLElement>('.stats-area')!;
    const list = fixture.debugElement.query(By.directive(FilterList)).componentInstance as FilterList;
    expect(statsArea.classList).not.toContain('stats-area--hidden');

    list.scrolled.set(true);
    fixture.detectChanges();
    expect(statsArea.classList).toContain('stats-area--hidden');
    expect(statsArea.querySelector('app-page-banner')).toBeNull();
    expect(el().querySelector('app-page-banner')).not.toBeNull();
  });

  it.each([
    ['Eingeladen', 'Prof. Dr. Anna Muster'],
    ['Aktiv', 'Berta Beispiel'],
    ['Nicht bestätigt', 'Clara Neu'],
    ['Archiviert', 'Dora Alt'],
  ])('sollte nach Status %s filtern', async (label, name) => {
    open();
    await choose('status-filter', label);

    expect(names()).toEqual([name]);
    expect(el().textContent).toContain('1 von 4 Konten');
  });

  it('sollte nach Rolle filtern', async () => {
    open();
    await choose('role-filter', 'Admin');

    expect(names()).toEqual(['Prof. Dr. Anna Muster']);
  });

  it('sollte nach Name mit Titel und nach E-Mail suchen und alles zuruecksetzen', async () => {
    open();
    search('prof. dr. ANNA');
    expect(names()).toEqual(['Prof. Dr. Anna Muster']);
    search('anna@htw');
    expect(names()).toEqual(['Prof. Dr. Anna Muster']);

    await choose('status-filter', 'Aktiv');
    expect(names()).toEqual([]);

    el().querySelector<HTMLButtonElement>('.reset')!.click();
    fixture.detectChanges();
    expect(names()).toHaveLength(4);
  });

  it('sollte nach Name sortieren', async () => {
    open();
    await choose('sort-order', 'Name Z–A');

    expect(names()).toEqual(['Dora Alt', 'Clara Neu', 'Berta Beispiel', 'Prof. Dr. Anna Muster']);
  });

  it('sollte die Kennzahlen zeigen und nur aktive Admins zaehlen', () => {
    const admin: Account = { ...active, id: 5, username: 'Eva Chefin', roles: ['ADMIN'] };
    getAllAccounts.mockReturnValue(of([invited, active, unverified, archived, admin]));
    open();

    expect(Array.from(el().querySelectorAll('.pi-stat__value')).map((value) => value.textContent)).toEqual(['2', '1', '1']);
  });

  it('sollte einen leeren Filter erklaeren', async () => {
    getAllAccounts.mockReturnValue(of([active]));
    open();
    await choose('status-filter', 'Eingeladen');

    expect(el().textContent).toContain('Keine Konten gefunden.');
  });

  it('sollte Ladezustand und Ladefehler zeigen', () => {
    const response = new Subject<Account[]>();
    getAllAccounts.mockReturnValue(response);
    open();
    expect(el().textContent).toContain('Konten werden geladen');

    response.error(new HttpErrorResponse({ status: 500 }));
    fixture.detectChanges();
    expect(el().textContent).toContain('Die Konten konnten nicht geladen werden.');
  });

  it('sollte nach dem Anlegen bestaetigen und das neue Konto zeigen, auch wenn gefiltert war', async () => {
    getAllAccounts.mockReturnValueOnce(of([active]));
    openDialog.mockReturnValue(of(invited));
    open();
    await choose('status-filter', 'Aktiv');
    search('berta');
    clickAdd();

    expect(snackBar.open.mock.calls[0][0]).toContain('Die Einladung geht an anna@htw-berlin.de');
    expect(names()).toContain('Prof. Dr. Anna Muster');
  });

  it('sollte nach Abbrechen nichts tun', () => {
    openDialog.mockReturnValue(of(undefined));
    open();
    clickAdd();

    expect(snackBar.open).not.toHaveBeenCalled();
    expect(getAllAccounts).toHaveBeenCalledTimes(1);
  });

  it('sollte nur bei eingeladenen Konten das erneute Senden anbieten', () => {
    open();

    expect(el().querySelectorAll('.resend')).toHaveLength(1);
    expect(rows()[0].contains(resendButton())).toBe(true);
    expect(resendButton().getAttribute('aria-label')).toBe('Einladung erneut senden an Prof. Dr. Anna Muster');
  });

  it('sollte die Einladung erneut senden, solange sperren und dann bestaetigen', () => {
    const response = new Subject<void>();
    resendInvitation.mockReturnValue(response);
    open();
    resendButton().click();
    fixture.detectChanges();

    expect(resendInvitation).toHaveBeenCalledExactlyOnceWith(1);
    expect(resendButton().disabled).toBe(true);

    response.next();
    fixture.detectChanges();
    expect(resendButton().disabled).toBe(false);
    expect(snackBar.open.mock.calls[0][0]).toContain('Eine neue Einladung geht an anna@htw-berlin.de');
  });

  it.each([
    [409, 2], // inzwischen angenommen: Liste neu laden
    [500, 1],
  ])('sollte bei Status %i den Fehler zeigen und die Liste %i-mal geladen haben', (status, loads) => {
    resendInvitation.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    open();
    resendButton().click();
    fixture.detectChanges();

    expect(errorSnackbar.showError).toHaveBeenCalledTimes(1);
    expect(getAllAccounts).toHaveBeenCalledTimes(loads);
    expect(resendButton().disabled).toBe(false);
  });
});
