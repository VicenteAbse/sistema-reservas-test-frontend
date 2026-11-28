import { Pipe, PipeTransform } from '@angular/core';
import { ZONA_HORARIA } from '../../core/utils/fechas';

export type FormatoFecha = 'fechaLarga' | 'fecha' | 'fechaCorta' | 'hora' | 'fechaHora' | 'diaMes';

const OPCIONES: Record<FormatoFecha, Intl.DateTimeFormatOptions> = {
  fechaLarga: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  fecha: { weekday: 'short', day: 'numeric', month: 'short' },
  fechaCorta: { day: '2-digit', month: '2-digit', year: 'numeric' },
  hora: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  fechaHora: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  diaMes: { weekday: 'long', day: 'numeric', month: 'long' },
};

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Formatea fechas en español de Chile y SIEMPRE en hora de Santiago, sin importar
 * la zona horaria del navegador. Acepta instantes ISO o fechas locales "yyyy-MM-dd".
 */
export function formatearFecha(valor: string | Date | null | undefined, formato: FormatoFecha = 'fecha'): string {
  if (!valor) return '';
  // Una fecha local "yyyy-MM-dd" no tiene zona: se formatea tal cual (como UTC para no desplazarla).
  const esFechaLocal = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);
  const fecha = esFechaLocal ? new Date(`${valor}T12:00:00Z`) : new Date(valor);
  const zona = esFechaLocal ? 'UTC' : ZONA_HORARIA;
  const clave = `${formato}|${zona}`;
  let formatter = formatters.get(clave);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('es-CL', { ...OPCIONES[formato], timeZone: zona });
    formatters.set(clave, formatter);
  }
  return formatter.format(fecha);
}

@Pipe({ name: 'fechaCl' })
export class FechaClPipe implements PipeTransform {
  transform(valor: string | Date | null | undefined, formato: FormatoFecha = 'fecha'): string {
    return formatearFecha(valor, formato);
  }
}
