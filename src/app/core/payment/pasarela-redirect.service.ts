import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError } from '../http/api-error';
import { IniciarPagoResponse } from '../models';
import { WINDOW } from '../utils/window.token';
import { ESTRATEGIAS_REDIRECCION, RedireccionPago } from './redireccion-pago';

/** Lleva al cliente a la pasarela de pago, sea cual sea su mecanismo de redirección. */
@Injectable({ providedIn: 'root' })
export class PasarelaRedirectService {
  private readonly estrategias = inject(ESTRATEGIAS_REDIRECCION);
  private readonly document = inject(DOCUMENT);
  private readonly window = inject(WINDOW);
  private readonly router = inject(Router);

  private recargaAlVolver = false;

  /**
   * Construye la redirección para la respuesta del backend y la ejecuta.
   * Si no se puede abrir la pasarela, lanza un `ApiError` con un mensaje para el cliente.
   */
  redirigir(respuesta: IniciarPagoResponse): void {
    try {
      this.ejecutar(this.construir(respuesta));
    } catch (causa) {
      console.error('No se pudo redirigir a la pasarela', causa);
      throw new ApiError(-1, 'No pudimos abrir la pasarela de pago. Inténtalo de nuevo o elige otro medio de pago.');
    }
  }

  construir(respuesta: IniciarPagoResponse): RedireccionPago {
    const estrategia = this.estrategias.find((e) => e.metodo === respuesta.metodo);
    if (!estrategia) {
      throw new Error(`No hay estrategia de redirección para ${respuesta.metodo}`);
    }
    return estrategia.construir(respuesta);
  }

  ejecutar(redireccion: RedireccionPago): void {
    // URL interna (pasarela simulada en modo mock): un servidor estático no puede recibir un POST,
    // así que navegamos con el router pasando los campos como query params.
    if (redireccion.url.startsWith('/')) {
      const tree = this.router.parseUrl(redireccion.url);
      if (redireccion.tipo === 'FORM_POST') {
        tree.queryParams = { ...tree.queryParams, ...redireccion.campos };
      }
      void this.router.navigateByUrl(tree);
      return;
    }

    this.recargarSiVuelveAtras();

    if (redireccion.tipo === 'GET_REDIRECT') {
      this.window.location.assign(redireccion.url);
      return;
    }

    const form = this.document.createElement('form');
    form.method = 'POST';
    form.action = redireccion.url;
    form.style.display = 'none';
    for (const [nombre, valor] of Object.entries(redireccion.campos)) {
      const input = this.document.createElement('input');
      input.type = 'hidden';
      input.name = nombre;
      input.value = valor;
      form.appendChild(input);
    }
    this.document.body.appendChild(form);
    form.submit();
  }

  /**
   * Con "atrás" el navegador puede restaurar esta página tal como quedó al salir ("Redirigiendo…", bloqueada).
   * En ese caso se recarga, para que muestre el estado real de la reserva.
   */
  private recargarSiVuelveAtras(): void {
    if (this.recargaAlVolver) return;
    this.recargaAlVolver = true;
    this.window.addEventListener('pageshow', (evento) => {
      if (evento.persisted) this.window.location.reload();
    });
  }
}
