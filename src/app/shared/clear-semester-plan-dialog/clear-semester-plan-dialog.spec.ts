import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ClearSemesterPlanDialog, ClearSemesterPlanDialogData } from './clear-semester-plan-dialog';

// Gleiches Muster wie in confirm-dialog.spec.ts: ein von Hand geschriebener Fake statt vi.fn(),
// passend zu den bestehenden Tests im Team (kein Mock-Framework fuer MatDialogRef).
class FakeDialogRef {
  closedWith: unknown[] = [];
  close(result?: unknown) { this.closedWith.push(result); }
}

describe('ClearSemesterPlanDialog', () => {
  let dialogRefMock: FakeDialogRef;

  function createComponent(data: ClearSemesterPlanDialogData) {
    dialogRefMock = new FakeDialogRef();
    TestBed.configureTestingModule({
      imports: [ClearSemesterPlanDialog],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefMock },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
    const fixture = TestBed.createComponent(ClearSemesterPlanDialog);
    fixture.detectChanges();
    return fixture;
  }

  const data: ClearSemesterPlanDialogData = {
    title: 'Semester leeren oder ganz entfernen',
    message: '2 Module aus Semester D entfernen oder auch Semester D mit entfernen?',
  };

  it('sollte Titel und Nachricht aus den übergebenen Daten anzeigen', () => {
    const fixture = createComponent(data);
    const text = fixture.nativeElement.textContent;
    expect(text).toContain(data.title);
    expect(text).toContain(data.message);
  });

  it('sollte Standardtexte für die drei Buttons anzeigen, wenn keine eigenen übergeben werden', () => {
    const fixture = createComponent(data);
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Abbrechen');
    expect(text).toContain('Nur Module entfernen.');
    expect(text).toContain('Das Semester inklusive aller Module entfernen.');
  });

  it('sollte eigene Button-Texte anzeigen, wenn übergeben', () => {
    const fixture = createComponent({
      ...data,
      cancelText: 'Doch nicht',
      clearText: 'Module weg',
      clearAndDeleteText: 'Alles weg',
    });
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Doch nicht');
    expect(text).toContain('Module weg');
    expect(text).toContain('Alles weg');
  });

  it('sollte beim Klick auf "Abbrechen" den Dialog mit \'cancel\' schließen', () => {
    const fixture = createComponent(data);
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const cancelButton = buttons.find((b) => b.textContent?.includes('Abbrechen'));

    cancelButton?.click();

    expect(dialogRefMock.closedWith).toEqual(['cancel']);
  });

  it('sollte beim Klick auf "Nur Module entfernen." den Dialog mit \'enrollmentsOnly\' schließen', () => {
    const fixture = createComponent(data);
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const clearButton = buttons.find((b) => b.textContent?.includes('Nur Module entfernen.'));

    clearButton?.click();

    expect(dialogRefMock.closedWith).toEqual(['enrollmentsOnly']);
  });

  it('sollte beim Klick auf "Das Semester inklusive aller Module entfernen." den Dialog mit \'enrollmentsAndSemesterPlan\' schließen', () => {
    const fixture = createComponent(data);
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const deleteButton = buttons.find((b) => b.textContent?.includes('Das Semester inklusive aller Module entfernen.'));

    deleteButton?.click();

    expect(dialogRefMock.closedWith).toEqual(['enrollmentsAndSemesterPlan']);
  });
});