import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompletedModulesCard } from './completed-modules-card';

describe('CompletedModulesCard', () => {
  let fixture: ComponentFixture<CompletedModulesCard>;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CompletedModulesCard] });
    fixture = TestBed.createComponent(CompletedModulesCard);
  });

  it('sollte die Anzahl der abgeschlossenen Module zeigen', () => {
    fixture.componentRef.setInput('count', 16);
    fixture.detectChanges();

    expect(text()).toContain('Abgeschlossen');
    expect(text()).toContain('16');
    expect(text()).toContain('Module');
  });

  it('sollte 0 zeigen, wenn noch nichts bestanden ist', () => {
    fixture.componentRef.setInput('count', 0);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.pi-stat__value').textContent).toContain('0');
  });
});
