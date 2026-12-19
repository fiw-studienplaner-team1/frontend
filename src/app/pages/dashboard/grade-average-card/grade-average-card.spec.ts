import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeAverageCard } from './grade-average-card';

describe('GradeAverageCard', () => {
  let component: GradeAverageCard;
  let fixture: ComponentFixture<GradeAverageCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GradeAverageCard],
    }).compileComponents();

    fixture = TestBed.createComponent(GradeAverageCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
