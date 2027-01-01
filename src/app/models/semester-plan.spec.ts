import {
  getNextSemesterLabel,
  getSemesterByDate,
  getSemesterLabel,
  getSemesterLabelByDate,
  getSemesterOrder,
  getSemesterStatus,
  getShortSemesterLabel,
} from './semester-plan';

describe('getNextSemesterLabel', () => {
  it('liefert nach einem Sommersemester das Wintersemester im selben Jahr', () => {
    expect(getNextSemesterLabel('SoSe 2027')).toBe('WiSe 2027/28');
  });

  it('liefert nach einem Wintersemester das Sommersemester im Folgejahr', () => {
    expect(getNextSemesterLabel('WiSe 2027/28')).toBe('SoSe 2028');
    expect(getNextSemesterLabel('WiSe 2099/00')).toBe('SoSe 2100');
  });
});

describe('getSemesterStatus', () => {
  it('unterscheidet abgeschlossene, aktuelle und geplante Semester', () => {
    expect(getSemesterStatus('SoSe 2026', 'WiSe 2026/27')).toBe('PAST');
    expect(getSemesterStatus('WiSe 2026/27', 'WiSe 2026/27')).toBe('CURRENT');
    expect(getSemesterStatus('SoSe 2027', 'WiSe 2026/27')).toBe('FUTURE');
  });
});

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

describe('getSemesterByDate', () => {
  it('liefert Zyklus und Startjahr zu einem Datum', () => {
    expect(getSemesterByDate(new Date(2027, 0, 15))).toEqual({ cycle: 'WISE', year: 2026 }); // Januar
    expect(getSemesterByDate(new Date(2027, 3, 1))).toEqual({ cycle: 'SOSE', year: 2027 }); // 1. April
    expect(getSemesterByDate(new Date(2027, 9, 1))).toEqual({ cycle: 'WISE', year: 2027 }); // 1. Oktober
  });
});

describe('getSemesterLabel', () => {
  it('formatiert Winter- und Sommersemester lesbar', () => {
    expect(getSemesterLabel('WISE', 2026)).toBe('WiSe 2026/27');
    expect(getSemesterLabel('SOSE', 2026)).toBe('SoSe 2026');
  });
});
describe('getSemesterOrder', () => {
  it('sollte Semester in zeitlicher Reihenfolge vergleichbar machen', () => {
    const labels = ['WiSe 2025/26', 'SoSe 2026', 'WiSe 2026/27', 'SoSe 2027'];
    const orders = labels.map(getSemesterOrder);

    expect(orders).toEqual([20251, 20260, 20261, 20270]);
  });
});

describe('getShortSemesterLabel', () => {
  it('sollte die Jahre auf zwei Stellen kuerzen', () => {
    expect(getShortSemesterLabel('WiSe 2024/25')).toBe('WiSe 24/25');
    expect(getShortSemesterLabel('SoSe 2025')).toBe('SoSe 25');
  });
});
