import { HttpErrorResponse } from '@angular/common/http';

/** Error de validación de un campo de la petición (`campo` con notación de punto: `cliente.email`). */
export interface ErrorCampo {
  campo: string;
  mensaje: string;
}

/**
 * Cuerpo de error del backend: `ProblemDetail` (RFC 9457 / 7807), nativo en Spring Boot 3,
 * con extensiones propias: `codigo` (para que el frontend reaccione a casos de negocio),
 * `errores` (validaciones por campo) y `codigoSolicitud` (para encontrar el error en el registro).
 */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  codigo?: CodigoError;
  errores?: ErrorCampo[];
  /** Identifica la solicitud en el registro del backend, ej. "K7F3-9QPX". */
  codigoSolicitud?: string;
}

/** Códigos de negocio que el backend puede devolver en `ProblemDetail.codigo`. */
export type CodigoError =
  | 'VALIDACION'
  | 'HORARIO_NO_DISPONIBLE'
  | 'RESERVA_EXPIRADA'
  | 'RESERVA_NO_PAGABLE'
  | 'CREDENCIALES_INVALIDAS'
  | 'BLOQUE_SUPERPUESTO'
  | 'BLOQUE_CON_RESERVAS'
  | 'NO_ENCONTRADO'
  | 'DEMASIADOS_INTENTOS'
  | 'ERROR_PASARELA'
  | 'ERROR_INTERNO';

const MENSAJES_POR_STATUS: Record<number, string> = {
  0: 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  400: 'Revisa los datos ingresados.',
  401: 'Tu sesión expiró. Vuelve a iniciar sesión.',
  403: 'No tienes permisos para realizar esta acción.',
  404: 'No encontramos lo que buscas.',
  409: 'La información cambió mientras realizabas la acción. Inténtalo de nuevo.',
  422: 'No fue posible procesar la solicitud.',
  429: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
};

const MENSAJE_SERVIDOR = 'Ocurrió un error en el servidor. Inténtalo nuevamente en unos minutos.';

/** Error normalizado que reciben los componentes, venga de la API real o de los mocks. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Mensaje amigable en español, listo para mostrar. Termina con el código de la solicitud, si lo hay. */
    readonly mensaje: string,
    readonly codigo?: CodigoError,
    readonly errores: ErrorCampo[] = [],
  ) {
    super(mensaje);
    this.name = 'ApiError';
  }

  /** Errores que se notifican globalmente (snackbar); el resto los maneja cada pantalla. */
  get esGlobal(): boolean {
    return this.status === 0 || this.status === 403 || this.status === 429 || this.status >= 500;
  }

  static desdeProblema(status: number, problema?: ProblemDetail | null): ApiError {
    const generico = status >= 500 ? MENSAJE_SERVIDOR : (MENSAJES_POR_STATUS[status] ?? MENSAJE_SERVIDOR);
    // Para 5xx nunca mostramos el detalle técnico del servidor.
    const detalle = status >= 500 ? generico : problema?.detail || generico;
    const codigo = problema?.codigoSolicitud;
    const mensaje = codigo ? `${detalle}\nCódigo: ${codigo}` : detalle;
    return new ApiError(status, mensaje, problema?.codigo, problema?.errores ?? []);
  }

  static desdeHttp(error: HttpErrorResponse): ApiError {
    const cuerpo = typeof error.error === 'object' && error.error !== null ? (error.error as ProblemDetail) : null;
    return ApiError.desdeProblema(error.status, cuerpo);
  }
}

/** Normaliza cualquier error a ApiError (útil en `catchError`). */
export function aApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof HttpErrorResponse) return ApiError.desdeHttp(error);
  return new ApiError(-1, 'Ocurrió un error inesperado. Inténtalo de nuevo.');
}
