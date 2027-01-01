import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

// Banner mit Planet oben auf einer Seite, fuer alle Seiten gleich.
// Inhalt zwischen den Tags steht rechts im Banner, z. B. ein Button:
// <app-page-banner eyebrow="Dein Studium" heading="Semesterplan"> ... </app-page-banner>
@Component({
  selector: 'app-page-banner',
  imports: [MatIconModule, MatTooltipModule],
  templateUrl: './page-banner.html',
  styleUrl: './page-banner.css',
})
export class PageBanner {
  eyebrow = input.required<string>(); // kleine Zeile ueber dem Titel
  heading = input.required<string>(); // nicht "title", sonst zeigt der Browser dafuer einen eigenen Tooltip
  subtitle = input<string>();
  stacked = input(false); // true: Inhalt auch am Desktop unter dem Text statt rechts
  info = input<string | null>(null); // Erklaerung als Tooltip am Info-Icon neben dem Titel, ohne Text kein Icon
}
