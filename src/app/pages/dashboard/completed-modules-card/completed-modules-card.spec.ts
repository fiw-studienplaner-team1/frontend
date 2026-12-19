import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompletedModulesCard } from './completed-modules-card';

describe('CompletedModulesCard', () => {
  let component: CompletedModulesCard;
  let fixture: ComponentFixture<CompletedModulesCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompletedModulesCard],
    }).compileComponents();

    fixture = TestBed.createComponent(CompletedModulesCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
