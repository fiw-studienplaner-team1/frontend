import { FormControl, FormGroup } from '@angular/forms';
import { EMAIL_PATTERN, NOT_BLANK_PATTERN, passwordsMatch } from './form-validators';

describe('form-validators', () => {
  it.each([
    ['anna.muster@htw-berlin.de', true],
    ['anna.muster', false],
    ['anna@htw', false],
    ['anna muster@htw-berlin.de', false],
  ])('sollte die E-Mail-Adresse "%s" pruefen', (email, valid) => {
    expect(EMAIL_PATTERN.test(email)).toBe(valid);
  });

  it('sollte nur Leerzeichen als leer erkennen', () => {
    expect(NOT_BLANK_PATTERN.test('   ')).toBe(false);
    expect(NOT_BLANK_PATTERN.test(' a ')).toBe(true);
  });

  it('sollte verschiedene Passwoerter melden', () => {
    const group = (password: string, passwordRepeat: string) =>
      new FormGroup({ password: new FormControl(password), passwordRepeat: new FormControl(passwordRepeat) });

    expect(passwordsMatch(group('geheim123', 'geheim123'))).toBeNull();
    expect(passwordsMatch(group('geheim123', 'geheim124'))).toEqual({ mismatch: true });
  });
});
