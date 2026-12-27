import { FormControl, FormGroup } from '@angular/forms';
import { aplicarErroresServidor } from './errores-formulario';

describe('aplicarErroresServidor', () => {
  const crear = () => new FormGroup({ email: new FormControl('a@b.cl'), nombre: new FormControl('Ana Pérez') });

  it('marca el control con el mensaje y lo limpia cuando el usuario lo edita', () => {
    const form = crear();
    const resto = aplicarErroresServidor(form, [{ campo: 'cliente.email', mensaje: 'El dominio no existe' }], (c) =>
      c.replace('cliente.', ''),
    );
    expect(resto).toEqual([]);
    expect(form.controls.email.getError('servidor')).toBe('El dominio no existe');
    expect(form.controls.email.touched).toBe(true);
    expect(form.invalid).toBe(true);

    form.controls.email.setValue('otro@correo.cl');
    expect(form.valid).toBe(true);
  });

  it('devuelve los mensajes de campos que no están en el formulario', () => {
    expect(aplicarErroresServidor(crear(), [{ campo: 'diasSemana', mensaje: 'Elige al menos un día' }])).toEqual([
      'Elige al menos un día',
    ]);
  });
});
