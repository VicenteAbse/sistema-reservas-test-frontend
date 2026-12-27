import { Observable } from 'rxjs';
import { CrearReservaRequest, EstadoReservaResponse, Reserva } from '../models';

/** Reservas del sitio público. */
export abstract class ReservasApi {
  /** POST /reservas — crea la reserva en estado PENDIENTE_PAGO. */
  abstract crear(request: CrearReservaRequest): Observable<Reserva>;
  /**
   * GET /reservas/{id}/estado — estado público (para la página de resultado).
   * Se consulta en segundo plano: sus errores no muestran el aviso global, los maneja quien llama.
   */
  abstract consultarEstado(reservaId: string): Observable<EstadoReservaResponse>;
}
