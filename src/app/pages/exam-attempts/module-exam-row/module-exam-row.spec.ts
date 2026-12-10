import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModuleExamRow } from './module-exam-row';
import { ExamAttempt, ModuleExamOverview } from '../../../models/exam-attempt';

const failed = (attemptNumber: number): ExamAttempt => ({
  id: attemptNumber, enrollmentId: 1, attemptNumber, grade: 5, passed: false, status: 'NICHT_BESTANDEN',
});
const passed = (attemptNumber: number): ExamAttempt => ({
  id: attemptNumber, enrollmentId: 1, attemptNumber, grade: 1.3, passed: true, status: 'BESTANDEN',
});

const openOverview: ModuleExamOverview = {
  moduleNumber: 'B11', moduleName: 'Programmierung 1', gradable: true, usedAttempts: 1, remainingAttempts: 3,
  moduleExamStatus: 'NOCH_NICHT_BESTANDEN', critical: false, examAttempts: [failed(1)],
};

describe('ModuleExamRow', () => {
  let fixture: ComponentFixture<ModuleExamRow>;

  const el = () => fixture.nativeElement as HTMLElement;
  const badge = () => el().querySelector('.pi-chip')!;
  const dotClasses = () => Array.from(el().querySelectorAll('.dot')).map((dot) => dot.className.replace('dot ', ''));

  function show(overview: ModuleExamOverview): void {
    fixture = TestBed.createComponent(ModuleExamRow);
    fixture.componentRef.setInput('overview', overview);
    fixture.detectChanges();
  }

  it('zeigt Modul, Zaehler, Note und Ergebnis', () => {
    show(openOverview);

    expect(el().textContent).toContain('Programmierung 1');
    expect(el().textContent).toContain('1 von 4 Versuchen genutzt');
    expect(el().querySelector('.attempts')!.textContent).toContain('5,0');
    expect(el().querySelector('.attempts')!.textContent).toContain('nicht bestanden');
  });

  it('zeigt bei offenen Modulen die uebrigen Versuche als leere Punkte und im Badge', () => {
    show(openOverview);

    expect(dotClasses()).toEqual(['dot-failed', 'dot-open', 'dot-open', 'dot-open']);
    expect(badge().textContent).toContain('Noch 3 Versuche');
  });

  it('graut die restlichen Punkte nach dem Bestehen aus', () => {
    show({
      ...openOverview, usedAttempts: 2, remainingAttempts: 2, moduleExamStatus: 'BESTANDEN',
      examAttempts: [failed(1), passed(2)],
    });

    expect(dotClasses()).toEqual(['dot-failed', 'dot-passed', 'dot-locked', 'dot-locked']);
    expect(badge().textContent).toContain('Bestanden');
  });

  it('warnt beim letzten Versuch mit Text und Icon', () => {
    show({
      ...openOverview, usedAttempts: 3, remainingAttempts: 1, critical: true,
      examAttempts: [failed(1), failed(2), failed(3)],
    });

    expect(badge().textContent).toContain('Kritisch – letzter Versuch');
    expect(badge().querySelector('svg')).toBeTruthy();
  });

  it('zeigt "Endgültig nicht bestanden", wenn alle Versuche verbraucht sind', () => {
    show({
      ...openOverview, usedAttempts: 4, remainingAttempts: 0, moduleExamStatus: 'ENDGUELTIG_NICHT_BESTANDEN',
      examAttempts: [failed(1), failed(2), failed(3), failed(4)],
    });

    expect(badge().textContent).toContain('Endgültig nicht bestanden');
    expect(dotClasses()).not.toContain('dot-open');
  });

  it('zeigt bei unbenoteten Modulen keine Begrenzung und keine Note', () => {
    show({
      ...openOverview, gradable: false, remainingAttempts: null,
      examAttempts: [{ ...failed(1), grade: null }],
    });

    expect(el().textContent).toContain('1 Versuch, unbegrenzt');
    expect(badge().textContent).toContain('Noch nicht bestanden');
    expect(dotClasses()).toEqual(['dot-failed']);
    expect(el().querySelector('.attempts strong')).toBeNull();
  });

  it('meldet Eintragen, Bearbeiten und Loeschen an die Seite', () => {
    show(openOverview);
    const events: unknown[] = [];
    fixture.componentInstance.addAttempt.subscribe(() => events.push('add'));
    fixture.componentInstance.editAttempt.subscribe((attempt) => events.push(['edit', attempt.id]));
    fixture.componentInstance.deleteAttempt.subscribe((attempt) => events.push(['delete', attempt.id]));

    el().querySelectorAll('button').forEach((button) => button.click());

    expect(events).toEqual(['add', ['edit', 1], ['delete', 1]]);
  });

  it('zeigt statt "Eintragen" den Grund, wenn das Modul bestanden ist', () => {
    show({ ...openOverview, moduleExamStatus: 'BESTANDEN', examAttempts: [passed(1)] });

    expect(el().querySelector('.pi-btn--primary')).toBeNull();
    expect(el().textContent).toContain('Kein weiterer Versuch: bereits bestanden');
  });

  it('zeigt Module ohne Versuch als offen und ohne Versuchsliste', () => {
    show({ ...openOverview, usedAttempts: 0, remainingAttempts: 4, examAttempts: [] });
    fixture.componentRef.setInput('recommendedSemester', 2);
    fixture.detectChanges();

    expect(el().querySelector('.usage')!.textContent).toContain('2. Fachsemester');
    expect(el().querySelector('.usage')!.textContent).toContain('Noch kein Versuch');
    expect(badge().textContent).toContain('Offen');
    expect(dotClasses()).toEqual(['dot-open', 'dot-open', 'dot-open', 'dot-open']);
    expect(el().querySelector('.attempts')).toBeNull();
    expect(el().querySelector('.pi-btn--primary')!.textContent).toContain('Eintragen');
  });
});
