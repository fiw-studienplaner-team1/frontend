import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SemesterProgressCard } from './semester-progress-card';

describe('SemesterProgressCard', () => {
  let component: SemesterProgressCard;
  let fixture: ComponentFixture<SemesterProgressCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemesterProgressCard],
    }).compileComponents();

    fixture = TestBed.createComponent(SemesterProgressCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
