import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialog, ConfirmDialogData } from './confirm-dialog';
 
// Stil an das Projekt angelehnt (siehe moduleplanner.spec.ts): eigene Fake-Klasse
// statt vi.fn(), damit das Schliessverhalten des Dialogs leicht nachvollziehbar bleibt.
class FakeDialogRef {
  closedWith: unknown[] = [];
  close(result?: unknown) { this.closedWith.push(result); }
}
 
describe('ConfirmDialog', () => {
  let dialogRefMock: FakeDialogRef;
 
  function createComponent(data: ConfirmDialogData) {
    dialogRefMock = new FakeDialogRef();
 
    TestBed.configureTestingModule({
      imports: [ConfirmDialog],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefMock },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
 
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();
    return fixture;
  }
 
  it('sollte Titel und Nachricht aus den übergebenen Daten anzeigen', () => {
    const fixture = createComponent({
      title: 'Modul entfernen',
      message: 'Möchtest du Testmodul wirklich aus WiSe 2026/27 entfernen?',
    });
 
    const titleEl = fixture.debugElement.query(By.css('[mat-dialog-title]')).nativeElement as HTMLElement;
    const contentEl = fixture.debugElement.query(By.css('mat-dialog-content')).nativeElement as HTMLElement;
 
    expect(titleEl.textContent).toContain('Modul entfernen');
    expect(contentEl.textContent).toContain('Möchtest du Testmodul wirklich aus WiSe 2026/27 entfernen?');
  });
 
  it('sollte Standardtexte für Bestätigen/Abbrechen anzeigen, wenn keine eigenen übergeben werden', () => {
    const fixture = createComponent({ title: 'Titel', message: 'Nachricht' });
 
    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const texts = buttons.map(b => (b.nativeElement as HTMLElement).textContent?.trim());
 
    expect(texts).toContain('Abbrechen');
    expect(texts).toContain('Entfernen');
  });
 
  it('sollte eigene Texte für Bestätigen/Abbrechen anzeigen, wenn übergeben', () => {
    const fixture = createComponent({
      title: 'Titel',
      message: 'Nachricht',
      confirmText: 'Ja, löschen',
      cancelText: 'Doch nicht',
    });
 
    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const texts = buttons.map(b => (b.nativeElement as HTMLElement).textContent?.trim());
 
    expect(texts).toContain('Doch nicht');
    expect(texts).toContain('Ja, löschen');
  });
 
  it('sollte beim Klick auf "Entfernen" den Dialog mit true schließen', () => {
    const fixture = createComponent({ title: 'Titel', message: 'Nachricht' });
 
    const confirmButton = fixture.debugElement
      .queryAll(By.css('button'))
      .find(b => (b.nativeElement as HTMLElement).textContent?.trim() === 'Entfernen');
 
    confirmButton?.nativeElement.click();
 
    expect(dialogRefMock.closedWith).toEqual([true]);
  });
 
  it('sollte beim Klick auf "Abbrechen" den Dialog mit false schließen', () => {
    const fixture = createComponent({ title: 'Titel', message: 'Nachricht' });
 
    const cancelButton = fixture.debugElement
      .queryAll(By.css('button'))
      .find(b => (b.nativeElement as HTMLElement).textContent?.trim() === 'Abbrechen');
 
    cancelButton?.nativeElement.click();
 
    expect(dialogRefMock.closedWith).toEqual([false]);
  });
});
 