import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlanSemesterButton } from './plan-semester-button';

describe('PlanSemesterButton', () => {
  let fixture: ComponentFixture<PlanSemesterButton>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PlanSemesterButton],
      providers: [provideRouter([])], // fuer routerLink
    });
    fixture = TestBed.createComponent(PlanSemesterButton);
    fixture.detectChanges();
  });

  it('sollte als Link zum Modulplaner fuehren', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');

    expect(link.getAttribute('href')).toBe('/module-planner');
    expect(link.textContent).toContain('Semester planen');
  });
});
