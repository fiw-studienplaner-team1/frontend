import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Account, LecturerRequest } from '../models/account';
import { API_URL } from './api.config';

// Konten verwalten, nur fuer Admins (sonst antwortet das Backend mit 403)
@Service()
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/admin`;

  getAllAccounts(): Observable<Account[]> {
    return this.http.get<Account[]>(`${this.baseUrl}/users`);
  }

  // Legt das Konto an und verschickt die Einladung. 409 = E-Mail-Adresse gibt es schon.
  createLecturer(request: LecturerRequest): Observable<Account> {
    return this.http.post<Account>(`${this.baseUrl}/lecturers`, request);
  }

  // Verschickt einen neuen Link, der alte gilt danach nicht mehr
  resendInvitation(userId: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/lecturers/${userId}/invitation`, null);
  }
}
