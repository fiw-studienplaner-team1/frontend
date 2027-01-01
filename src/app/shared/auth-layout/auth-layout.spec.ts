import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthLayout } from './auth-layout';

@Component({ imports: [AuthLayout], template: '<app-auth-layout><p>Inhalt</p></app-auth-layout>' })
class Host {}

describe('AuthLayout', () => {
  it('sollte das Logo als Ueberschrift und darunter den Inhalt zeigen', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('h1')!.textContent!.trim()).toBe('planIT FIW');
    expect(page.querySelector('main p')!.textContent).toBe('Inhalt');
  });
});
