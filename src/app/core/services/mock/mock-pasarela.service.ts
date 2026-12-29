import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MetodoPago } from '../../models';
import { ahoraIso, sumarMinutos } from '../../utils/fechas';
import { fallar, MockBackend } from './mock-backend';
import { MockDatabase } from './mock-database';
import { REGLAS_MOCK } from './mock-state';

/** APROBAR / RECHAZAR / PENDIENTE simulan la respuesta del emisor; ANULAR, que el cliente abandonó la pasarela. */
export type ResultadoSimulado = 'APROBAR' | 'RECHAZAR' | 'PENDIENTE' | 'ANULAR';

export interface TransaccionSimulada {
  pagoId: number;
  reservaId: string;
  metodo: MetodoPago;
  monto: number;
  servicioNombre: string;
  inicio: string;
  expiraEn: string;
  /** false si el pago ya no está pendiente (ej. se recargó la pasarela tras pagar). */
  pendiente: boolean;
}

/**
 * Lo que en la realidad hacen Transbank / Mercado Pago y el retorno al backend.
 * Solo existe en modo mock; lo usa la página /pago/simulado.
 */
@Injectable({ providedIn: 'root' })
export class MockPasarelaService {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  /** Busca la transacción por token de Webpay (`token_ws`) o por id de pago (Mercado Pago). */
  obtener(ref: { token?: string | null; pagoId?: number | null }): Observable<TransaccionSimulada> {
    return this.backend.responder(() => {
      const pago = this.db.datos.pagos.find((p) => (ref.token ? p.token === ref.token : p.id === ref.pagoId));
      const reserva = pago && this.db.reserva(pago.reservaId);
      if (!pago || !reserva) {
        return fallar(404, 'NO_ENCONTRADO', 'La transacción no existe.');
      }
      return {
        pagoId: pago.id,
        reservaId: reserva.id,
        metodo: pago.metodo,
        monto: pago.monto,
        servicioNombre: reserva.servicio.nombre,
        inicio: reserva.inicio,
        expiraEn: reserva.expiraEn,
        pendiente: pago.estado === 'PENDIENTE' && !pago.resolverEn,
      };
    });
  }

  /** Simula la respuesta de la pasarela y devuelve el id de la reserva para ir al resultado. */
  resolver(pagoId: number, resultado: ResultadoSimulado): Observable<string> {
    return this.backend.responder(() => {
      const pago = this.db.datos.pagos.find((p) => p.id === pagoId);
      const reserva = pago && this.db.reserva(pago.reservaId);
      if (!pago || !reserva) {
        return fallar(404, 'NO_ENCONTRADO', 'La transacción no existe.');
      }
      if (pago.estado !== 'PENDIENTE' || pago.resolverEn) {
        return reserva.id; // Ya procesado (doble clic o recarga): idempotente.
      }
      const ahora = ahoraIso();
      pago.actualizadoEn = ahora;
      switch (resultado) {
        case 'APROBAR':
          pago.estado = 'APROBADO';
          pago.codigoAutorizacion = String(100000 + Math.floor(Math.random() * 899999));
          pago.transaccionId ??= String(1320000000 + Math.floor(Math.random() * 99999999));
          reserva.estado = 'CONFIRMADA';
          break;
        case 'RECHAZAR':
          pago.estado = 'RECHAZADO';
          pago.motivo = 'Rechazado en la pasarela simulada';
          pago.transaccionId ??= String(1320000000 + Math.floor(Math.random() * 99999999));
          reserva.estado = 'PAGO_RECHAZADO';
          break;
        case 'ANULAR':
          // Webpay: el cliente presionó "Anular" (el backend recibe TBK_TOKEN). La reserva sigue pagable.
          pago.estado = 'ANULADO';
          pago.motivo = 'El cliente anuló en la pasarela simulada';
          break;
        case 'PENDIENTE':
          // Ej. Mercado Pago "in_process": se aprueba solo unos segundos después (ver MockDatabase).
          pago.resolverEn = sumarMinutos(ahora, REGLAS_MOCK.segundosPagoPendiente / 60);
          break;
      }
      return reserva.id;
    });
  }
}
