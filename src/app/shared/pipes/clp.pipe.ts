import { Pipe, PipeTransform } from '@angular/core';

const formato = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Formatea un monto en pesos chilenos sin decimales: 32990 → "$32.990". */
export function formatearClp(monto: number | null | undefined): string {
  return monto === null || monto === undefined ? '' : formato.format(monto);
}

@Pipe({ name: 'clp' })
export class ClpPipe implements PipeTransform {
  transform(monto: number | null | undefined): string {
    return formatearClp(monto);
  }
}
