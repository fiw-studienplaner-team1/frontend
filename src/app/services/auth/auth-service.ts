import { Service, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import {API_URL} from '../api.config';
import { SemesterCycle } from '../../models/semester-plan';
import { StudyMode } from '../../models/user';
import { CurrentUser } from './current-user';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  matriculationCycle: SemesterCycle;
  matriculationYear: number;
  studyMode: StudyMode; // Pflichtfeld, ohne antwortet das Backend mit 400
  email: string;
  password: string;
  passwordRepeat: string;
}

export interface AcceptInvitationRequest {
  token: string; // aus dem Link der Einladungs-Mail
  password: string;
  passwordRepeat: string;
}

interface AuthResponse {
  token: string;
}

// manual = Userin hat auf Logout geklickt, expired = Token abgelaufen, 30 Min inaktiv oder 401
export type LogoutReason = 'manual' | 'expired';

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 Minuten
const CHECK_INTERVAL_MS = 30 * 1000;        // alle 30 Sekunden pruefen
const ACTIVITY_THROTTLE_MS = 5 * 1000;      // Aktivitaet hoechstens alle 5 Sekunden speichern
const ACTIVITY_EVENTS = ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'];

@Service()
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly currentUser = inject(CurrentUser);

  private token = signal<string | null>(null); // null = nicht eingeloggt, sonst JWT-Token

  // fuer Header und Login-Seite: "Du wurdest abgemeldet" / "Deine Sitzung ist abgelaufen"
  logoutReason = signal<LogoutReason | null>(null);

  isAuthenticated = computed(() => this.token() !== null); // eingeloggt wenn token vorhanden

  private checkTimer: ReturnType<typeof setInterval> | null = null;
  private lastActivityWritten = 0;
  private activityHandler = () => this.recordActivity(); 

  constructor() {
    // Beim Start/ reload: gespeicherte Sitzung nur uebernehmen, wenn sie noch gueltig ist
    const savedToken = localStorage.getItem('token');
    if (savedToken) {
      this.token.set(savedToken);
      if (this.hasValidSession()) {
        this.startWatching();
      }
    }
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/login`, request)
      .pipe(tap((response) => this.saveSession(response.token)));
  }

  // Legt nur das Konto an. Eingeloggt ist man erst nach der Bestaetigung der E-Mail-Adresse und dem Login.
  register(request: RegisterRequest): Observable<void> {
    return this.http
      .post<void>(`${API_URL}/auth/register`, request)
      .pipe(tap(() => this.logoutReason.set(null))); // sonst stuende "Du wurdest abgemeldet" ueber dem Hinweis
  }

  // Schickt das Token aus dem Link der Bestaetigungs-Mail ans Backend
  verifyEmail(token: string): Observable<void> {
    return this.http.post<void>(`${API_URL}/auth/verify-email`, { token });
  }

  // Fordert eine neue Bestaetigungs-Mail an, der alte Link gilt danach nicht mehr
  resendVerification(email: string): Observable<void> {
    return this.http.post<void>(`${API_URL}/auth/resend-verification`, { email });
  }

  // Legt ueber den Link aus der Einladungs-Mail das Passwort fest. Danach ist das Konto aktiv, aber man ist nicht eingeloggt.
  acceptInvitation(request: AcceptInvitationRequest): Observable<void> {
    return this.http.post<void>(`${API_URL}/auth/accept-invitation`, request);
  }

  // Logout: Token loeschen, Timer stoppen, LogoutReason setzen, Login-Seite aufrufen
  logout(reason: LogoutReason = 'manual'): void {
    this.stopWatching();
    this.token.set(null);
    this.currentUser.clear(); // sonst saehe das naechste Konto kurz die alte Navigation
    localStorage.removeItem('token');
    localStorage.removeItem('lastActivity');
    this.logoutReason.set(reason);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return this.token();
  }

  // Fuer Guard und Timer: Token vorhanden, nicht abgelaufen (8 h), nicht 30 Min inaktiv?
  // Ist eine Sitzung nicht mehr gueltig, wird hier automatisch ausgeloggt.
  hasValidSession(): boolean {
    const token = this.token();
    if (!token) {
      return false;
    }
    const expiry = this.getExpiry(token);
    const lastActivity = Number(localStorage.getItem('lastActivity') ?? 0);
    const tokenExpired = expiry === null || Date.now() >= expiry;
    const inactive = Date.now() - lastActivity > INACTIVITY_LIMIT_MS;

    if (tokenExpired || inactive) {
      this.logout('expired');
      return false;
    }
    return true;
  }

  private saveSession(token: string): void { // Token speichern, Timer starten, LogoutReason zuruecksetzen
    this.token.set(token);
    this.logoutReason.set(null);
    localStorage.setItem('token', token);
    localStorage.setItem('lastActivity', String(Date.now()));
    this.startWatching();
  }

  // ---------- Inaktivitaet ----------

  private startWatching(): void { // Event-Listener fuer Aktivitaet registrieren, Timer starten
    this.stopWatching();
    ACTIVITY_EVENTS.forEach((event) =>
      document.addEventListener(event, this.activityHandler, { passive: true })
    );
    this.checkTimer = setInterval(() => this.hasValidSession(), CHECK_INTERVAL_MS);
  }

  private stopWatching(): void { // Event-Listener fuer Aktivitaet entfernen, Timer stoppen
    ACTIVITY_EVENTS.forEach((event) =>
      document.removeEventListener(event, this.activityHandler)
    );
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }
  }

  private recordActivity(): void { // Aktivitaet speichern, aber nur alle 5 Sekunden, um localStorage nicht zu ueberlasten
    const now = Date.now();
    if (now - this.lastActivityWritten > ACTIVITY_THROTTLE_MS) {
      this.lastActivityWritten = now;
      localStorage.setItem('lastActivity', String(now));
    }
  }

  // ---------- JWT ----------

  // Ablaufzeit (in ms) aus dem Token lesen; der Payload ist base64url-kodiert
  private getExpiry(token: string): number | null {
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(payload)).exp * 1000;
    } catch {
      return null;
    }
  }
}
