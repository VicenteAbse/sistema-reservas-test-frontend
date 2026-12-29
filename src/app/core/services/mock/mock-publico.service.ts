import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CrearReservaRequest,
  ESTADOS_RESERVA_PAGABLES,
  EstadoReservaResponse,
  HorarioDisponible,
  IniciarPagoResponse,
  LoginRequest,
  LoginResponse,
  MetodoPago,
  Reserva,
  Servicio,
} from '../../models';
import { ahoraIso, rangoFechas, sumarMinutos } from '../../utils/fechas';
import { AuthApi } from '../auth.api';
import { DisponibilidadApi } from '../disponibilidad.api';
import { PagosApi } from '../pagos.api';
import { ReservasApi } from '../reservas.api';
import { ServiciosApi } from '../servicios.api';
import { fallar, MockBackend } from './mock-backend';
import { MockDatabase } from './mock-database';
import { CREDENCIALES_DEMO, REGLAS_MOCK } from './mock-state';
import { hexAleatorio, uuid, referenciaPago } from './mock-utils';

@Injectable()
export class MockServiciosApi extends ServiciosApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  listar(): Observable<Servicio[]> {
    return this.backend.responder(() =>
      this.db.datos.servicios.filter((s) => s.activo).sort((a, b) => a.id - b.id),
    );
  }

  obtener(id: number): Observable<Servicio> {
    return this.backend.responder(() => servicioActivo(this.db, id));
  }
}

@Injectable()
export class MockDisponibilidadApi extends DisponibilidadApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  diasDisponibles(servicioId: number, desde: string, hasta: string): Observable<string[]> {
    return this.backend.responder(() => {
      const servicio = servicioActivo(this.db, servicioId);
      return rangoFechas(desde, hasta).filter((f) => this.db.horariosDisponibles(servicio, f).length > 0);
    });
  }

  horariosDisponibles(servicioId: number, fecha: string): Observable<HorarioDisponible[]> {
    return this.backend.responder(() => this.db.horariosDisponibles(servicioActivo(this.db, servicioId), fecha));
  }
}

@Injectable()
export class MockReservasApi extends ReservasApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  crear(request: CrearReservaRequest): Observable<Reserva> {
    return this.backend.responder(() => {
      const servicio = servicioActivo(this.db, request.servicioId);
      const libre = this.db
        .horariosDisponibles(servicio, request.inicio.slice(0, 10))
        .some((h) => new Date(h.inicio).getTime() === new Date(request.inicio).getTime());
      if (!libre) {
        fallar(409, 'HORARIO_NO_DISPONIBLE', 'El horario seleccionado ya no está disponible. Elige otro, por favor.');
      }
      const creadaEn = ahoraIso();
      const reserva: Reserva = {
        id: uuid(),
        servicio: { id: servicio.id, nombre: servicio.nombre, duracionMinutos: servicio.duracionMinutos },
        inicio: request.inicio,
        fin: sumarMinutos(request.inicio, servicio.duracionMinutos),
        cliente: { ...request.cliente },
        monto: servicio.precio,
        estado: 'PENDIENTE_PAGO',
        creadaEn,
        expiraEn: sumarMinutos(creadaEn, REGLAS_MOCK.minutosParaPagar),
      };
      this.db.datos.reservas.push(reserva);
      return reserva;
    });
  }

  consultarEstado(reservaId: string): Observable<EstadoReservaResponse> {
    return this.backend.responder(() => {
      const reserva = reservaExistente(this.db, reservaId);
      const ultimo = this.db.pagosDe(reservaId).at(-1);
      return {
        reservaId: reserva.id,
        estado: reserva.estado,
        servicioNombre: reserva.servicio.nombre,
        inicio: reserva.inicio,
        monto: reserva.monto,
        expiraEn: reserva.expiraEn,
        ultimoPago: ultimo
          ? { metodo: ultimo.metodo, estado: ultimo.estado, referencia: ultimo.referencia }
          : null,
      };
    }, { sinAviso: true });
  }
}

@Injectable()
export class MockPagosApi extends PagosApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  iniciarPago(reservaId: string, metodo: MetodoPago): Observable<IniciarPagoResponse> {
    return this.backend.responder(() => {
      const reserva = reservaExistente(this.db, reservaId);
      if (reserva.estado === 'EXPIRADA') {
        fallar(409, 'RESERVA_EXPIRADA', 'El plazo para pagar esta reserva venció. Vuelve a reservar, por favor.');
      }
      if (!ESTADOS_RESERVA_PAGABLES.includes(reserva.estado)) {
        fallar(409, 'RESERVA_NO_PAGABLE', 'Esta reserva ya no admite pagos.');
      }
      // Un pago pendiente anterior (ej. el cliente volvió atrás desde la pasarela) se anula.
      const ahora = ahoraIso();
      for (const previo of this.db.pagosDe(reservaId)) {
        if (previo.estado === 'PENDIENTE') {
          previo.estado = 'ANULADO';
          previo.motivo = 'Reemplazado por otro intento de pago';
          previo.resolverEn = null;
          previo.actualizadoEn = ahora;
        }
      }
      const token = metodo === 'WEBPAY' ? '01ab' + hexAleatorio(60) : null;
      const pagoId = this.db.siguienteId('pago');
      this.db.datos.pagos.push({
        id: pagoId,
        reservaId,
        clienteNombre: reserva.cliente.nombre,
        metodo,
        monto: reserva.monto,
        estado: 'PENDIENTE',
        referencia: referenciaPago(pagoId, reservaId),
        motivo: null,
        transaccionId: token,
        codigoAutorizacion: null,
        creadoEn: ahora,
        actualizadoEn: ahora,
        token,
        resolverEn: null,
      });
      reserva.estado = 'PENDIENTE_PAGO';

      // URL interna de la pasarela simulada. En producción serían las URLs reales de
      // Transbank (…/webpayserver/initTransaction) o el init_point de Mercado Pago.
      return metodo === 'WEBPAY'
        ? { pagoId, metodo, url: '/pago/simulado?metodo=WEBPAY', token }
        : { pagoId, metodo, url: `/pago/simulado?metodo=MERCADO_PAGO&pagoId=${pagoId}`, token: null };
    });
  }
}

@Injectable()
export class MockAuthApi extends AuthApi {
  private readonly backend = inject(MockBackend);

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.backend.responder(() => {
      const valido =
        request.email.trim().toLowerCase() === CREDENCIALES_DEMO.email && request.password === CREDENCIALES_DEMO.password;
      if (!valido) {
        fallar(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');
      }
      const expiraEn = sumarMinutos(ahoraIso(), REGLAS_MOCK.horasToken * 60);
      return {
        token: crearJwtFalso(CREDENCIALES_DEMO.email, expiraEn),
        tipo: 'Bearer' as const,
        expiraEn,
        usuario: { email: CREDENCIALES_DEMO.email, nombre: 'Administración Estudio Calma', rol: 'ADMIN' as const },
      };
    });
  }
}

function servicioActivo(db: MockDatabase, id: number): Servicio {
  const servicio = db.datos.servicios.find((s) => s.id === id && s.activo);
  return servicio ?? fallar(404, 'NO_ENCONTRADO', 'El servicio no existe o no está disponible.');
}

function reservaExistente(db: MockDatabase, id: string): Reserva {
  return db.reserva(id) ?? fallar(404, 'NO_ENCONTRADO', 'No encontramos la reserva.');
}

/** JWT con la forma correcta pero sin firma válida (solo para la demo). */
function crearJwtFalso(email: string, expiraEn: string): string {
  const b64 = (obj: object) => btoa(JSON.stringify(obj)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(new Date(expiraEn).getTime() / 1000);
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: email, rol: 'ADMIN', exp })}.firma-demo`;
}
