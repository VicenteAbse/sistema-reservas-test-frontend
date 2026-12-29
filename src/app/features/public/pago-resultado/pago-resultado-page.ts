import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Subscription, tap } from 'rxjs';
import { APP_ENV } from '../../../core/config/app-env';
import { aApiError } from '../../../core/http/api-error';
import { ETIQUETA_METODO_PAGO, EstadoReservaResponse, MetodoPago } from '../../../core/models';
import { NotificationService } from '../../../core/notification/notification.service';
import { PasarelaRedirectService } from '../../../core/payment/pasarela-redirect.service';
import { PagosApi } from '../../../core/services/pagos.api';
import { ReservasApi } from '../../../core/services/reservas.api';
import { sondear } from '../../../core/utils/polling';
import { Cargando } from '../../../shared/components/cargando';
import { Countdown } from '../../../shared/components/countdown';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';
import { ReservaFlowStore } from '../reservar/reserva-flow.store';
import { admiteReintento, EstadoNavegacionResultado, VistaResultado, vistaResultado } from './vista-resultado';

export const POLLING = { intervaloMs: 3000, duracionMaxMs: 2 * 60_000 } as const;

interface Presentacion {
  icono: string;
  titulo: string;
  detalle: string;
  tono: 'exito' | 'error' | 'pendiente' | 'neutro';
}

const PRESENTACION: Record<VistaResultado, Presentacion> = {
  confirmada: {
    icono: 'check_circle',
    titulo: '¡Reserva confirmada!',
    detalle: 'Recibimos tu pago. ¡Te esperamos!',
    tono: 'exito',
  },
  pendiente: {
    icono: 'hourglass_top',
    titulo: 'Estamos confirmando tu pago',
    detalle: 'La pasarela aún está procesando el pago. Esta página se actualiza sola, no es necesario recargarla.',
    tono: 'pendiente',
  },
  rechazada: {
    icono: 'credit_card_off',
    titulo: 'El pago fue rechazado',
    detalle: 'No se realizó ningún cargo. Puedes intentarlo nuevamente con otro medio de pago mientras tu hora siga reservada.',
    tono: 'error',
  },
  'sin-pago': {
    icono: 'pending',
    titulo: 'El pago no se completó',
    detalle: 'Tu hora sigue reservada por unos minutos. Puedes completar el pago ahora.',
    tono: 'pendiente',
  },
  expirada: {
    icono: 'timer_off',
    titulo: 'La reserva expiró',
    detalle: 'El plazo para pagar terminó y el horario quedó liberado. Puedes hacer una nueva reserva.',
    tono: 'neutro',
  },
  cancelada: {
    icono: 'event_busy',
    titulo: 'La reserva fue cancelada',
    detalle: 'Si crees que es un error, contáctanos.',
    tono: 'neutro',
  },
};

/** El contador llegó a cero, pero el backend todavía no informa que la reserva expiró. */
const PLAZO_VENCIDO: Presentacion = {
  icono: 'timer_off',
  titulo: 'El plazo para pagar terminó',
  detalle: 'Estamos confirmando el estado final de tu reserva. Esta página se actualiza sola.',
  tono: 'neutro',
};

/** /pago/resultado/:reservaId: retorno desde la pasarela. Consulta el estado y hace polling si está pendiente. */
@Component({
  selector: 'app-pago-resultado-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    Cargando,
    Countdown,
    EstadoVacio,
    ClpPipe,
    FechaClPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pago-resultado-page.html',
  styleUrl: './pago-resultado-page.scss',
})
export class PagoResultadoPage {
  readonly reservaId = input.required<string>();

  private readonly reservasApi = inject(ReservasApi);
  private readonly pagosApi = inject(PagosApi);
  private readonly pasarela = inject(PasarelaRedirectService);
  private readonly notifications = inject(NotificationService);
  private readonly flujo = inject(ReservaFlowStore);

  protected readonly mercadoPago = inject(APP_ENV).mercadoPago;
  protected readonly etiquetasMetodo = ETIQUETA_METODO_PAGO;
  protected readonly estado = signal<EstadoReservaResponse | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly consultando = signal(false);
  /** La última consulta falló (red o servidor) y se seguirá intentando. */
  protected readonly sinConexion = signal(false);
  /** El contador llegó a cero: ya no se ofrece pagar, el backend decide el estado final. */
  protected readonly plazoVencido = signal(false);
  /**
   * El cliente no terminó el pago en la pasarela, aunque el backend aún lo tenga PENDIENTE: se le ofrece pagar
   * de nuevo en vez de hacerlo esperar.
   */
  protected readonly pagoSinCompletar = signal(
    (inject(Location).getState() as EstadoNavegacionResultado | null)?.pagoSinCompletar === true,
  );
  /** Se acabó el tiempo de polling y el estado aún no es definitivo. */
  protected readonly pollingAgotado = signal(false);
  protected readonly reintentando = signal<MetodoPago | null>(null);

  protected readonly vista = computed(() => {
    const e = this.estado();
    if (!e) return null;
    const vista = vistaResultado(e);
    return vista === 'pendiente' && this.pagoSinCompletar() ? 'sin-pago' : vista;
  });
  protected readonly presentacion = computed(() => {
    const v = this.vista();
    if (!v) return null;
    return this.plazoVencido() && !esDefinitiva(v) ? PLAZO_VENCIDO : PRESENTACION[v];
  });
  protected readonly puedeReintentar = computed(() => {
    const v = this.vista();
    return v !== null && admiteReintento(v) && !this.plazoVencido();
  });
  protected readonly muestraContador = computed(() => {
    const v = this.vista();
    return v !== null && !esDefinitiva(v);
  });

  private polling?: Subscription;

  constructor() {
    effect(() => {
      const id = this.reservaId();
      untracked(() => {
        this.plazoVencido.set(false);
        this.iniciarConsulta(id);
      });
    });
    inject(DestroyRef).onDestroy(() => this.polling?.unsubscribe());
  }

  /**
   * Consulta el estado; si el pago está pendiente (o el plazo venció y falta el estado final), sigue
   * consultando cada 3 s hasta 2 min.
   */
  protected iniciarConsulta(id: string = this.reservaId()): void {
    this.polling?.unsubscribe();
    this.pollingAgotado.set(false);
    this.consultando.set(true);
    this.error.set(null);

    let ultimaFalla = 'No pudimos consultar el estado de tu reserva.';
    this.polling = sondear(() => this.reservasApi.consultarEstado(id), {
      ...POLLING,
      terminado: (e) => (this.plazoVencido() ? esDefinitiva(vistaResultado(e)) : vistaResultado(e) !== 'pendiente'),
      esErrorFatal: (e) => aApiError(e).status === 404,
      alFallar: (e) => {
        this.sinConexion.set(true);
        ultimaFalla = aApiError(e).mensaje;
      },
    }).subscribe({
      next: (estado) => {
        this.estado.set(estado);
        this.sinConexion.set(false);
        this.cargando.set(false);
        if (esDefinitiva(vistaResultado(estado))) this.flujo.olvidarReserva(id);
        else this.flujo.marcarResultadoVisto(id);
      },
      error: (err: unknown) => {
        this.error.set(aApiError(err).status === 404 ? 'No encontramos esta reserva.' : aApiError(err).mensaje);
        this.cargando.set(false);
        this.consultando.set(false);
      },
      complete: () => {
        this.consultando.set(false);
        this.cargando.set(false);
        this.sinConexion.set(false);
        const v = this.vista();
        if (v === 'pendiente' || (v && this.plazoVencido() && !esDefinitiva(v))) {
          this.pollingAgotado.set(true);
        } else if (!v) {
          this.error.set(ultimaFalla);
        }
      },
    });
  }

  /**
   * Al terminar el contador se deja de ofrecer el pago y se consulta hasta tener el estado final: el reloj del
   * cliente puede ir adelantado, así que el backend puede tardar en marcarla EXPIRADA.
   */
  protected alExpirar(): void {
    this.plazoVencido.set(true);
    this.iniciarConsulta();
  }

  protected reintentarPago(metodo: MetodoPago): void {
    this.reintentando.set(metodo);
    this.pagosApi
      .iniciarPago(this.reservaId(), metodo)
      .pipe(tap((respuesta) => this.pasarela.redirigir(respuesta)))
      .subscribe({
        error: (err: unknown) => {
          this.reintentando.set(null);
          this.pagoSinCompletar.set(true);
          this.notifications.errorDe(err);
          this.iniciarConsulta();
        },
      });
  }
}

/** Estados que ya no cambian: no hay nada más que consultar ni que pagar. */
function esDefinitiva(vista: VistaResultado): boolean {
  return vista === 'confirmada' || vista === 'expirada' || vista === 'cancelada';
}
