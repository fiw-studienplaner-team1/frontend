import { TestBed } from '@angular/core/testing';
import { DragState } from './drag-state';

describe('DragState', () => {
  function setup(): DragState {
    TestBed.configureTestingModule({});
    return TestBed.inject(DragState);
  }

  it('ist zu Beginn nicht am Ziehen', () => {
    const dragState = setup();
    expect(dragState.isDragging()).toBe(false);
  });

  it('startDragging() setzt isDragging() auf true', () => {
    const dragState = setup();
    dragState.startDragging();
    expect(dragState.isDragging()).toBe(true);
  });

  it('stopDragging() setzt isDragging() wieder auf false', () => {
    const dragState = setup();
    dragState.startDragging();
    dragState.stopDragging();
    expect(dragState.isDragging()).toBe(false);
  });

  it('ist als Singleton ueber mehrere Injektionspunkte hinweg derselbe Zustand', () => {
    const dragState = setup();
    const other = TestBed.inject(DragState);
    dragState.startDragging();
    expect(other.isDragging()).toBe(true);
  });
});