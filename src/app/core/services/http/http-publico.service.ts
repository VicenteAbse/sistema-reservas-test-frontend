import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { sinAvisoGlobal } from '../../http/contexto-peticion';
import {
  CrearReservaRequest,
  EstadoReservaResponse,
  HorarioDisponible,
  IniciarPagoRequest,
  IniciarPagoResponse,
  LoginRequest,
  LoginResponse,
  MetodoPago,
  Reserva,
  Servicio,
} from '../../models';
import { AuthApi } from '../auth.api';
import { DisponibilidadApi } from '../disponibilidad.api';
import { PagosApi } from '../pagos.api';
import { ReservasApi } from '../reservas.api';
import { ServiciosApi } from '../servicios.api';
import { apiUrl, params } from './http-utils';

@Injectable()
export class HttpServiciosApi extends ServiciosApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  listar(): Observable<Servicio[]> {
    return this.http.get<Servicio[]>(`${this.base}/servicios`);
  }

  obtener(id: number): Observable<Servicio> {
    return this.http.get<Servicio>(`${this.base}/servicios/${id}`);
  }
}

@Injectable()
export class HttpDisponibilidadApi extends DisponibilidadApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  diasDisponibles(servicioId: number, desde: string, hasta: string): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/servicios/${servicioId}/disponibilidad/dias`, {
      params: params({ desde, hasta }),
    });
  }

  horariosDisponibles(servicioId: number, fecha: string): Observable<HorarioDisponible[]> {
    return this.http.get<HorarioDisponible[]>(`${this.base}/servicios/${servicioId}/disponibilidad`, {
      params: params({ fecha }),
    });
  }
}

@Injectable()
export class HttpReservasApi extends ReservasApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  crear(request: CrearReservaRequest): Observable<Reserva> {
    return this.http.post<Reserva>(`${this.base}/reservas`, request);
  }

  consultarEstado(reservaId: string): Observable<EstadoReservaResponse> {
    return this.http.get<EstadoReservaResponse>(`${this.base}/reservas/${reservaId}/estado`, {
      context: sinAvisoGlobal(),
    });
  }
}

@Injectable()
export class HttpPagosApi extends PagosApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  iniciarPago(reservaId: string, metodo: MetodoPago): Observable<IniciarPagoResponse> {
    const body: IniciarPagoRequest = { metodo };
    return this.http.post<IniciarPagoResponse>(`${this.base}/reservas/${reservaId}/pagos`, body);
  }
}

@Injectable()
export class HttpAuthApi extends AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl();

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/auth/login`, request);
  }
}
