import { Component, effect, ElementRef, input, model, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { LoadStatus } from '../../models/load-status';

// Karte mit Suche, Filtern und einer Liste, in der nur die Liste scrollt (Pruefungsversuche, Benutzer & Rollen).
// Gesucht und gefiltert wird auf der Seite, hier liegen nur Aufbau und Scrollverhalten.
// Filter bekommen das Attribut "filter", alles andere landet in der Liste:
// <app-filter-list label="Module" [status]="status()" [(search)]="search" ...>
//   <app-filter-select filter ... />
//   <ul class="pi-list"> ... </ul>
// </app-filter-list>
// Die Seite braucht aussen die Klassen "pi-content list-page" (styles.css), damit die Karte den Platz ausfuellt.
@Component({
  selector: 'app-filter-list',
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './filter-list.html',
  styleUrl: './filter-list.css',
})
export class FilterList {
  label = input.required<string>(); // was die Liste zeigt, im Plural, z. B. "Module"
  status = input.required<LoadStatus>();
  search = model.required<string>();
  searchPlaceholder = input.required<string>();
  searchLabel = input.required<string>(); // fuer Screenreader
  hasActiveFilter = input.required<boolean>();
  resetFilters = output<void>();

  // true: Beschriftung ueber der Suche (nicht am Handy), Anzahl und Zuruecksetzen unter den Filtern
  showLabels = input(false);
  countText = input<string>(); // z. B. "3 von 8 Konten"

  // Bereich ueber der Karte, den die Seite einklappt, sobald scrolled true ist
  collapsingArea = input<HTMLElement>();

  // Handy: Kopf der Liste (Suche und Filter) beim Runterscrollen ausblenden, beim Hochscrollen wieder zeigen.
  // Wirkt nur dort, wo .list-head--hidden im CSS etwas aendert (schmale Bildschirme).
  headHidden = signal(false);
  // Erst ganz oben wieder false, damit collapsingArea beim Hochscrollen nicht staendig auf- und zuklappt
  scrolled = signal(false);
  private lastScrollTop = 0; // Vergleichswert fuer die Scrollrichtung
  private position = 0; // zuletzt bekannte Scrollposition
  private listTop = 0; // Abstand der Liste zum oberen Fensterrand
  private listRef = viewChild<ElementRef<HTMLElement>>('list');

  constructor() {
    // Beim Ein- und Ausklappen aendert sich die Hoehe der Liste, in jedem Schritt der Animation
    effect((onCleanup) => {
      const list = this.listRef()?.nativeElement;
      if (!list || typeof ResizeObserver === 'undefined') return; // in den Tests gibt es keinen ResizeObserver
      this.listTop = list.getBoundingClientRect().top;
      const observer = new ResizeObserver(() => this.keepEntriesInPlace(list));
      observer.observe(list);
      onCleanup(() => observer.disconnect());
    });
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  onListScroll(list: HTMLElement, head: HTMLElement): void {
    const top = list.scrollTop;
    const maxTop = list.scrollHeight - list.clientHeight;
    this.position = top;
    if (top <= 0) {
      this.lastScrollTop = 0;
      this.headHidden.set(false);
      this.scrolled.set(false);
      return;
    }
    const distance = top - this.lastScrollTop;
    if (Math.abs(distance) < 10) return; // kleines Zittern des Fingers ignorieren
    this.lastScrollTop = top;

    if (distance > 0) {
      // Eingeklappt wird nur, wenn es danach noch etwas zu scrollen gibt. Bei wenigen Eintraegen bleibt alles stehen.
      // 24 und 14: Abstaende unter dem Bereich und unter dem Kopf, die auch wegfallen
      const areaHeight = this.scrolled() ? 0 : (this.collapsingArea()?.offsetHeight ?? 0) + 24;
      if (maxTop > areaHeight) this.scrolled.set(true);
      if (maxTop > areaHeight + head.offsetHeight + 14) this.headHidden.set(true);
    } else if (top < maxTop - 1) {
      // Ganz unten rutscht die Liste beim Ausblenden von selbst zurueck, das ist kein Hochscrollen
      this.headHidden.set(false);
    }
  }

  // Rueckt die Liste beim Einklappen nach oben (oder beim Ausklappen nach unten), wird um genauso viel
  // zurueckgescrollt. So bleiben die Eintraege an ihrer Stelle, statt oben oder unten aus dem Bild zu rutschen.
  keepEntriesInPlace(list: HTMLElement): void {
    const listTop = list.getBoundingClientRect().top;
    const moved = listTop - this.listTop;
    this.listTop = listTop;
    if (moved === 0 || this.position <= 0) return;

    const before = this.position;
    // Mindestens 1: Bei 0 wuerde onListScroll sofort wieder alles ausklappen
    list.scrollTop = Math.max(1, before + moved);
    this.position = list.scrollTop;
    this.lastScrollTop += this.position - before;
  }
}
