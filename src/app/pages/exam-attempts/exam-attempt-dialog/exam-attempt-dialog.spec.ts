import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ExamAttemptDialog, ExamAttemptDialogData } from './exam-attempt-dialog';
import { ExamAttempt } from '../../../models/exam-attempt';
import { Module } from '../../../models/module';
import { SemesterPlan } from '../../../models/semester-plan';

const graded: Module = {
  id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', ects: 6, weeklyHours: 6,
  moduleType: 'PFLICHT', cycle: 'WISE', moduleForm: 'SL', gradable: true,
};
const ungraded: Module = { ...graded, id: 2, name: 'Arbeitswelt IT', moduleNumber: 'B34.2', gradable: false };

const attempts: ExamAttempt[] = [
  { id: 7, enrollmentId: 1, attemptNumber: 1, grade: 5, passed: false, status: 'NICHT_BESTANDEN' },
  { id: 8, enrollmentId: 1, attemptNumber: 2, grade: 4, passed: true, status: 'BESTANDEN' },
];

const plan: SemesterPlan = { id: 5, semesterId: 3, semesterLabel: 'WiSe 2026/27', modules: [], locked: false, semesterPlanType: 'REGULAER' };

describe('ExamAttemptDialog', () => {
  let fixture: ComponentFixture<ExamAttemptDialog>;
  let closedWith: unknown[];

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';
  const exists = (id: string) => el().querySelector(`#${id}`) !== null;
  const select = (id: string) =>
    TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness.with({ selector: `#${id}` }));
  // Text der gewaehlten Option, leer ohne Auswahl
  const chosen = async (id: string) => (await select(id)).getValueText();
  const saveButton = () => el().querySelector<HTMLButtonElement>('.save')!;

  function open(data: Partial<ExamAttemptDialogData>): void {
    closedWith = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialogRef, useValue: { close: (result: unknown) => closedWith.push(result) } },
        { provide: MAT_DIALOG_DATA, useValue: { title: 'Versuch eintragen', grades: [1, 1.3, 4, 5], module: graded, isPlanned: true, assignableSemesterPlans: [], ...data } },
      ],
    });
    fixture = TestBed.createComponent(ExamAttemptDialog);
    fixture.detectChanges();
  }

  async function choose(id: string, text: string): Promise<void> {
    await (await select(id)).clickOptions({ text });
  }

  it('laesst bei benoteten Modulen eine Note waehlen und zeigt das Ergebnis dazu', async () => {
    open({});
    expect(saveButton().disabled).toBe(true);

    await choose('grade', '5,0');
    expect(el().querySelector('.grade-result')!.textContent).toContain('nicht bestanden');

    await choose('grade', '1,3');
    expect(el().querySelector('.grade-result')!.textContent).not.toContain('nicht bestanden');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()).toEqual({
      action: 'create', semester: 'ALREADY_PLANNED', request: { grade: 1.3, passed: null },
    });
  });

  it('bietet bei unbenoteten Modulen nur bestanden / nicht bestanden an', async () => {
    open({ module: ungraded });

    expect(exists('grade')).toBe(false);
    el().querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.result()).toMatchObject({ request: { grade: null, passed: false } });
  });

  it('zeigt zuerst den letzten Versuch mit seiner Note, wenn kein neuer moeglich ist', async () => {
    open({ attempts, canAddAttempt: false });

    expect(await chosen('attempt')).toBe('Versuch 2: 4,0');
    expect(await chosen('grade')).toBe('4,0');
    expect(saveButton().disabled).toBe(false);
  });

  it('uebernimmt die Note, wenn ein anderer Versuch gewaehlt wird', async () => {
    open({ attempts });

    await choose('attempt', 'Versuch 1: 5,0');
    expect(await chosen('grade')).toBe('5,0');

    await choose('grade', '1,3');
    expect(fixture.componentInstance.result()).toEqual({
      action: 'update', attempt: attempts[0], request: { grade: 1.3, passed: null },
    });
  });

  it('startet mit einem neuen Versuch, wenn noch einer moeglich ist', async () => {
    open({ attempts, canAddAttempt: true });

    expect(await chosen('attempt')).toBe('Neuer Versuch');
    expect(await chosen('grade')).toBe('');
    expect(saveButton().disabled).toBe(true);
    expect(el().querySelector('.delete')).toBeNull();

    await choose('grade', '1,3');
    expect(fixture.componentInstance.result()).toEqual({
      action: 'create', semester: 'ALREADY_PLANNED', request: { grade: 1.3, passed: null },
    });
  });

  it('zeigt einen einzigen Versuch als Text, wenn es nichts auszuwaehlen gibt', async () => {
    open({ attempts: [attempts[1]], canAddAttempt: false });

    expect(exists('attempt')).toBe(false);
    expect(el().querySelector('.only-attempt')!.textContent).toBe('Versuch 2: 4,0');
    expect(await chosen('grade')).toBe('4,0');
  });

  it('nennt zu jedem Versuch das Semester, in dem das Modul eingeplant ist', async () => {
    const enrollment = { id: 1, semesterPlanId: 5, moduleId: 1, moduleName: 'Programmierung 1', ects: 6, weeklyHours: 6, hasExamAttempt: true };
    open({ attempts, semesterPlans: [{ ...plan, id: 4, semesterLabel: 'SoSe 2026' }, { ...plan, modules: [enrollment] }] });

    expect(await chosen('attempt')).toBe('Versuch 2: 4,0 (WiSe 2026/27)');
  });

  it('bietet keinen neuen Versuch an, wenn keiner mehr moeglich ist', async () => {
    open({ attempts, canAddAttempt: false });
    const attemptSelect = await select('attempt');
    await attemptSelect.open();
    const options = await Promise.all((await attemptSelect.getOptions()).map((option) => option.getText()));
    expect(options).toEqual(['Versuch 1: 5,0', 'Versuch 2: 4,0']);
  });

  it('bietet Loeschen nur beim Bearbeiten an', async () => {
    open({});
    expect(el().querySelector('.delete')).toBeNull();
  });

  it('liefert beim Loeschen den gewaehlten Versuch', async () => {
    open({ attempts });
    await choose('attempt', 'Versuch 1: 5,0');

    el().querySelector<HTMLButtonElement>('.delete')!.click();
    expect(closedWith).toEqual([{ action: 'delete', attempt: attempts[0] }]);
  });

  it('warnt bei nicht eingeplanten Modulen und verlangt ein Semester', async () => {
    open({ isPlanned: false, assignableSemesterPlans: [plan] });

    expect(text()).toContain('noch nicht eingeplant');
    await choose('grade', '1,0');
    expect(saveButton().disabled).toBe(true);

    await choose('semester-plan', 'WiSe 2026/27');
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()).toMatchObject({ action: 'create', semester: 5 });
  });

  it('laesst ohne passendes Semester speichern und sagt, dass eins angelegt wird', async () => {
    open({ isPlanned: false });
    await choose('grade', '1,0');

    expect(text()).toContain('wird das nächste passende Semester angelegt');
    expect(exists('semester-plan')).toBe(false);
    expect(saveButton().disabled).toBe(false);
    expect(fixture.componentInstance.result()).toMatchObject({ semester: 'CREATE_SEMESTER' });
  });
});
