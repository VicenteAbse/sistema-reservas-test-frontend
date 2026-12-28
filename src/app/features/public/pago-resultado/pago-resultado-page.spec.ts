import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { ApiError } from '../../../core/http/api-error';
import { EstadoReservaResponse } from '../../../core/models';
import { NotificationService } from '../../../core/notification/notification.service';
import { PasarelaRedirectService } from '../../../core/payment/pasarela-redirect.service';
import { PagosApi } from '../../../core/services/pagos.api';
import { ReservasApi } from '../../../core/services/reservas.api';
import { PagoResultadoPage } from './pago-resultado-page';
import { EstadoNavegacionResultado } from './vista-resultado';

const PENDIENTE: EstadoReservaResponse = {
  reservaId: 'r-1-00000000',
  estado: 'PENDIENTE_PAGO',
  servicioNombre: 'Masaje',
  inicio: '2026-12-02T10:00:00-03:00',
  monto: 30000,
  expiraEn: '2026-12-01T10:10:00-03:00',
  ultimoPago: { metodo: 'WEBPAY', estado: 'PENDIENTE', referencia: 'R1-abcd1234' },
};
const ANULADO: EstadoReservaResponse = { ...PENDIENTE, ultimoPago: { metodo: 'WEBPAY', estado: 'ANULADO', referencia: 'R1-abcd1234' } };

describe('PagoResultadoPage', () => {
  const consultarEstado = vi.fn<() => Observable<EstadoReservaResponse>>();
  const iniciarPago = vi.fn();
  const redirigir = vi.fn();
  const errorDe = vi.fn();
  let fixture: ComponentFixture<PagoResultadoPage>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00-03:00'));
    sessionStorage.clear();
    [consultarEstado, iniciarPago, redirigir, errorDe].forEach((m) => m.mockReset());
  });
  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  function abrir(state: EstadoNavegacionResultado | null = null): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ReservasApi, useValue: { consultarEstado } },
        { provide: PagosApi, useValue: { iniciarPago } },
        { provide: PasarelaRedirectService, useValue: { redirigir } },
        { provide: NotificationService, useValue: { errorDe } },
      ],
    });
    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue(state);
    fixture = TestBed.createComponent(PagoResultadoPage);
    fixture.componentRef.setInput('reservaId', 'r-1');
    avanzar(0);
  }

  function avanzar(ms: number): void {
    fixture.detectChanges();
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const boton = (t: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.includes(t));

  it('si el servidor falla durante el polling avisa en la página y sigue intentando', () => {
    consultarEstado
      .mockReturnValueOnce(of(PENDIENTE))
      .mockReturnValueOnce(throwError(() => new ApiError(503, 'x')))
      .mockReturnValue(of({ ...PENDIENTE, estado: 'CONFIRMADA' }));
    abrir();
    expect(texto()).toContain('Estamos confirmando tu pago');
    avanzar(3000);
    expect(texto()).toContain('Seguimos intentando');
    avanzar(3000);
    expect(texto()).toContain('¡Reserva confirmada!');
    expect(texto()).not.toContain('Seguimos intentando');
  });

  it('al llegar a cero deja de ofrecer el pago y consulta hasta que el backend la marca EXPIRADA', () => {
    consultarEstado.mockReturnValue(of({ ...ANULADO, expiraEn: '2026-12-01T10:00:05-03:00' }));
    abrir();
    expect(boton('Webpay')).toBeDefined();
    avanzar(6000);
    expect(texto()).toContain('El plazo para pagar terminó');
    expect(boton('Webpay')).toBeUndefined();

    const antes = consultarEstado.mock.calls.length;
    avanzar(6000);
    expect(consultarEstado.mock.calls.length).toBeGreaterThan(antes);

    consultarEstado.mockReturnValue(of({ ...ANULADO, estado: 'EXPIRADA' }));
    avanzar(3000);
    expect(texto()).toContain('La reserva expiró');
  });

  it('quien volvió atrás desde la pasarela puede pagar, aunque el pago siga PENDIENTE', () => {
    consultarEstado.mockReturnValue(of(PENDIENTE));
    abrir({ pagoSinCompletar: true });
    expect(texto()).toContain('El pago no se completó');
    expect(boton('Webpay')).toBeDefined();
  });

  it('desde "Estamos confirmando tu pago" se puede indicar que no se alcanzó a pagar', () => {
    consultarEstado.mockReturnValue(of(PENDIENTE));
    abrir();
    expect(boton('Webpay')).toBeUndefined();
    boton('No alcancé a pagar')!.click();
    fixture.detectChanges();
    expect(boton('Webpay')).toBeDefined();
  });

  it('si no se puede abrir la pasarela al reintentar, avisa y permite elegir otra', () => {
    consultarEstado.mockReturnValue(of(ANULADO));
    iniciarPago.mockReturnValue(of({ pagoId: 1, metodo: 'WEBPAY', url: 'https://x', token: null }));
    const error = new ApiError(-1, 'No pudimos abrir la pasarela');
    redirigir.mockImplementation(() => {
      throw error;
    });
    abrir();
    boton('Webpay')!.click();
    avanzar(0);
    expect(errorDe).toHaveBeenCalledWith(error);
    expect(boton('Mercado Pago')!.disabled).toBe(false);
  });
});
