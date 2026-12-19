import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EctsCard } from './ects-card';

describe('EctsCard', () => {
  let component: EctsCard;
  let fixture: ComponentFixture<EctsCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EctsCard],
    }).compileComponents();

    fixture = TestBed.createComponent(EctsCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
