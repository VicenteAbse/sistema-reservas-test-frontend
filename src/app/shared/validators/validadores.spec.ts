import { FormControl } from '@angular/forms';
import { emailEstricto, nombreCompleto, normalizarTelefonoCl, telefonoChileno } from './validadores';

describe('validadores', () => {
  it.each([
    ['+56 9 1234 5678', '+56912345678'],
    ['912345678', '+56912345678'],
    ['56912345678', '+56912345678'],
    ['9-1234-5678', '+56912345678'],
    ['22 345 6789', '+56223456789'],
  ])('normaliza el teléfono %s', (entrada, esperado) => {
    expect(normalizarTelefonoCl(entrada)).toBe(esperado);
  });

  it.each(['1234', '012345678', '+54 9 11 1234 5678', '9123456789'])('rechaza el teléfono %s', (valor) => {
    expect(normalizarTelefonoCl(valor)).toBeNull();
    expect(telefonoChileno(new FormControl(valor))).toEqual({ telefono: true });
  });

  it('nombreCompleto exige nombre y apellido con letras', () => {
    expect(nombreCompleto(new FormControl('María José Núñez'))).toBeNull();
    expect(nombreCompleto(new FormControl("Ana O'Higgins-Pérez"))).toBeNull();
    expect(nombreCompleto(new FormControl('Ana'))).toEqual({ nombreCompleto: true });
    expect(nombreCompleto(new FormControl('Ana 123'))).toEqual({ nombreCompleto: true });
  });

  it('emailEstricto exige dominio con TLD', () => {
    expect(emailEstricto(new FormControl('ana@correo.cl'))).toBeNull();
    expect(emailEstricto(new FormControl('ana@correo'))).toEqual({ email: true });
  });

  it('los vacíos los valida Validators.required', () => {
    expect(telefonoChileno(new FormControl(''))).toBeNull();
    expect(nombreCompleto(new FormControl(''))).toBeNull();
  });
});
