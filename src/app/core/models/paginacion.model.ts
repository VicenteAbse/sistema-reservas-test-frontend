import { EstadoPago, EstadoReserva, MetodoPago } from './enums';

/** Formato de Spring Data `PagedModel` (Spring Boot 3.3+, VIA_DTO). */
export interface Pagina<T> {
  content: T[];
  page: {
    size: number;
    /** Índice de página, base 0. */
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

export interface PaginaRequest {
  page: number;
  size: number;
}

export interface FiltroReservas extends PaginaRequest {
  /** Fecha local de la cita "yyyy-MM-dd" (inclusive). */
  desde?: string | null;
  hasta?: string | null;
  estado?: EstadoReserva | null;
}

export interface FiltroPagos extends PaginaRequest {
  /** Fecha local de creación del pago "yyyy-MM-dd" (inclusive). */
  desde?: string | null;
  hasta?: string | null;
  metodo?: MetodoPago | null;
  estado?: EstadoPago | null;
}
