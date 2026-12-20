import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Dashboard } from './dashboard';
import { User } from '../../models/user';
import { API_URL } from '../../services/api.config';

const USER_URL = `${API_URL}/users/me`;

// TODO: Tests reparieren: /modules, /exam-attempts/by-module und /semesterplans per expectOne beantworten
//  und provideRouter([]) ergaenzen (fuer den Button "Semester planen"). Danach Tests fuer Leiste und Kacheln.
describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let httpMock: HttpTestingController;

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Dashboard);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges(); // startet ngOnInit und damit die Anfrage an /users/me
  });

  // Prueft nach jedem Test, dass keine unerwartete Anfrage offen geblieben ist
  afterEach(() => httpMock.verify());

  it('sollte beim Oeffnen das angemeldete Konto per GET laden', () => {
    const req = httpMock.expectOne(USER_URL);
    expect(req.request.method).toBe('GET');
    req.flush({ username: 'Lea' } satisfies User);
  });

  it('sollte waehrend des Ladens "Hallo!" ohne Namen zeigen', () => {
    expect(text()).toContain('Hallo!');
    httpMock.expectOne(USER_URL);
  });

  it('sollte nach dem Laden den Namen in der Begruessung zeigen', () => {
    httpMock.expectOne(USER_URL).flush({ username: 'Lea' } satisfies User);
    fixture.detectChanges();

    expect(text()).toContain('Hallo Lea!');
    expect(fixture.componentInstance.status()).toBe('ok');
  });

  it('sollte bei einem Fehler weiter "Hallo!" zeigen und den Status auf error setzen', () => {
    httpMock.expectOne(USER_URL).flush('Fehler', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Hallo!');
    expect(fixture.componentInstance.status()).toBe('error');
  });
});
