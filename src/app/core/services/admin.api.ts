import { Observable } from 'rxjs';
import {
  BloqueHorario,
  CrearBloqueRequest,
  CrearBloquesLoteRequest,
  Feriado,
  FiltroPagos,
  FiltroReservas,
  Pago,
  Pagina,
  Reserva,
  Servicio,
  ServicioRequest,
} from '../models';

/** Reservas en el panel de administración (requiere JWT). */
export abstract class AdminReservasApi {
  /** GET /admin/reservas */
  abstract listar(filtro: FiltroReservas): Observable<Pagina<Reserva>>;
}

/** Pagos en el panel de administración (requiere JWT). */
export abstract class AdminPagosApi {
  /** GET /admin/pagos */
  abstract listar(filtro: FiltroPagos): Observable<Pagina<Pago>>;
}

/** CRUD de servicios (requiere JWT). */
export abstract class AdminServiciosApi {
  /** GET /admin/servicios — incluye inactivos. */
  abstract listar(): Observable<Servicio[]>;
  /** POST /admin/servicios */
  abstract crear(request: ServicioRequest): Observable<Servicio>;
  /** PUT /admin/servicios/{id} */
  abstract actualizar(id: number, request: ServicioRequest): Observable<Servicio>;
  /** DELETE /admin/servicios/{id} — baja lógica (activo = false). */
  abstract desactivar(id: number): Observable<void>;
}

/** Gestión de bloques de atención (requiere JWT). */
export abstract class AdminHorariosApi {
  /** GET /admin/horarios?desde&hasta */
  abstract listar(desde: string, hasta: string): Observable<BloqueHorario[]>;
  /** GET /admin/feriados?desde&hasta */
  abstract listarFeriados(desde: string, hasta: string): Observable<Feriado[]>;
  /** POST /admin/horarios */
  abstract crear(request: CrearBloqueRequest): Observable<BloqueHorario>;
  /** POST /admin/horarios/lote — omite los feriados. */
  abstract crearLote(request: CrearBloquesLoteRequest): Observable<BloqueHorario[]>;
  /** DELETE /admin/horarios/{id} */
  abstract eliminar(id: number): Observable<void>;
}
