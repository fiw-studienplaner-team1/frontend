import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotFound } from './not-found';

describe('NotFound', () => {
  let fixture: ComponentFixture<NotFound>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(NotFound);
    fixture.detectChanges();
  });

  it('zeigt einen Hinweis, dass die Seite nicht existiert', () => {
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Seite nicht gefunden');
  });

  it('enthaelt einen Link zurueck zu allen Modulen', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/module');
  });
});
