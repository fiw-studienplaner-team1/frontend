import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ExamAttemptDialog, ExamAttemptDialogData } from './exam-attempt-dialog';
import { ExamAttempt } from '../../../models/exam-attempt';
import { Module } from '../../../models/module';

const graded: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true,
};
const ungraded: Module = { ...graded, id: 2, name: 'Arbeitswelt IT', moduleNumber: 'B34.2', gradable: false };

const attempts: ExamAttempt[] = [
  { id: 7, enrollmentId: 1, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN' },
  { id: 8, enrollmentId: 1, attemptNumber: 2, grade: 4, passed: true, status: 'BESTANDEN' },
];

const plan = { id: 5, semesterId: 3, semesterLabel: 'WiSe 2026/27', modules: [] };

describe('ExamAttemptDialog', () => {
  let fixture: ComponentFixture<ExamAttemptDialog>;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const select = (name: string) => el().querySelector<HTMLSelectElement>(`select[name=${name}]`);
  const saveButton = () => el().querySelector<HTMLButtonElement>('.pi-btn--primary')!;

  function open(data: Partial<ExamAttemptDialogData>): void {
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialogRef, useValue: { close: () => undefined } },
        { provide: MAT_DIALOG_DATA, useValue: { title: 'Versuch eintragen', grades: [1, 1.3, 4, 5], module: graded, isPlanned: true, assignableSemesterPlans: [], ...data } },
      ],
    });
    fixture = TestBed.createComponent(ExamAttemptDialog);
    fixture.detectChanges();
  }

  function choose(name: string, value: string): void {
    select(name)!.value = value;
    select(name)!.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('laesst bei benoteten Modulen eine Note waehlen und zeigt das Ergebnis dazu', () => {
    open({});
    expect(saveButton().disabled).toBe(true);

    choose('grade', '5');
    expect(el().querySelector('.grade-result')!.textContent).toContain('nicht bestanden');

    choose('grade', '1.3');
    expect(el().querySelector('.grade-result')!.textContent).not.toContain('nicht bestanden');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()).toEqual({
      semesterPlanId: null, attempt: null, request: { grade: 1.3, passed: null },
    });
  });

  it('bietet bei unbenoteten Modulen nur bestanden / nicht bestanden an', () => {
    open({ module: ungraded });

    expect(select('grade')).toBeNull();
    el().querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.result()!.request).toEqual({ grade: null, passed: false });
  });

  it('zeigt zuerst den letzten Versuch mit seiner Note, wenn kein neuer moeglich ist', () => {
    open({ attempts, canAddAttempt: false });

    expect(select('attempt')!.value).toBe('8');
    expect(select('grade')!.value).toBe('4');
    expect(saveButton().disabled).toBe(false);
  });

  it('uebernimmt die Note, wenn ein anderer Versuch gewaehlt wird', () => {
    open({ attempts });

    choose('attempt', '7');
    expect(select('grade')!.value).toBe('5');

    choose('grade', '1.3');
    expect(fixture.componentInstance.result()).toEqual({
      semesterPlanId: null, attempt: attempts[0], request: { grade: 1.3, passed: null },
    });
  });

  it('startet mit einem neuen Versuch, wenn noch einer moeglich ist', () => {
    open({ attempts, canAddAttempt: true });

    expect(select('attempt')!.selectedOptions[0].textContent).toBe('Neuer Versuch');
    expect(select('grade')!.value).toBe('');
    expect(saveButton().disabled).toBe(true);
    expect(el().querySelector('.delete')).toBeNull();

    choose('grade', '1.3');
    expect(fixture.componentInstance.result()).toEqual({
      semesterPlanId: null, attempt: null, request: { grade: 1.3, passed: null },
    });
  });

  it('bietet keinen neuen Versuch an, wenn keiner mehr moeglich ist', () => {
    open({ attempts, canAddAttempt: false });
    expect(select('attempt')!.textContent).not.toContain('Neuer Versuch');
  });

  it('bietet Loeschen nur beim Bearbeiten an', () => {
    open({});
    expect(el().querySelector('.delete')).toBeNull();
  });

  it('liefert beim Loeschen den gewaehlten Versuch ohne neue Daten', () => {
    open({ attempts });
    choose('attempt', '7');

    expect(el().querySelector('.delete')).toBeTruthy();
    expect(fixture.componentInstance.deleteResult()).toEqual({
      semesterPlanId: null, attempt: attempts[0], request: null,
    });
  });

  it('warnt bei nicht eingeplanten Modulen und verlangt ein Semester', () => {
    open({ isPlanned: false, assignableSemesterPlans: [plan] });

    expect(text()).toContain('noch nicht eingeplant');
    choose('grade', '1');
    expect(saveButton().disabled).toBe(true);

    choose('semesterPlan', '5');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()!.semesterPlanId).toBe(5);
  });

  it('laesst ohne passendes Semester speichern und sagt, dass eins angelegt wird', () => {
    open({ isPlanned: false });
    choose('grade', '1');

    expect(text()).toContain('wird das nächste passende Semester angelegt');
    expect(select('semesterPlan')).toBeNull();
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()!.semesterPlanId).toBeNull();
  });
});
