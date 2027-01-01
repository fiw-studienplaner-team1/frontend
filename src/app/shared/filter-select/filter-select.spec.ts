import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { FilterSelect } from './filter-select';

describe('FilterSelect', () => {
  let fixture: ComponentFixture<FilterSelect<string>>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(FilterSelect<string>);
    fixture.componentRef.setInput('selectId', 'status');
    fixture.componentRef.setInput('label', 'Status');
    fixture.componentRef.setInput('options', [{ value: 'ALL', label: 'Alle' }, { value: 'ACTIVE', label: 'Aktiv' }]);
    fixture.componentRef.setInput('value', 'ALL');
    fixture.detectChanges();
  });

  it('sollte die Auswahl zeigen und Aenderungen melden', async () => {
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
    expect(await select.getValueText()).toBe('Alle');

    await select.clickOptions({ text: 'Aktiv' });
    expect(fixture.componentInstance.value()).toBe('ACTIVE');
  });

  it('sollte die Beschriftung immer fuer Screenreader und nur auf Wunsch sichtbar zeigen', () => {
    expect(el().querySelector('mat-select')!.getAttribute('aria-label')).toBe('Status');
    expect(el().querySelector('.label')).toBeNull();

    fixture.componentRef.setInput('showLabel', true);
    fixture.detectChanges();
    expect(el().querySelector('.label')!.textContent).toBe('Status');
  });
});
