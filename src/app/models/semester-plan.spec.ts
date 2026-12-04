import { getSemesterLabelByDate } from './semester-plan';

describe('getSemesterLabelByDate', () => {
  // Monate in new Date zaehlen ab 0: 0 = Januar, 3 = April, 9 = Oktober
  it('liefert im Januar das Wintersemester des Vorjahres', () => {
    expect(getSemesterLabelByDate(new Date(2027, 0, 15))).toBe('WiSe 2026/27');
  });

  it('wechselt am 1. April vom Winter- ins Sommersemester', () => {
    expect(getSemesterLabelByDate(new Date(2027, 2, 31))).toBe('WiSe 2026/27'); // letzter Tag WiSe
    expect(getSemesterLabelByDate(new Date(2027, 3, 1))).toBe('SoSe 2027'); // erster Tag SoSe
  });

  it('wechselt am 1. Oktober vom Sommer- ins Wintersemester', () => {
    expect(getSemesterLabelByDate(new Date(2027, 8, 30))).toBe('SoSe 2027'); // letzter Tag SoSe
    expect(getSemesterLabelByDate(new Date(2027, 9, 1))).toBe('WiSe 2027/28'); // erster Tag WiSe
  });

  it('schreibt das Folgejahr beim Jahrhundertwechsel zweistellig', () => {
    expect(getSemesterLabelByDate(new Date(2099, 9, 1))).toBe('WiSe 2099/00');
  });
});
