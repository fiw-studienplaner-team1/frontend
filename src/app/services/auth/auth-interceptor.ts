import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth-service';
import {API_URL} from '../api.config';

// Ein Interceptor ist ein Abfangpunkt fuer alle HTTP-Anfragen und -Antworten.
// Jede Anfrage, die ueber HttpClient rausgeht, laeuft hier durch, bevor sie das Backend erreicht, und jede Antwort, bevor sie bei der Komponente ankommt. 
// So muss nicht jeder Service den Token selbst mitschicken. (im BE ist das equivalent der JWTAuthFilter, der den Token aus dem Header prueft)
//   Hinweg:    Token als "Authorization: Bearer <token>" an die Anfrage haengen
//   Rueckweg:  bei 401 (Token abgelaufen/ungueltig) automatisch abmelden
// Registriert wird er einmal in app.config.ts mit provideHttpClient(withInterceptors([...])).
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const isOwnApi = request.url.startsWith(API_URL);
  const isAuthCall = request.url.startsWith(`${API_URL}/auth/`);

  // Token nur an unser Backend schicken, nie an fremde Adressen nicht an Login/Registrierung
  const token = auth.getToken();
  if (token && isOwnApi && !isAuthCall) {
    request = request.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  return next(request).pipe(
    catchError((error) => {
      // 401 bei normalen Aufrufen: Token abgelaufen oder ungueltig -> abmelden.
      // Bei /auth/login und /auth/register heisst 401 nur "falsche Zugangsdaten".
      if (error.status === 401 && isOwnApi && !isAuthCall) {
        auth.logout('expired');
      }
      return throwError(() => error);
    })
  );
};