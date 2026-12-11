import { HttpRequest, HttpResponse, HttpInterceptorFn } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { authInterceptor } from './auth-interceptor';
import { AuthService } from './auth-service';
import {API_URL} from '../api.config';


describe('authInterceptor', () => {
  const authMock: {
    getToken: () => string;
    logout: (reason: 'manual' | 'expired') => void;
  } = {
    getToken: () => 'test-token',
    logout: (_reason: 'manual' | 'expired') => undefined,
  };

  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => authInterceptor(req, next));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{
        provide: AuthService,
        useValue: authMock,
      }],
    });
  });

  it('sollte den Token an das eigene Backend anhaengen', () => {
    const request = new HttpRequest('GET', `${API_URL}/module`);
    let forwarded: HttpRequest<unknown> | undefined;

    interceptor(request, (req) => {
      forwarded = req;
      return of(new HttpResponse({ status: 200 }));
    }).subscribe();

    expect(forwarded?.headers.get('Authorization')).toBe('Bearer test-token');
  });

  it('sollte den Token nicht an fremde Adressen senden', () => {
    const request = new HttpRequest('GET', 'https://example.com');
    let forwarded: HttpRequest<unknown> | undefined;

    interceptor(request, (req) => {
      forwarded = req;
      return of(new HttpResponse({ status: 200 }));
    }).subscribe();

    expect(forwarded?.headers.has('Authorization')).toBe(false);
  });

  it('sollte bei 401 ausserhalb der Auth-Routen den abgelaufenen Logout ausloesen', () => {
    let reason: 'manual' | 'expired' | undefined;
    authMock.logout = (value: 'manual' | 'expired') => { reason = value; };
    const request = new HttpRequest('GET', `${API_URL}/module`);

    interceptor(request, () => throwError(() => ({ status: 401 }))).subscribe({
      error: () => undefined,
    });

    expect(reason).toBe('expired');
  });
});
