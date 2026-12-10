import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { ModuleList } from './module-list';
import { Module } from '../../models/module';
import { API_URL } from '../../services/api.config';

const URL = `${API_URL}/modules`;

const testDaten: Module[] = [
  { id: 1, name: 'Programmierung 1', moduleNumber: 'B11', shortName: 'Prog1', recommendedSemester: 1, ects: 6, weeklyHours: 6, moduleForm: 'SL', moduleType: 'PFLICHT', cycle: 'WISE', gradable: true },
  { id: 2, name: 'AWE-Modul 1', moduleNumber: 'B63', shortName: null, recommendedSemester: 6, ects: 2, weeklyHours: 2, moduleForm: null, moduleType: 'WAHLPFLICHT', cycle: null, gradable: true },
  { id: 3, name: 'Softwareentwicklungsprojekt', moduleNumber: 'B34.1', shortName: 'Projekt', recommendedSemester: 3, ects: 0, weeklyHours: 4, moduleForm: 'PS', moduleType: null, cycle: 'WISE', gradable: true },
];

describe('ModuleList', () => {
  let fixture: ComponentFixture<ModuleList>;
  let httpMock: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ModuleList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(ModuleList);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('zeigt während des Ladens einen Ladehinweis', () => {
    expect(text()).toContain('Module werden geladen');
    httpMock.expectOne(URL);
  });

  it('verlinkt jedes Modul mit id und lesbarem Teil aus Modulnummer und Name', () => {
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    httpMock.expectOne(URL).flush(testDaten);
    fixture.detectChanges();

    el().querySelectorAll('li')[2].click();

    expect(navigateSpy.mock.calls[0][0].toString()).toBe('/module/3/b34-1-softwareentwicklungsprojekt');
  });

  it('zeigt alle Module nach erfolgreichem Laden', () => {
    httpMock.expectOne(URL).flush(testDaten);
    fixture.detectChanges();

    expect(el().querySelectorAll('li').length).toBe(3);
    expect(text()).not.toContain('Module werden geladen');
  });

  it('zeigt Name, ECTS, SWS, Form, Art und Turnus als Text', () => {
    httpMock.expectOne(URL).flush(testDaten);
    fixture.detectChanges();

    const erster = el().querySelector('li')!.textContent!;
    expect(erster).toContain('Programmierung 1');
    expect(erster).toContain('6 ECTS');
    expect(erster).toContain('6 SWS');
    expect(erster).toContain('Seminaristischer Lehrvortrag');
    expect(erster).toContain('Pflichtmodul');
    expect(erster).toContain('Wintersemester');
  });

  it('zeigt Fallbacks, wenn moduleForm, moduleType oder cycle null sind', () => {
    httpMock.expectOne(URL).flush(testDaten);
    fixture.detectChanges();

    const eintraege = el().querySelectorAll('li');
    expect(eintraege[1].textContent).toContain('k. A.');   // moduleForm null
    expect(eintraege[1].textContent).toContain('k. A.'); // cycle null
    expect(eintraege[2].textContent).toContain('k. A.'); // moduleType null
  });

  it('zeigt eine Fehlermeldung, wenn das Backend einen Fehler liefert', () => {
    httpMock.expectOne(URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('konnten nicht geladen werden');
    expect(el().querySelectorAll('li').length).toBe(0);
  });
});