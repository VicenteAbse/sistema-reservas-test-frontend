import { Observable } from 'rxjs';
import { Servicio } from '../models';

/** Catálogo público de servicios. */
export abstract class ServiciosApi {
  /** GET /servicios — solo servicios activos. */
  abstract listar(): Observable<Servicio[]>;
  /** GET /servicios/{id} */
  abstract obtener(id: number): Observable<Servicio>;
}
