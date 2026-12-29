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
  PaginaRequest,
  Reserva,
  Servicio,
  ServicioRequest,
} from '../../models';
import { diaSemanaIso, fechaEnSantiago, instanteSantiago, rangoFechas } from '../../utils/fechas';
import { AdminHorariosApi, AdminPagosApi, AdminReservasApi, AdminServiciosApi } from '../admin.api';
import { esFeriado, FERIADOS } from './feriados';
import { fallar, MockBackend } from './mock-backend';
import { MockDatabase } from './mock-database';
import { seSuperponen } from './mock-utils';

function paginar<T>(items: T[], { page, size }: PaginaRequest): Pagina<T> {
  return {
    content: items.slice(page * size, page * size + size),
    page: { size, number: page, totalElements: items.length, totalPages: Math.ceil(items.length / size) },
  };
}

function enRango(fecha: string, desde?: string | null, hasta?: string | null): boolean {
  return (!desde || fecha >= desde) && (!hasta || fecha <= hasta);
}

@Injectable()
export class MockAdminReservasApi extends AdminReservasApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  listar(filtro: FiltroReservas): Observable<Pagina<Reserva>> {
    return this.backend.responder(() => {
      const filtradas = this.db.datos.reservas
        .filter((r) => enRango(fechaEnSantiago(r.inicio), filtro.desde, filtro.hasta))
        .filter((r) => !filtro.estado || r.estado === filtro.estado)
        .sort((a, b) => b.inicio.localeCompare(a.inicio));
      return paginar(filtradas, filtro);
    });
  }
}

@Injectable()
export class MockAdminPagosApi extends AdminPagosApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  listar(filtro: FiltroPagos): Observable<Pagina<Pago>> {
    return this.backend.responder(() => {
      const filtrados: Pago[] = this.db.datos.pagos
        .filter((p) => enRango(fechaEnSantiago(p.creadoEn), filtro.desde, filtro.hasta))
        .filter((p) => !filtro.metodo || p.metodo === filtro.metodo)
        .filter((p) => !filtro.estado || p.estado === filtro.estado)
        .sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime())
        // No exponer los campos internos del mock.
        .map(({ token: _token, resolverEn: _resolverEn, ...pago }) => pago);
      return paginar(filtrados, filtro);
    });
  }
}

@Injectable()
export class MockAdminServiciosApi extends AdminServiciosApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  listar(): Observable<Servicio[]> {
    return this.backend.responder(() => [...this.db.datos.servicios].sort((a, b) => a.id - b.id));
  }

  crear(request: ServicioRequest): Observable<Servicio> {
    return this.backend.responder(() => {
      validarServicio(request);
      const servicio: Servicio = { id: this.db.siguienteId('servicio'), ...request };
      this.db.datos.servicios.push(servicio);
      return servicio;
    });
  }

  actualizar(id: number, request: ServicioRequest): Observable<Servicio> {
    return this.backend.responder(() => {
      validarServicio(request);
      const servicio = this.buscar(id);
      Object.assign(servicio, request);
      return servicio;
    });
  }

  desactivar(id: number): Observable<void> {
    return this.backend.responder(() => {
      this.buscar(id).activo = false;
    });
  }

  private buscar(id: number): Servicio {
    return this.db.datos.servicios.find((s) => s.id === id) ?? fallar(404, 'NO_ENCONTRADO', 'El servicio no existe.');
  }
}

function validarServicio(request: ServicioRequest): void {
  if (!request.nombre?.trim() || request.duracionMinutos < 15 || request.precio < 1000) {
    fallar(400, 'VALIDACION', 'Revisa los datos del servicio: nombre, duración (mín. 15 min) y precio (mín. $1.000).');
  }
}

@Injectable()
export class MockAdminHorariosApi extends AdminHorariosApi {
  private readonly backend = inject(MockBackend);
  private readonly db = inject(MockDatabase);

  listar(desde: string, hasta: string): Observable<BloqueHorario[]> {
    return this.backend.responder(() =>
      this.db.datos.bloques
        .filter((b) => enRango(b.fecha, desde, hasta))
        .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio)),
    );
  }

  listarFeriados(desde: string, hasta: string): Observable<Feriado[]> {
    return this.backend.responder(() => FERIADOS.filter((f) => enRango(f.fecha, desde, hasta)));
  }

  crear(request: CrearBloqueRequest): Observable<BloqueHorario> {
    return this.backend.responder(() => {
      validarHoras(request.horaInicio, request.horaFin);
      if (this.superpuesto(request)) {
        fallar(409, 'BLOQUE_SUPERPUESTO', 'El bloque se superpone con otro bloque del mismo día.');
      }
      const bloque: BloqueHorario = { id: this.db.siguienteId('bloque'), ...request };
      this.db.datos.bloques.push(bloque);
      return bloque;
    });
  }

  crearLote(request: CrearBloquesLoteRequest): Observable<BloqueHorario[]> {
    return this.backend.responder(() => {
      validarHoras(request.horaInicio, request.horaFin);
      if (request.hasta < request.desde || request.diasSemana.length === 0) {
        fallar(400, 'VALIDACION', 'Indica un rango de fechas válido y al menos un día de la semana.');
      }
      const creados: BloqueHorario[] = [];
      for (const fecha of rangoFechas(request.desde, request.hasta)) {
        const candidato = { fecha, horaInicio: request.horaInicio, horaFin: request.horaFin };
        if (request.diasSemana.includes(diaSemanaIso(fecha)) && !esFeriado(fecha) && !this.superpuesto(candidato)) {
          const bloque = { id: this.db.siguienteId('bloque'), ...candidato };
          this.db.datos.bloques.push(bloque);
          creados.push(bloque);
        }
      }
      if (creados.length === 0) {
        fallar(
          409,
          'BLOQUE_SUPERPUESTO',
          'No se creó ningún bloque: los días elegidos no están en el rango, son feriados o ya tienen ese horario ocupado.',
        );
      }
      return creados;
    });
  }

  eliminar(id: number): Observable<void> {
    return this.backend.responder(() => {
      const bloque = this.db.datos.bloques.find((b) => b.id === id) ?? fallar(404, 'NO_ENCONTRADO', 'El bloque no existe.');
      const inicio = instanteSantiago(bloque.fecha, bloque.horaInicio);
      const fin = instanteSantiago(bloque.fecha, bloque.horaFin);
      if (this.db.reservasQueOcupan().some((r) => seSuperponen(inicio, fin, r.inicio, r.fin))) {
        fallar(409, 'BLOQUE_CON_RESERVAS', 'No se puede eliminar: hay reservas vigentes dentro de este bloque.');
      }
      this.db.datos.bloques = this.db.datos.bloques.filter((b) => b.id !== id);
    });
  }

  private superpuesto(c: CrearBloqueRequest): boolean {
    return this.db.datos.bloques.some(
      (b) => b.fecha === c.fecha && b.horaInicio < c.horaFin && c.horaInicio < b.horaFin,
    );
  }
}

function validarHoras(inicio: string, fin: string): void {
  if (!/^\d{2}:\d{2}$/.test(inicio) || !/^\d{2}:\d{2}$/.test(fin) || inicio >= fin) {
    fallar(400, 'VALIDACION', 'La hora de inicio debe ser anterior a la hora de término.');
  }
}
