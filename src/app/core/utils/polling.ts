import { catchError, EMPTY, exhaustMap, Observable, takeUntil, takeWhile, throwError, timer } from 'rxjs';

export interface OpcionesPolling<T> {
  /** Cada cuánto consultar (ms). La primera consulta es inmediata. */
  intervaloMs: number;
  /** Tiempo máximo total de polling (ms). Al cumplirse, el observable completa sin error. */
  duracionMaxMs: number;
  /** true cuando el valor ya es definitivo y hay que dejar de consultar (se emite igual). */
  terminado: (valor: T) => boolean;
  /** Errores que cortan el polling (ej. 404). El resto se ignora y se reintenta en el siguiente ciclo. */
  esErrorFatal?: (error: unknown) => boolean;
  /** Avisa de cada error transitorio, por si la pantalla quiere mostrar que sigue intentando. */
  alFallar?: (error: unknown) => void;
}

/**
 * Consulta periódicamente hasta obtener un valor definitivo o agotar el tiempo.
 * - No solapa consultas (exhaustMap): si una tarda más que el intervalo, se salta el tick.
 * - Los errores transitorios (red, 5xx) no detienen el polling.
 */
export function sondear<T>(consulta: () => Observable<T>, opciones: OpcionesPolling<T>): Observable<T> {
  const { intervaloMs, duracionMaxMs, terminado, esErrorFatal = () => false, alFallar } = opciones;
  return timer(0, intervaloMs).pipe(
    takeUntil(timer(duracionMaxMs)),
    exhaustMap(() =>
      consulta().pipe(
        catchError((e: unknown) => {
          if (esErrorFatal(e)) return throwError(() => e);
          alFallar?.(e);
          return EMPTY;
        }),
      ),
    ),
    takeWhile((valor) => !terminado(valor), true),
  );
}
