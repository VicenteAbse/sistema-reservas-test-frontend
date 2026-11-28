import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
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
import { admiteReintento, VistaResultado, vistaResultado } from './vista-resultado';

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
    detalle: 'Recibimos tu pago. Te enviamos la confirmación por correo. ¡Te esperamos!',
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

  protected readonly etiquetasMetodo = ETIQUETA_METODO_PAGO;
  protected readonly estado = signal<EstadoReservaResponse | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly consultando = signal(false);
  /** Se acabó el tiempo de polling y el pago sigue pendiente. */
  protected readonly pollingAgotado = signal(false);
  protected readonly reintentando = signal<MetodoPago | null>(null);

  protected readonly vista = computed(() => {
    const e = this.estado();
    return e ? vistaResultado(e) : null;
  });
  protected readonly presentacion = computed(() => {
    const v = this.vista();
    return v ? PRESENTACION[v] : null;
  });
  protected readonly puedeReintentar = computed(() => {
    const v = this.vista();
    return v !== null && admiteReintento(v);
  });
  protected readonly muestraContador = computed(() => this.puedeReintentar() || this.vista() === 'pendiente');

  private polling?: Subscription;

  constructor() {
    effect(() => {
      const id = this.reservaId();
      untracked(() => this.iniciarConsulta(id));
    });
    inject(DestroyRef).onDestroy(() => this.polling?.unsubscribe());
  }

  /** Consulta el estado; si está pendiente, sigue consultando cada 3 s hasta 2 min. */
  protected iniciarConsulta(id: string = this.reservaId()): void {
    this.polling?.unsubscribe();
    this.pollingAgotado.set(false);
    this.consultando.set(true);
    this.error.set(null);

    this.polling = sondear(() => this.reservasApi.consultarEstado(id), {
      ...POLLING,
      terminado: (e) => vistaResultado(e) !== 'pendiente',
      esErrorFatal: (e) => aApiError(e).status === 404,
    }).subscribe({
      next: (estado) => {
        this.estado.set(estado);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.error.set(aApiError(err).status === 404 ? 'No encontramos esta reserva.' : aApiError(err).mensaje);
        this.cargando.set(false);
        this.consultando.set(false);
      },
      complete: () => {
        this.consultando.set(false);
        this.cargando.set(false);
        if (this.vista() === 'pendiente') {
          this.pollingAgotado.set(true);
        } else if (!this.estado()) {
          this.error.set('No pudimos consultar el estado de tu reserva.');
        }
      },
    });
  }

  /** Al terminar el contador, se vuelve a consultar: el backend la habrá marcado como EXPIRADA. */
  protected alExpirar(): void {
    if (this.vista() !== 'confirmada') {
      setTimeout(() => this.iniciarConsulta(), 1500);
    }
  }

  protected reintentarPago(metodo: MetodoPago): void {
    this.reintentando.set(metodo);
    this.pagosApi.iniciarPago(this.reservaId(), metodo).subscribe({
      next: (respuesta) => this.pasarela.redirigir(respuesta),
      error: (err: unknown) => {
        this.reintentando.set(null);
        this.notifications.errorDe(err);
        this.iniciarConsulta();
      },
    });
  }
}
