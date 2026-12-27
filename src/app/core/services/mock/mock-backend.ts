import { inject, Injectable } from '@angular/core';
import { catchError, defer, map, Observable, throwError, timer } from 'rxjs';
import { APP_ENV } from '../../config/app-env';
import { aApiError, ApiError, CodigoError } from '../../http/api-error';
import { ApiErrorPresenter } from '../../http/api-error-presenter';
import { MockDatabase } from './mock-database';

/**
 * Infraestructura común de los servicios mock: simula latencia de red, errores
 * ocasionales y el mismo manejo de errores que el interceptor HTTP.
 */
@Injectable({ providedIn: 'root' })
export class MockBackend {
  private readonly env = inject(APP_ENV);
  private readonly db = inject(MockDatabase);
  private readonly presenter = inject(ApiErrorPresenter);

  /**
   * Ejecuta `operacion` contra la base simulada después de una latencia aleatoria.
   * La operación puede lanzar `ApiError` (ver `fallar`). El resultado se clona para
   * que los componentes nunca muten el estado interno.
   * `sinAviso` equivale a `SIN_AVISO_GLOBAL` en HTTP: la pantalla muestra el error a su manera.
   */
  responder<T>(operacion: () => T, { sinAviso = false } = {}): Observable<T> {
    const { latenciaMinMs, latenciaMaxMs, tasaError } = this.env.mock;
    const latencia = latenciaMinMs + Math.random() * Math.max(0, latenciaMaxMs - latenciaMinMs);

    return defer(() => timer(latencia)).pipe(
      map(() => {
        if (tasaError > 0 && Math.random() < tasaError) {
          throw ApiError.desdeProblema(503, { codigo: 'ERROR_INTERNO' });
        }
        this.db.actualizarEstadosTemporales();
        const resultado = operacion();
        this.db.guardar();
        return resultado === undefined ? resultado : (structuredClone(resultado) as T);
      }),
      catchError((error: unknown) => {
        const apiError = aApiError(error);
        if (!sinAviso) this.presenter.presentar(apiError);
        return throwError(() => apiError);
      }),
    );
  }
}

/** Lanza un error con el mismo formato que produciría un ProblemDetail del backend. */
export function fallar(status: number, codigo: CodigoError, detail: string): never {
  throw ApiError.desdeProblema(status, { status, codigo, detail });
}
