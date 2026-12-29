import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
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
} from '../../models';
import { AdminHorariosApi, AdminPagosApi, AdminReservasApi, AdminServiciosApi } from '../admin.api';
import { apiUrl, params } from './http-utils';

@Injectable()
export class HttpAdminReservasApi extends AdminReservasApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  listar(filtro: FiltroReservas): Observable<Pagina<Reserva>> {
    return this.http.get<Pagina<Reserva>>(`${this.base}/admin/reservas`, { params: params(filtro) });
  }
}

@Injectable()
export class HttpAdminPagosApi extends AdminPagosApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  listar(filtro: FiltroPagos): Observable<Pagina<Pago>> {
    return this.http.get<Pagina<Pago>>(`${this.base}/admin/pagos`, { params: params(filtro) });
  }
}

@Injectable()
export class HttpAdminServiciosApi extends AdminServiciosApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  listar(): Observable<Servicio[]> {
    return this.http.get<Servicio[]>(`${this.base}/admin/servicios`);
  }

  crear(request: ServicioRequest): Observable<Servicio> {
    return this.http.post<Servicio>(`${this.base}/admin/servicios`, request);
  }

  actualizar(id: number, request: ServicioRequest): Observable<Servicio> {
    return this.http.put<Servicio>(`${this.base}/admin/servicios/${id}`, request);
  }

  desactivar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/admin/servicios/${id}`);
  }
}

@Injectable()
export class HttpAdminHorariosApi extends AdminHorariosApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  listar(desde: string, hasta: string): Observable<BloqueHorario[]> {
    return this.http.get<BloqueHorario[]>(`${this.base}/admin/horarios`, {
      params: params({ desde, hasta }),
    });
  }

  listarFeriados(desde: string, hasta: string): Observable<Feriado[]> {
    return this.http.get<Feriado[]>(`${this.base}/admin/feriados`, { params: params({ desde, hasta }) });
  }

  crear(request: CrearBloqueRequest): Observable<BloqueHorario> {
    return this.http.post<BloqueHorario>(`${this.base}/admin/horarios`, request);
  }

  crearLote(request: CrearBloquesLoteRequest): Observable<BloqueHorario[]> {
    return this.http.post<BloqueHorario[]>(`${this.base}/admin/horarios/lote`, request);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/admin/horarios/${id}`);
  }
}
