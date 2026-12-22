import { TestBed } from '@angular/core/testing';
import { UserInfo } from './user-info';

describe('UserInfo', () => {
  it('sollte Name und alle Rollen auf Deutsch zeigen', () => {
    const fixture = TestBed.createComponent(UserInfo);
    fixture.componentRef.setInput('user', { username: 'Test Lehrende', roles: ['LECTURER', 'ADMIN'] });
    fixture.detectChanges();

    const values = (fixture.nativeElement as HTMLElement).querySelectorAll('dd');
    expect(Array.from(values).map((value) => value.textContent)).toEqual([
      'Test Lehrende',
      'Lehrende, Admin',
    ]);
  });
});
