import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { WINDOW } from '../utils/window.token';
import { PasarelaRedirectService } from './pasarela-redirect.service';
import { provideEstrategiasRedireccion } from './redireccion-pago';

describe('PasarelaRedirectService', () => {
  let service: PasarelaRedirectService;
  const assign = vi.fn();
  const reload = vi.fn();
  const addEventListener = vi.fn();

  beforeEach(() => {
    assign.mockReset();
    reload.mockReset();
    addEventListener.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideEstrategiasRedireccion(),
        { provide: WINDOW, useValue: { location: { assign, reload }, addEventListener } },
      ],
    });
    service = TestBed.inject(PasarelaRedirectService);
  });

  it('Webpay → FORM_POST con token_ws', () => {
    expect(service.construir({ pagoId: 1, metodo: 'WEBPAY', url: 'https://webpay3gint.transbank.cl/webpayserver/initTransaction', token: 'tok' })).toEqual({
      tipo: 'FORM_POST',
      url: 'https://webpay3gint.transbank.cl/webpayserver/initTransaction',
      campos: { token_ws: 'tok' },
    });
  });

  it('Webpay sin token es un error de integración', () => {
    expect(() => service.construir({ pagoId: 1, metodo: 'WEBPAY', url: 'https://x', token: null })).toThrow();
  });

  it('Mercado Pago → GET_REDIRECT al init_point', () => {
    expect(service.construir({ pagoId: 1, metodo: 'MERCADO_PAGO', url: 'https://www.mercadopago.cl/checkout/v1/redirect?pref_id=1', token: null })).toEqual({
      tipo: 'GET_REDIRECT',
      url: 'https://www.mercadopago.cl/checkout/v1/redirect?pref_id=1',
    });
  });

  it('GET_REDIRECT externo usa window.location.assign', () => {
    service.ejecutar({ tipo: 'GET_REDIRECT', url: 'https://www.mercadopago.cl/checkout' });
    expect(assign).toHaveBeenCalledWith('https://www.mercadopago.cl/checkout');
  });

  it('redirigir: si falta el token lanza un ApiError con un mensaje para el cliente', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => service.redirigir({ pagoId: 1, metodo: 'WEBPAY', url: 'https://x', token: null })).toThrow(
      expect.objectContaining({ mensaje: expect.stringContaining('No pudimos abrir la pasarela') }),
    );
  });

  it('al volver con "atrás" a una página restaurada por el navegador, la recarga', () => {
    service.ejecutar({ tipo: 'GET_REDIRECT', url: 'https://www.mercadopago.cl/checkout' });
    const [evento, alMostrar] = addEventListener.mock.calls[0] as [string, (e: { persisted: boolean }) => void];
    expect(evento).toBe('pageshow');
    alMostrar({ persisted: false });
    expect(reload).not.toHaveBeenCalled();
    alMostrar({ persisted: true });
    expect(reload).toHaveBeenCalledOnce();
  });

  it('FORM_POST externo crea un formulario oculto y lo envía', () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => undefined);
    service.ejecutar({ tipo: 'FORM_POST', url: 'https://webpay.test/init', campos: { token_ws: 'abc123' } });

    const form = document.body.querySelector<HTMLFormElement>('form[action="https://webpay.test/init"]')!;
    expect(form.method.toLowerCase()).toBe('post');
    const input = form.querySelector<HTMLInputElement>('input[name="token_ws"]')!;
    expect(input.type).toBe('hidden');
    expect(input.value).toBe('abc123');
    expect(submit).toHaveBeenCalledOnce();
    expect(assign).not.toHaveBeenCalled();
    form.remove();
    submit.mockRestore();
  });

  it('URL interna (modo mock) navega con el router pasando los campos como query params', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service.ejecutar({ tipo: 'FORM_POST', url: '/pago/simulado?metodo=WEBPAY', campos: { token_ws: 'abc' } });
    expect(navigate.mock.calls[0][0].toString()).toBe('/pago/simulado?metodo=WEBPAY&token_ws=abc');
    expect(assign).not.toHaveBeenCalled();
  });
});
