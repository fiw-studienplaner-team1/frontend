import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LoadStatus } from '../../models/load-status';
import { FilterList } from './filter-list';

// Kleine Seite, die den Baustein so einbindet wie Pruefungsversuche und Benutzer & Rollen
@Component({
  imports: [FilterList],
  template: `
    <app-filter-list label="Module" [status]="status()" [(search)]="search" searchPlaceholder="Name"
      searchLabel="Modul suchen" [hasActiveFilter]="search() !== ''" [showLabels]="showLabels()"
      [countText]="countText()" [collapsingArea]="collapsingArea()" (resetFilters)="search.set('')">
      <span filter class="my-filter">Filter</span>
      <p class="my-entry">Eintrag</p>
    </app-filter-list>
  `,
})
class TestPage {
  status = signal<LoadStatus>('ok');
  search = signal('');
  showLabels = signal(false);
  countText = signal<string | undefined>(undefined);
  collapsingArea = signal<HTMLElement | undefined>(undefined);
}

describe('FilterList', () => {
  let fixture: ComponentFixture<TestPage>;
  const el = () => fixture.nativeElement as HTMLElement;
  const list = () => fixture.debugElement.query(By.directive(FilterList)).componentInstance as FilterList;
  const resetButton = () => el().querySelector<HTMLButtonElement>('.reset')!;

  beforeEach(() => {
    fixture = TestBed.createComponent(TestPage);
    fixture.detectChanges();
  });

  it('sollte Filter in den Kopf und alles andere in die Liste setzen', () => {
    expect(el().querySelector('.filters .my-filter')).not.toBeNull();
    expect(el().querySelector('.list .my-entry')).not.toBeNull();
    expect(el().querySelector('mat-card')!.getAttribute('aria-label')).toBe('Module');
  });

  it.each<[LoadStatus, string]>([
    ['loading', 'Module werden geladen …'],
    ['error', 'Die Module konnten nicht geladen werden.'],
  ])('sollte bei %s nur den Hinweis zeigen', (status, text) => {
    fixture.componentInstance.status.set(status);
    fixture.detectChanges();

    expect(el().textContent).toContain(text);
    expect(el().querySelector('.my-entry')).toBeNull();
    expect(el().querySelector('input')).toBeNull();
  });

  it('sollte den Suchtext melden und das Zuruecksetzen erst mit aktivem Filter erlauben', () => {
    expect(resetButton().getAttribute('aria-disabled')).toBe('true');

    const input = el().querySelector('input')!;
    input.value = 'prog';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.search()).toBe('prog');
    expect(resetButton().getAttribute('aria-disabled')).not.toBe('true');

    resetButton().click();
    fixture.detectChanges();
    expect(input.value).toBe('');
  });

  it('sollte Beschriftung und Anzahl nur auf Wunsch zeigen', () => {
    expect(el().textContent).not.toContain('Suchen');

    fixture.componentInstance.showLabels.set(true);
    fixture.componentInstance.countText.set('1 von 3 Modulen');
    fixture.detectChanges();

    expect(el().textContent).toContain('Suchen');
    expect(el().querySelector('[role=status]')!.textContent).toBe('1 von 3 Modulen');
  });

  describe('beim Scrollen', () => {
    const head = { offsetHeight: 150 } as HTMLElement;
    const scrollTo = (scrollTop: number, scrollHeight = 2000) =>
      list().onListScroll({ scrollTop, scrollHeight, clientHeight: 400 } as HTMLElement, head);
    const hidden = () => list().headHidden();

    it('verschwindet der Kopf beim Runterscrollen und erscheint beim Hochscrollen und ganz oben', () => {
      scrollTo(100);
      expect(hidden()).toBe(true);
      scrollTo(95); // kleines Zittern
      expect(hidden()).toBe(true);
      scrollTo(60);
      expect(hidden()).toBe(false);
      scrollTo(200);
      scrollTo(0);
      expect(hidden()).toBe(false);
    });

    it('bleibt der Kopf am Ende der Liste ausgeblendet, auch wenn sie durch den Platzgewinn zurueckrutscht', () => {
      scrollTo(1600);
      scrollTo(1450, 1850);
      expect(hidden()).toBe(true);
    });

    it('bleibt der Kopf bei kurzen Listen sichtbar', () => {
      scrollTo(100, 500);
      expect(hidden()).toBe(false);
    });

    it('meldet scrolled, bis man wieder ganz oben ist', () => {
      scrollTo(300);
      expect(list().scrolled()).toBe(true);
      scrollTo(100);
      expect(list().scrolled()).toBe(true);
      scrollTo(0);
      expect(list().scrolled()).toBe(false);
    });

    it('klappt den Bereich nur ein, wenn danach noch etwas zu scrollen ist', () => {
      fixture.componentInstance.collapsingArea.set({ offsetHeight: 50 } as HTMLElement);
      fixture.detectChanges();

      scrollTo(20, 460); // 60 zu scrollen, 74 wuerden frei
      expect(list().scrolled()).toBe(false);
      scrollTo(40, 500); // 100 zu scrollen: Bereich klappt ein, der Kopf (150) bleibt
      expect(list().scrolled()).toBe(true);
      expect(hidden()).toBe(false);
    });

    // Liste, deren Oberkante sich beim Ein- und Ausklappen verschiebt
    const movingList = (scrollTop: number) => {
      const element = { scrollTop, scrollHeight: 2000, clientHeight: 400, top: 0 };
      return Object.assign(element, { getBoundingClientRect: () => ({ top: element.top }) as DOMRect });
    };

    it('haelt die Eintraege beim Ein- und Ausklappen an ihrer Stelle', () => {
      const moving = movingList(300);
      const element = moving as unknown as HTMLElement;
      list().keepEntriesInPlace(element);
      list().onListScroll(element, head);

      moving.top = -50; // Liste rueckt 50 nach oben
      list().keepEntriesInPlace(element);
      expect(moving.scrollTop).toBe(250);

      list().onListScroll(element, head); // das eigene Zurueckscrollen ist kein Hochscrollen
      expect(hidden()).toBe(true);

      moving.top = 0;
      list().keepEntriesInPlace(element);
      expect(moving.scrollTop).toBe(300);
    });

    it('zeigt nach dem Einklappen den ersten Eintrag und klappt nicht sofort wieder aus', () => {
      const moving = movingList(20);
      const element = moving as unknown as HTMLElement;
      list().keepEntriesInPlace(element);
      list().onListScroll(element, head);

      moving.top = -200;
      list().keepEntriesInPlace(element);
      list().onListScroll(element, head);
      expect(moving.scrollTop).toBe(1);
      expect(list().scrolled()).toBe(true);

      moving.scrollTop = 0;
      list().onListScroll(element, head);
      expect(list().scrolled()).toBe(false);
    });
  });
});
