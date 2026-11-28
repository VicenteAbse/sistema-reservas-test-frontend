import { formatearClp } from './clp.pipe';
import { formatearDuracion } from './duracion.pipe';
import { formatearFecha } from './fecha-cl.pipe';

describe('pipes', () => {
  it('clp: pesos chilenos sin decimales', () => {
    expect(formatearClp(32990)).toBe('$32.990');
    expect(formatearClp(1500000)).toBe('$1.500.000');
    expect(formatearClp(null)).toBe('');
  });

  it('duracion', () => {
    expect(formatearDuracion(45)).toBe('45 min');
    expect(formatearDuracion(60)).toBe('1 h');
    expect(formatearDuracion(90)).toBe('1 h 30 min');
  });

  it('fechaCl muestra la hora de Santiago aunque el instante venga en UTC', () => {
    expect(formatearFecha('2026-12-02T13:00:00Z', 'hora')).toBe('10:00');
    expect(formatearFecha('2026-07-02T14:00:00Z', 'hora')).toBe('10:00'); // invierno: UTC-4
  });

  it('fechaCl no desplaza las fechas locales yyyy-MM-dd', () => {
    expect(formatearFecha('2026-12-02', 'fechaCorta')).toBe('02-12-2026');
  });
});
