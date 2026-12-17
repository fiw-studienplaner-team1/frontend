import { TestBed } from '@angular/core/testing';
import { Statistics } from './statistics';

describe('Statistics', () => {
  it('sollte den Titel und den Hinweis zeigen', () => {
    const fixture = TestBed.createComponent(Statistics);
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toBe('Statistiken');
    expect(page.textContent).toContain('Diese Seite folgt bald.');
  });
});
