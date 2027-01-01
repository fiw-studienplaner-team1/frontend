import { TestBed } from '@angular/core/testing';
import { Brand } from './brand';

describe('Brand', () => {
  it('sollte den Namen planIT FIW zeigen', () => {
    const fixture = TestBed.createComponent(Brand);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('planIT FIW');
  });
});
