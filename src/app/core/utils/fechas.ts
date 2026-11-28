import { TZDate } from '@date-fns/tz';
import { addDays, format, formatISO, parseISO } from 'date-fns';

/** Zona horaria del negocio. Todas las fechas se muestran en esta zona. */
export const ZONA_HORARIA = 'America/Santiago';

const fechaIsoFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const horaFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA_HORARIA,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Fecha local de Santiago ("yyyy-MM-dd") de un instante. */
export function fechaEnSantiago(instante: string | Date): string {
  return fechaIsoFormatter.format(typeof instante === 'string' ? new Date(instante) : instante);
}

/** Hora local de Santiago ("HH:mm") de un instante. */
export function horaEnSantiago(instante: string | Date): string {
  return horaFormatter.format(typeof instante === 'string' ? new Date(instante) : instante);
}

/** Fecha de hoy en Santiago ("yyyy-MM-dd"). */
export function hoyEnSantiago(ahora: Date = new Date()): string {
  return fechaEnSantiago(ahora);
}

/**
 * Construye el instante ISO-8601 con offset de una fecha y hora locales de Santiago.
 * Ej: ("2026-12-02", "10:00") → "2026-12-02T10:00:00-03:00". Respeta el horario de verano.
 */
export function instanteSantiago(fecha: string, hora: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const [hh, mm] = hora.split(':').map(Number);
  return formatISO(new TZDate(anio, mes - 1, dia, hh, mm, ZONA_HORARIA));
}

/** Suma minutos a un instante y lo devuelve en ISO con offset de Santiago. */
export function sumarMinutos(instante: string, minutos: number): string {
  const fecha = new Date(new Date(instante).getTime() + minutos * 60_000);
  return formatISO(new TZDate(fecha, ZONA_HORARIA));
}

/** Instante actual como ISO con offset de Santiago. */
export function ahoraIso(ahora: Date = new Date()): string {
  return formatISO(new TZDate(ahora, ZONA_HORARIA));
}

/** Date (día de calendario elegido en un datepicker) → "yyyy-MM-dd". */
export function aFechaLocal(fecha: Date): string {
  return format(fecha, 'yyyy-MM-dd');
}

/** "yyyy-MM-dd" → Date a medianoche local (para datepickers). */
export function deFechaLocal(fecha: string): Date {
  return parseISO(fecha);
}

/** Suma días a una fecha local "yyyy-MM-dd". */
export function sumarDias(fecha: string, dias: number): string {
  return aFechaLocal(addDays(deFechaLocal(fecha), dias));
}

/** Día de la semana ISO (1 = lunes … 7 = domingo) de una fecha local "yyyy-MM-dd". */
export function diaSemanaIso(fecha: string): number {
  const dia = deFechaLocal(fecha).getDay();
  return dia === 0 ? 7 : dia;
}

/** Lista de fechas locales entre `desde` y `hasta` (ambas inclusive). */
export function rangoFechas(desde: string, hasta: string): string[] {
  const fechas: string[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    fechas.push(f);
  }
  return fechas;
}

/** "HH:mm" → minutos desde medianoche. */
export function horaAMinutos(hora: string): number {
  const [hh, mm] = hora.split(':').map(Number);
  return hh * 60 + mm;
}

/** Minutos desde medianoche → "HH:mm". */
export function minutosAHora(minutos: number): string {
  const hh = Math.floor(minutos / 60);
  const mm = minutos % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
