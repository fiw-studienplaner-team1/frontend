import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PASSWORD_VALIDATORS, passwordsMatch } from '../form-validators/form-validators';
import { PasswordFields } from './password-fields';

@Component({
  imports: [ReactiveFormsModule, PasswordFields],
  template: `
    <form [formGroup]="form">
      <app-password-fields [password]="form.controls.password" [passwordRepeat]="form.controls.passwordRepeat" />
      <button type="submit">Speichern</button>
    </form>
  `,
})
class TestPage {
  form = new FormGroup(
    {
      password: new FormControl('', { nonNullable: true, validators: PASSWORD_VALIDATORS }),
      passwordRepeat: new FormControl('', { nonNullable: true, validators: Validators.required }),
    },
    { validators: passwordsMatch },
  );
}

describe('PasswordFields', () => {
  let fixture: ComponentFixture<TestPage>;
  const el = () => fixture.nativeElement as HTMLElement;

  // Tippt beide Passwoerter ein und schickt das Formular ab
  function submit(password: string, passwordRepeat: string): void {
    fixture = TestBed.createComponent(TestPage);
    fixture.detectChanges();
    const inputs = el().querySelectorAll('input');
    [password, passwordRepeat].forEach((value, index) => {
      inputs[index].value = value;
      inputs[index].dispatchEvent(new Event('input'));
      inputs[index].dispatchEvent(new Event('blur'));
    });
    el().querySelector('button')!.click();
    fixture.detectChanges();
  }

  const errors = () => Array.from(el().querySelectorAll('mat-error')).map((error) => error.textContent!.trim());

  it.each([
    ['', '', ['Bitte ein Passwort eingeben.', 'Bitte das Passwort wiederholen.']],
    ['kurz', 'kurz', ['Mindestens 8 Zeichen.']],
    ['a'.repeat(65), 'a'.repeat(65), ['Höchstens 64 Zeichen.']],
    ['geheim123', 'geheim124', ['Die Passwörter stimmen nicht überein.']],
    ['geheim123', 'geheim123', []],
  ])('sollte die passenden Fehler zeigen (%#)', (password, repeat, expected) => {
    submit(password, repeat);

    expect(errors()).toEqual(expected);
    expect(fixture.componentInstance.form.valid).toBe(expected.length === 0);
  });
});
