import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { User } from '../../models/user';
import { UserApi } from '../user-api';
import { CurrentUser } from './current-user';

const student: User = { username: 'Test Studentin', roles: ['STUDENT'] };
const admin: User = { username: 'Test Admin', roles: ['ADMIN'] };

describe('CurrentUser', () => {
  let service: CurrentUser;
  let response: Observable<User>; // Antwort des Backends, legt jeder Test selbst fest

  beforeEach(() => {
    response = of(student);
    TestBed.configureTestingModule({
      providers: [{ provide: UserApi, useValue: { getCurrentUser: () => response } }],
    });
    service = TestBed.inject(CurrentUser);
  });

  it('sollte Name und Rollen laden', () => {
    service.load();

    expect(service.user()).toEqual(student);
    expect(service.status()).toBe('ok');
  });

  it('sollte bei einem Fehler den Status error setzen', () => {
    response = throwError(() => new Error('Server nicht erreichbar'));

    service.load();

    expect(service.user()).toBeNull();
    expect(service.status()).toBe('error');
  });

  it('sollte bei loadIfNeeded nicht doppelt laden', () => {
    const load = vi.spyOn(TestBed.inject(UserApi), 'getCurrentUser');

    service.loadIfNeeded();
    service.loadIfNeeded();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('sollte beim Leeren Name und Rollen vergessen', () => {
    service.load();

    service.clear();

    expect(service.user()).toBeNull();
    expect(service.status()).toBe('loading');
  });

  it('sollte eine Antwort ignorieren, die erst nach dem Abmelden kommt', () => {
    const lateResponse = new Subject<User>();
    response = lateResponse;
    service.load();

    service.clear();
    lateResponse.next(student);

    expect(service.user()).toBeNull();
  });

  it('sollte nach einem Kontowechsel die Rollen des neuen Kontos liefern', () => {
    response = of(admin);
    service.load();
    service.clear();

    response = of(student);
    service.load();

    expect(service.user()).toEqual(student);
  });
});
