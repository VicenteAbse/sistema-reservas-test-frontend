import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const SOLO_DIGITOS = /\D/g;

/**
 * Normaliza un teléfono chileno a E.164 (+56XXXXXXXXX).
 * Acepta "+56 9 1234 5678", "56912345678", "9 1234 5678", "912345678", "22 345 6789".
 * Devuelve null si no es un número chileno válido (9 dígitos, que no empiece con 0 o 1).
 */
export function normalizarTelefonoCl(valor: string | null | undefined): string | null {
  if (!valor) return null;
  let digitos = valor.replace(SOLO_DIGITOS, '');
  if (digitos.length === 11 && digitos.startsWith('56')) {
    digitos = digitos.slice(2);
  }
  return /^[2-9]\d{8}$/.test(digitos) ? `+56${digitos}` : null;
}

/** Valida un teléfono chileno (móvil o fijo). Error: `{ telefono: true }`. */
export const telefonoChileno: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = control.value as string | null;
  if (!valor) return null; // de lo obligatorio se encarga Validators.required
  return normalizarTelefonoCl(valor) ? null : { telefono: true };
};

/** Nombre y apellido: letras (con tildes), espacios, apóstrofe y guion; al menos dos palabras. */
export const nombreCompleto: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = (control.value as string | null)?.trim();
  if (!valor) return null;
  const valido = /^[\p{L}][\p{L}'\- ]*$/u.test(valor) && valor.split(/\s+/).length >= 2;
  return valido ? null : { nombreCompleto: true };
};

/** Email con dominio y TLD (Validators.email acepta "a@b"). Error: `{ email: true }`. */
export const emailEstricto: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const valor = (control.value as string | null)?.trim();
  if (!valor) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor) ? null : { email: true };
};
