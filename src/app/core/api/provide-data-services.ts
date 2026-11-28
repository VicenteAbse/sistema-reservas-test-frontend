import { EnvironmentProviders, makeEnvironmentProviders, Provider, Type } from '@angular/core';
import { AppEnvironment } from '../../../environments/environment.model';
import { AdminHorariosApi, AdminPagosApi, AdminReservasApi, AdminServiciosApi } from '../services/admin.api';
import { AuthApi } from '../services/auth.api';
import { DisponibilidadApi } from '../services/disponibilidad.api';
import {
  HttpAdminHorariosApi,
  HttpAdminPagosApi,
  HttpAdminReservasApi,
  HttpAdminServiciosApi,
} from '../services/http/http-admin.service';
import {
  HttpAuthApi,
  HttpDisponibilidadApi,
  HttpPagosApi,
  HttpReservasApi,
  HttpServiciosApi,
} from '../services/http/http-publico.service';
import {
  MockAdminHorariosApi,
  MockAdminPagosApi,
  MockAdminReservasApi,
  MockAdminServiciosApi,
} from '../services/mock/mock-admin.service';
import {
  MockAuthApi,
  MockDisponibilidadApi,
  MockPagosApi,
  MockReservasApi,
  MockServiciosApi,
} from '../services/mock/mock-publico.service';
import { PagosApi } from '../services/pagos.api';
import { ReservasApi } from '../services/reservas.api';
import { ServiciosApi } from '../services/servicios.api';

/** Contrato abstracto → [implementación HTTP, implementación mock]. */
const IMPLEMENTACIONES: [abstract: abstract new () => unknown, http: Type<unknown>, mock: Type<unknown>][] = [
  [ServiciosApi, HttpServiciosApi, MockServiciosApi],
  [DisponibilidadApi, HttpDisponibilidadApi, MockDisponibilidadApi],
  [ReservasApi, HttpReservasApi, MockReservasApi],
  [PagosApi, HttpPagosApi, MockPagosApi],
  [AuthApi, HttpAuthApi, MockAuthApi],
  [AdminReservasApi, HttpAdminReservasApi, MockAdminReservasApi],
  [AdminPagosApi, HttpAdminPagosApi, MockAdminPagosApi],
  [AdminServiciosApi, HttpAdminServiciosApi, MockAdminServiciosApi],
  [AdminHorariosApi, HttpAdminHorariosApi, MockAdminHorariosApi],
];

/**
 * Registra la implementación de cada servicio de datos según `environment.useMocks`.
 * Los componentes solo conocen las clases abstractas, así que cambiar a la API real
 * no requiere tocar ningún componente.
 */
export function provideDataServices(env: Pick<AppEnvironment, 'useMocks'>): EnvironmentProviders {
  const providers: Provider[] = IMPLEMENTACIONES.map(([contrato, http, mock]) => ({
    provide: contrato,
    useClass: env.useMocks ? mock : http,
  }));
  return makeEnvironmentProviders(providers);
}
