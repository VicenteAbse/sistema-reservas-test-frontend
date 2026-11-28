import { Pipe, PipeTransform } from '@angular/core';

/** 90 → "1 h 30 min", 60 → "1 h", 45 → "45 min". */
export function formatearDuracion(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

@Pipe({ name: 'duracion' })
export class DuracionPipe implements PipeTransform {
  transform(minutos: number | null | undefined): string {
    return minutos ? formatearDuracion(minutos) : '';
  }
}
