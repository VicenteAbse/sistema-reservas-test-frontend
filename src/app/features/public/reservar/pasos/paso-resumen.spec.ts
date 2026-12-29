import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiError, ErrorCampo } from '../../../../core/http/api-error';
import { NotificationService } from '../../../../core/notification/notification.service';
import { PasarelaRedirectService } from '../../../../core/payment/pasarela-redirect.service';
import { PagosApi } from '../../../../core/services/pagos.api';
import { ReservasApi } from '../../../../core/services/reservas.api';
import { ReservaFlowStore } from '../reserva-flow.store';
import { provideTestEnv } from '../../../../../testing/test-env';
import { PasoResumen } from './paso-resumen';

describe('PasoResumen', () => {
  const crear = vi.fn();
  const redirigir = vi.fn();
  const notificar = { error: vi.fn(), errorDe: vi.fn() };
  let fixture: ComponentFixture<PasoResumen>;
  let store: ReservaFlowStore;

  beforeEach(() => {
    sessionStorage.clear();
    [crear, redirigir, notificar.error, notificar.errorDe].forEach((m) => m.mockReset());
    crear.mockReturnValue(of({ id: 'r-1' }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTestEnv({ mercadoPago: false }),
        { provide: ReservasApi, useValue: { crear } },
        { provide: PagosApi, useValue: { iniciarPago: () => of({ pagoId: 1, metodo: 'WEBPAY', url: 'https://x', token: 't' }) } },
        { provide: PasarelaRedirectService, useValue: { redirigir } },
        { provide: NotificationService, useValue: notificar },
      ],
    });
    store = TestBed.inject(ReservaFlowStore);
    store.iniciar({ id: 1, nombre: 'Masaje', descripcion: '', duracionMinutos: 60, precio: 30000, activo: true });
    store.seleccionarHorario({ inicio: '2026-12-02T10:00:00-03:00', fin: '2026-12-02T11:00:00-03:00' });
    store.guardarCliente({ nombre: 'Ana Pérez', email: 'ana@correo.cl', telefono: '+56912345678' });
    store.seleccionarMetodo('WEBPAY');
    fixture = TestBed.createComponent(PasoResumen);
    fixture.detectChanges();
  });

  async function pagar(): Promise<void> {
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLInputElement>('mat-checkbox input')!.click();
    await fixture.whenStable();
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Pagar'))!.click();
    await fixture.whenStable();
  }

  it('muestra Mercado Pago como "Próximamente" si no está disponible', () => {
    const opciones = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.opcion')];
    expect(opciones.map((o) => o.querySelector('input')!.disabled)).toEqual([false, true]);
    expect(opciones[1].textContent).toContain('Próximamente');
  });

  it('mantiene el resumen visible mientras se abre la pasarela y recuerda la reserva', async () => {
    await pagar();
    expect(redirigir).toHaveBeenCalledOnce();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Redirigiendo');
    expect(store.reservaPendiente()).toMatchObject({ id: 'r-1', resultadoVisto: false });
  });

  it('si no se puede abrir la pasarela, avisa y lleva al resultado para reintentar', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    redirigir.mockImplementation(() => {
      throw new ApiError(-1, 'No pudimos abrir la pasarela');
    });
    await pagar();
    expect(notificar.errorDe).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/pago/resultado', 'r-1'], { state: { pagoSinCompletar: true } });
  });

  it('entrega los errores del cliente que rechazó el backend', async () => {
    const errores: ErrorCampo[] = [{ campo: 'cliente.email', mensaje: 'El dominio no existe' }];
    crear.mockReturnValue(throwError(() => new ApiError(400, 'Revisa los datos ingresados.', 'VALIDACION', errores)));
    const recibidos = vi.fn();
    fixture.componentInstance.datosInvalidos.subscribe(recibidos);
    await pagar();
    expect(recibidos).toHaveBeenCalledWith(errores);
    expect(store.reservaPendiente()).toBeNull();
  });
});
