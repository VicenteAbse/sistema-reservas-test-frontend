import { HttpParams } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_ENV } from '../../config/app-env';

/** URL base de la API según el environment. */
export function apiUrl(): string {
  return inject(APP_ENV).apiUrl;
}

/** Construye HttpParams omitiendo valores null, undefined o vacíos. */
export function params(valores: object): HttpParams {
  let p = new HttpParams();
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor !== null && valor !== undefined && valor !== '') {
      p = p.set(clave, String(valor));
    }
  }
  return p;
}
