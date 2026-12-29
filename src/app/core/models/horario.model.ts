/** Horario reservable calculado por el backend para un servicio en una fecha. */
export interface HorarioDisponible {
  /** Instante ISO-8601 con offset, ej. "2026-12-02T10:00:00-03:00". */
  inicio: string;
  fin: string;
}

/** Bloque de atención definido por el administrador para un día. */
export interface BloqueHorario {
  id: number;
  /** Fecha local (America/Santiago), formato "yyyy-MM-dd". */
  fecha: string;
  /** Hora local "HH:mm". */
  horaInicio: string;
  horaFin: string;
}

/** Feriado nacional: sin atención por defecto, salvo que se agregue un bloque a mano. */
export interface Feriado {
  /** Fecha local "yyyy-MM-dd". */
  fecha: string;
  nombre: string;
}

/** Body de POST /admin/horarios. */
export type CrearBloqueRequest = Omit<BloqueHorario, 'id'>;

/** Body de POST /admin/horarios/lote: el mismo bloque para varios días de un rango. */
export interface CrearBloquesLoteRequest {
  desde: string;
  hasta: string;
  /** Días de la semana ISO-8601: 1 = lunes … 7 = domingo. */
  diasSemana: number[];
  horaInicio: string;
  horaFin: string;
}
