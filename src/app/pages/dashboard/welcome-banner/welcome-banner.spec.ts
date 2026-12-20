import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WelcomeBanner } from './welcome-banner';
import { getSemesterLabelByDate } from '../../../models/semester-plan';

describe('WelcomeBanner', () => {
  let fixture: ComponentFixture<WelcomeBanner>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [WelcomeBanner],
      providers: [provideRouter([])], // fuer den Button "Semester planen" (routerLink)
    });
    fixture = TestBed.createComponent(WelcomeBanner);
  });

  it('sollte mit Namen "Hallo <Name>!" zeigen', () => {
    fixture.componentRef.setInput('name', 'Lea');
    fixture.detectChanges();

    expect(text()).toContain('Hallo Lea!');
  });

  it('sollte ohne Namen nur "Hallo!" zeigen (nicht "Hallo !")', () => {
    fixture.detectChanges();

    expect(text()).toContain('Hallo!');
    expect(text()).not.toContain('Hallo !');
  });

  it('sollte das aktuelle Semester und das heutige Datum zeigen', () => {
    fixture.detectChanges();

    expect(text()).toContain(getSemesterLabelByDate(new Date()));
    expect(text()).toContain(fixture.componentInstance.today);
  });

  it('sollte den Button "Semester planen" enthalten', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-plan-semester-button')).not.toBeNull();
  });
});
