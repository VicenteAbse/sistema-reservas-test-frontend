import { FormGroup } from '@angular/forms';
import { ErrorCampo } from './api-error';

/**
 * Muestra en el formulario los errores por campo que devolvió el backend (`ProblemDetail.errores`).
 * Cada control queda con el error `{ servidor: mensaje }`, que desaparece solo cuando el usuario lo edita.
 *
 * @param nombreControl traduce el campo de la API al control del formulario (por defecto, el mismo nombre).
 * @returns los mensajes que no corresponden a ningún control, para mostrarlos como error general.
 */
export function aplicarErroresServidor(
  form: FormGroup,
  errores: ErrorCampo[],
  nombreControl: (campo: string) => string = (campo) => campo,
): string[] {
  const sinControl: string[] = [];
  for (const { campo, mensaje } of errores) {
    const control = form.get(nombreControl(campo));
    if (control) {
      control.setErrors({ servidor: mensaje });
      control.markAsTouched();
    } else {
      sinControl.push(mensaje);
    }
  }
  return sinControl;
}
