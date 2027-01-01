import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthPage } from './auth-page';

@Component({ imports: [AuthPage], template: '<app-auth-page><p>Inhalt</p></app-auth-page>' })
class Host {}

describe('AuthPage', () => {
  it('sollte das Logo als Ueberschrift und darunter den Inhalt zeigen', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('h1')!.textContent!.trim()).toBe('planIT FIW');
    expect(page.querySelector('main p')!.textContent).toBe('Inhalt');
  });
});
