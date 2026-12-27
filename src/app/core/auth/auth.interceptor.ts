import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_ENV } from '../config/app-env';
import { esEndpointAdmin } from '../http/contexto-peticion';
import { AuthService } from './auth.service';

/**
 * Agrega `Authorization: Bearer <jwt>` solo a los endpoints del panel. Los públicos (y terceros) nunca lo
 * reciben: así un token vencido o revocado no puede romper el sitio público.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const { apiUrl } = inject(APP_ENV);
  if (!esEndpointAdmin(req.url, apiUrl)) {
    return next(req);
  }
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
