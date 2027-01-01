import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Account, LecturerRequest } from '../models/account';
import { AccountApi } from './account-api';
import { API_URL } from './api.config';

describe('AccountApi', () => {
  let api: AccountApi;
  let http: HttpTestingController;

  const account: Account = {
    id: 7, title: 'Prof. Dr.', username: 'Anna Muster', email: 'anna@htw-berlin.de', roles: ['LECTURER'], status: 'INVITED',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AccountApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sollte alle Konten laden', () => {
    let result: Account[] | undefined;
    api.getAllAccounts().subscribe((accounts) => (result = accounts));

    const call = http.expectOne(`${API_URL}/admin/users`);
    expect(call.request.method).toBe('GET');
    call.flush([account]);
    expect(result).toEqual([account]);
  });

  it('sollte ein Lehrendenkonto anlegen', () => {
    const request: LecturerRequest = {
      title: 'Prof. Dr.', firstName: 'Anna', lastName: 'Muster', email: 'anna@htw-berlin.de', additionalRoles: ['ADMIN'],
    };
    let result: Account | undefined;
    api.createLecturer(request).subscribe((value) => (result = value));

    const call = http.expectOne(`${API_URL}/admin/lecturers`);
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(account);
    expect(result).toEqual(account);
  });

  it('sollte die Einladung erneut senden', () => {
    api.resendInvitation(7).subscribe();

    const call = http.expectOne(`${API_URL}/admin/lecturers/7/invitation`);
    expect(call.request.method).toBe('POST');
    call.flush(null);
  });
});
