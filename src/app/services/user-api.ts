import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { User } from '../models/user';
import { API_URL } from './api.config';

@Service()
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/users`;

  // Name und Rollen des angemeldeten Kontos. Wer das ist, erkennt das Backend am Token.
  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/me`);
  }
}
