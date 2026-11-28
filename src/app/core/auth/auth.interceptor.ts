import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_ENV } from '../config/app-env';
import { AuthService } from './auth.service';

/** Agrega `Authorization: Bearer <jwt>` a las llamadas a nuestra API (nunca a terceros). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const { apiUrl } = inject(APP_ENV);
  if (!req.url.startsWith(apiUrl) || req.url.endsWith('/auth/login')) {
    return next(req);
  }
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};
