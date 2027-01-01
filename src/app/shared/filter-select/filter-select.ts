import { Component, input, model } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

export interface FilterOption<T> {
  value: T;
  label: string;
}

// Auswahlfeld zum Filtern oder Sortieren einer Liste, gedacht fuer FilterList:
// <app-filter-select filter selectId="status" label="Status" [options]="..." [(value)]="statusFilter" />
@Component({
  selector: 'app-filter-select',
  imports: [MatFormFieldModule, MatSelectModule],
  templateUrl: './filter-select.html',
  styleUrl: './filter-select.css',
  host: { '[class.labeled]': 'showLabel()' },
})
export class FilterSelect<T> {
  selectId = input.required<string>();
  label = input.required<string>();
  options = input.required<FilterOption<T>[]>();
  value = model.required<T>();
  // true: graues Feld mit Beschriftung darueber (am Handy ausgeblendet, damit Platz fuer die Liste bleibt). false: gruenes Feld, die Beschriftung hoeren nur Screenreader
  showLabel = input(false);
}
