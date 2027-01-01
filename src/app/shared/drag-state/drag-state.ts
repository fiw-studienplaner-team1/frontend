import { Injectable, signal } from '@angular/core';

// Auf dem Handy startet das Ziehen erst nach kurzem Gedrueckthalten (in ms). Sonst wuerde jedes Wischen ueber eine
// Modulkachel ein Modul ziehen, statt die Liste zu scrollen. Mit der Maus geht es sofort los.
export const DRAG_START_DELAY = { touch: 250, mouse: 0 };

// "Wird gerade irgendwo in den Semesterplaenen ein Modul gezogen?"
// Wird gebraucht, weil Angular CDK beim Reinziehen (anders als beim Ziehen eines deaktivierten
// cdkDrag-Elements - in unseren Fall den Modulen aus einem gesperrten Semesterplan) 
// keine eigene Moeglichkeit bietet, die Hover-Reaktion fremder Elemente waehrend eines aktiven 
// Drags zu unterdruecken.Jede Drag-Quelle (Modulkatalog, Semesterkacheln) meldet sich hier 
// beim Start/Ende eines Drags an; jeder Semesterplan liest isDragging(), um ihren Inhalt waehrend 
// eines fremden Drags per pointer-events: none unempfindlich gegenueber Hover/Klicks zu machen, 
// wenn sie gesperrt ist.
@Injectable({ providedIn: 'root' })
export class DragState {
  readonly isDragging = signal(false);

  startDragging(): void {
    this.isDragging.set(true);
  }

  stopDragging(): void {
    this.isDragging.set(false);
  }
}