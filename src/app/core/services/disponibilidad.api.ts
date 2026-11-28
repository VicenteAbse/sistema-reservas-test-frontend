import { Observable } from 'rxjs';
import { HorarioDisponible } from '../models';

/** Consulta de disponibilidad para el flujo de reserva. */
export abstract class DisponibilidadApi {
  /** GET /servicios/{id}/disponibilidad/dias?desde&hasta — fechas con al menos un horario libre. */
  abstract diasDisponibles(servicioId: number, desde: string, hasta: string): Observable<string[]>;
  /** GET /servicios/{id}/disponibilidad?fecha — horarios libres de una fecha. */
  abstract horariosDisponibles(servicioId: number, fecha: string): Observable<HorarioDisponible[]>;
}
