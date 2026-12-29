import { Injectable } from '@angular/core';
import { ESTADOS_RESERVA_PAGABLES, HorarioDisponible, Reserva, Servicio } from '../../models';
import { ahoraIso, horaAMinutos, instanteSantiago, minutosAHora, sumarMinutos } from '../../utils/fechas';
import { MockState, REGLAS_MOCK } from './mock-state';
import { seSuperponen } from './mock-utils';
import { crearSeed, VERSION_SEED } from './seed';

const CLAVE_STORAGE = 'estudio-calma.mock-db';

/**
 * "Base de datos" del backend simulado. Vive en memoria y se persiste en sessionStorage
 * para que recargar la página (ej. la de resultado) no pierda las reservas creadas.
 * Contiene además las reglas de negocio que el backend real debe replicar.
 */
@Injectable({ providedIn: 'root' })
export class MockDatabase {
  private state: MockState = this.cargar();

  get datos(): MockState {
    return this.state;
  }

  guardar(): void {
    try {
      sessionStorage.setItem(CLAVE_STORAGE, JSON.stringify(this.state));
    } catch {
      // sessionStorage puede no estar disponible (modo privado, tests): seguimos solo en memoria.
    }
  }

  /** Vuelve a los datos iniciales de la demo. */
  reiniciar(): void {
    this.state = crearSeed();
    this.guardar();
  }

  siguienteId(entidad: keyof MockState['secuencias']): number {
    return ++this.state.secuencias[entidad];
  }

  /**
   * Aplica los cambios que en el backend real harían procesos asíncronos:
   * - pagos "pendientes" que se resuelven solos (aprobados) al cumplirse su plazo;
   * - reservas impagas cuyo plazo venció → EXPIRADA (y sus pagos pendientes → ANULADO).
   */
  actualizarEstadosTemporales(ahora: Date = new Date()): void {
    const ahoraMs = ahora.getTime();
    for (const pago of this.state.pagos) {
      if (pago.estado === 'PENDIENTE' && pago.resolverEn && new Date(pago.resolverEn).getTime() <= ahoraMs) {
        const reserva = this.reserva(pago.reservaId);
        pago.resolverEn = null;
        pago.actualizadoEn = ahoraIso(ahora);
        if (reserva && ESTADOS_RESERVA_PAGABLES.includes(reserva.estado)) {
          pago.estado = 'APROBADO';
          pago.codigoAutorizacion = String(100000 + Math.floor(Math.random() * 899999));
          pago.transaccionId ??= String(1320000000 + Math.floor(Math.random() * 99999999));
          reserva.estado = 'CONFIRMADA';
        } else {
          pago.estado = 'ANULADO';
          pago.motivo = 'La reserva ya no admitía el pago';
        }
      }
    }
    for (const reserva of this.state.reservas) {
      if (ESTADOS_RESERVA_PAGABLES.includes(reserva.estado) && new Date(reserva.expiraEn).getTime() <= ahoraMs) {
        reserva.estado = 'EXPIRADA';
        for (const pago of this.pagosDe(reserva.id)) {
          if (pago.estado === 'PENDIENTE') {
            pago.estado = 'ANULADO';
            pago.motivo = 'Venció el plazo para pagar';
            pago.resolverEn = null;
            pago.actualizadoEn = ahoraIso(ahora);
          }
        }
      }
    }
  }

  reserva(id: string): Reserva | undefined {
    return this.state.reservas.find((r) => r.id === id);
  }

  pagosDe(reservaId: string) {
    return this.state.pagos.filter((p) => p.reservaId === reservaId);
  }

  /** Reservas que bloquean su horario: confirmadas o impagas aún vigentes. */
  reservasQueOcupan(ahora: Date = new Date()): Reserva[] {
    return this.state.reservas.filter(
      (r) =>
        r.estado === 'CONFIRMADA' ||
        (ESTADOS_RESERVA_PAGABLES.includes(r.estado) && new Date(r.expiraEn).getTime() > ahora.getTime()),
    );
  }

  /**
   * Horarios libres de un servicio en una fecha:
   * slots cada 30 min dentro de cada bloque, donde quepa la duración completa,
   * que no choquen con reservas que ocupan y con al menos 60 min de anticipación.
   * El negocio atiende a un cliente a la vez (capacidad 1).
   */
  horariosDisponibles(servicio: Servicio, fecha: string, ahora: Date = new Date()): HorarioDisponible[] {
    const ocupadas = this.reservasQueOcupan(ahora);
    const minimoMs = ahora.getTime() + REGLAS_MOCK.anticipacionMinimaMin * 60_000;
    const horarios: HorarioDisponible[] = [];

    const bloques = this.state.bloques
      .filter((b) => b.fecha === fecha)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));

    for (const bloque of bloques) {
      const fin = horaAMinutos(bloque.horaFin);
      for (
        let m = horaAMinutos(bloque.horaInicio);
        m + servicio.duracionMinutos <= fin;
        m += REGLAS_MOCK.intervaloSlotsMin
      ) {
        const inicio = instanteSantiago(fecha, minutosAHora(m));
        const termino = sumarMinutos(inicio, servicio.duracionMinutos);
        const libre = !ocupadas.some((r) => seSuperponen(inicio, termino, r.inicio, r.fin));
        if (libre && new Date(inicio).getTime() >= minimoMs) {
          horarios.push({ inicio, fin: termino });
        }
      }
    }
    return horarios;
  }

  private cargar(): MockState {
    try {
      const guardado = sessionStorage.getItem(CLAVE_STORAGE);
      if (guardado) {
        const state = JSON.parse(guardado) as MockState;
        if (state.version === VERSION_SEED) return state;
      }
    } catch {
      // Ignorar: se usa un seed nuevo.
    }
    return crearSeed();
  }
}
