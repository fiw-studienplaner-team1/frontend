import { TestBed } from '@angular/core/testing';
import { ManageModules } from './manage-modules';

describe('ManageModules', () => {
  it('sollte den Titel und den Hinweis zeigen', () => {
    const fixture = TestBed.createComponent(ManageModules);
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('h1')!.textContent).toBe('Module verwalten');
    expect(page.textContent).toContain('Diese Seite folgt bald.');
  });
});
