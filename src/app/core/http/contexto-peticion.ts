import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Marca una petición cuyos errores maneja la propia pantalla: el interceptor los convierte en `ApiError`,
 * pero no muestra el snackbar global. Es para consultas repetidas en segundo plano (ej. polling).
 */
export const SIN_AVISO_GLOBAL = new HttpContextToken<boolean>(() => false);

export function sinAvisoGlobal(): HttpContext {
  return new HttpContext().set(SIN_AVISO_GLOBAL, true);
}

/** true si la URL es de un endpoint del panel (`{apiUrl}/admin/**`), los únicos que requieren sesión. */
export function esEndpointAdmin(url: string, apiUrl: string): boolean {
  return url.startsWith(`${apiUrl}/admin/`);
}
