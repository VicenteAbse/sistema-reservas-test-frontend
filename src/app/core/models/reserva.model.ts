import { EstadoPago, EstadoReserva, MetodoPago } from './enums';

export interface Cliente {
  nombre: string;
  email: string;
  /** Formato E.164 normalizado, ej. "+56912345678". */
  telefono: string;
}

/** Body de POST /reservas. */
export interface CrearReservaRequest {
  servicioId: number;
  /** Instante de inicio, tal como vino en HorarioDisponible.inicio. */
  inicio: string;
  cliente: Cliente;
}

export interface ServicioResumen {
  id: number;
  nombre: string;
  duracionMinutos: number;
}

/** Reserva completa (respuesta de POST /reservas y de los endpoints admin). */
export interface Reserva {
  /** UUID: el id se usa en URLs públicas, por eso no es secuencial. */
  id: string;
  servicio: ServicioResumen;
  inicio: string;
  fin: string;
  cliente: Cliente;
  /** Monto a pagar en CLP. */
  monto: number;
  estado: EstadoReserva;
  creadaEn: string;
  /** Límite para pagar. Pasado este instante la reserva pasa a EXPIRADA y libera el horario. */
  expiraEn: string;
}

export interface UltimoPagoResumen {
  metodo: MetodoPago;
  estado: EstadoPago;
  /** Identifica el intento de pago en la pantalla, en el registro del backend y en la pasarela. */
  referencia: string;
}

/** Respuesta pública y acotada de GET /reservas/{id}/estado (sin datos personales). */
export interface EstadoReservaResponse {
  reservaId: string;
  estado: EstadoReserva;
  servicioNombre: string;
  inicio: string;
  monto: number;
  expiraEn: string;
  ultimoPago: UltimoPagoResumen | null;
}
