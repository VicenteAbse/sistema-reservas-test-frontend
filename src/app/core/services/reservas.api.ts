import { Observable } from 'rxjs';
import { CrearReservaRequest, EstadoReservaResponse, Reserva } from '../models';

/** Reservas del sitio público. */
export abstract class ReservasApi {
  /** POST /reservas — crea la reserva en estado PENDIENTE_PAGO. */
  abstract crear(request: CrearReservaRequest): Observable<Reserva>;
  /** GET /reservas/{id}/estado — estado público (para la página de resultado). */
  abstract consultarEstado(reservaId: string): Observable<EstadoReservaResponse>;
}
