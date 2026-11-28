/** Servicio ofrecido por el negocio (ej. "Masaje descontracturante"). */
export interface Servicio {
  id: number;
  nombre: string;
  descripcion: string;
  /** Duración en minutos. */
  duracionMinutos: number;
  /** Precio en CLP (entero, sin decimales). */
  precio: number;
  activo: boolean;
}

/** Body de POST /admin/servicios y PUT /admin/servicios/{id}. */
export type ServicioRequest = Omit<Servicio, 'id'>;
