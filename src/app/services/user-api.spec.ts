import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { User } from '../models/user';
import { API_URL } from './api.config';
import { UserApi } from './user-api';

describe('UserApi', () => {
  it('sollte Name und Rollen des angemeldeten Kontos laden', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const user: User = { username: 'Test Lehrende', roles: ['LECTURER', 'ADMIN'] };
    let result: User | undefined;

    TestBed.inject(UserApi).getCurrentUser().subscribe((value) => (result = value));

    const request = http.expectOne(`${API_URL}/users/me`);
    expect(request.request.method).toBe('GET');
    request.flush(user);
    expect(result).toEqual(user);
    http.verify();
  });
});
