import { Observable } from 'rxjs';
import { IniciarPagoResponse, MetodoPago } from '../models';

/** Inicio de pagos en las pasarelas. */
export abstract class PagosApi {
  /** POST /reservas/{id}/pagos — crea la transacción en la pasarela y devuelve a dónde redirigir. */
  abstract iniciarPago(reservaId: string, metodo: MetodoPago): Observable<IniciarPagoResponse>;
}
