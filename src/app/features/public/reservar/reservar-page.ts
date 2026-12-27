import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { aApiError, ErrorCampo } from '../../../core/http/api-error';
import { Servicio } from '../../../core/models';
import { ServiciosApi } from '../../../core/services/servicios.api';
import { Cargando } from '../../../shared/components/cargando';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { DuracionPipe } from '../../../shared/pipes/duracion.pipe';
import { PasoDatos } from './pasos/paso-datos';
import { PasoFechaHora } from './pasos/paso-fecha-hora';
import { PasoResumen } from './pasos/paso-resumen';
import { ReservaFlowStore } from './reserva-flow.store';
import { ReservaPendienteAviso } from './reserva-pendiente-aviso';

/** Asistente de reserva en 3 pasos para el servicio de la URL (/reservar/:servicioId). */
@Component({
  selector: 'app-reservar-page',
  imports: [
    RouterLink,
    MatStepperModule,
    MatButtonModule,
    MatIconModule,
    PasoFechaHora,
    PasoDatos,
    PasoResumen,
    ReservaPendienteAviso,
    Cargando,
    EstadoVacio,
    ClpPipe,
    DuracionPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="contenedor">
      <a mat-button routerLink="/" fragment="servicios" class="volver">
        <mat-icon>arrow_back</mat-icon> Servicios
      </a>

      <app-reserva-pendiente-aviso />

      @if (cargando()) {
        <app-cargando mensaje="Cargando servicio…" />
      } @else if (error()) {
        <app-estado-vacio icono="search_off" [titulo]="error()!" detalle="Vuelve al listado y elige otro servicio.">
          <a mat-flat-button routerLink="/">Ver servicios</a>
        </app-estado-vacio>
      } @else if (servicio(); as servicio) {
        <header class="encabezado">
          <h1>{{ servicio.nombre }}</h1>
          <p>{{ servicio.duracionMinutos | duracion }} · {{ servicio.precio | clp }}</p>
        </header>

        <mat-stepper
          linear
          #stepper
          [orientation]="esMovil() ? 'vertical' : 'horizontal'"
          (selectionChange)="pasoActual.set($event.selectedIndex)"
        >
          <mat-step label="Fecha y hora" [completed]="store.horarioElegido()">
            <app-paso-fecha-hora #pasoFecha [servicio]="servicio" (continuar)="avanzar(stepper)" />
          </mat-step>
          <mat-step label="Tus datos" [completed]="store.datosCompletos()">
            <app-paso-datos #pasoDatos (continuar)="avanzar(stepper)" (volver)="stepper.previous()" />
          </mat-step>
          <mat-step label="Confirmar y pagar">
            @if (pasoActual() === 2) {
              <app-paso-resumen
                (volver)="stepper.previous()"
                (horarioNoDisponible)="volverAElegirHorario()"
                (datosInvalidos)="volverADatos($event)"
              />
            }
          </mat-step>
        </mat-stepper>
      }
    </div>
  `,
  styles: `
    .volver { margin: 16px 0 0 -12px; }
    .encabezado {
      h1 { font: var(--mat-sys-headline-medium); font-family: var(--mat-sys-display-medium-font); margin: 8px 0 4px; }
      p { margin: 0 0 16px; color: var(--mat-sys-on-surface-variant); }
    }
    mat-stepper { background: transparent; }
  `,
})
export class ReservarPage {
  /** Parámetro de ruta (withComponentInputBinding). */
  readonly servicioId = input.required<string>();

  protected readonly store = inject(ReservaFlowStore);
  private readonly serviciosApi = inject(ServiciosApi);

  protected readonly servicio = signal<Servicio | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly pasoActual = signal(0);
  protected readonly esMovil = toSignal(
    inject(BreakpointObserver).observe('(max-width: 760px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  private readonly stepper = viewChild<MatStepper>('stepper');
  private readonly pasoFecha = viewChild<PasoFechaHora>('pasoFecha');
  private readonly pasoDatos = viewChild<PasoDatos>('pasoDatos');

  constructor() {
    effect(() => this.cargar(Number(this.servicioId())));
  }

  /**
   * El paso emite "continuar" justo después de guardar en el store; marcamos el paso como completo
   * de inmediato porque el binding [completed] recién se actualiza en el próximo ciclo de detección.
   */
  protected avanzar(stepper: MatStepper): void {
    if (stepper.selected) stepper.selected.completed = true;
    stepper.next();
  }

  protected volverAElegirHorario(): void {
    this.store.seleccionarHorario(null);
    const stepper = this.stepper();
    if (stepper) stepper.selectedIndex = 0;
    this.pasoFecha()?.recargar();
  }

  /** Vuelve al paso de datos y marca los campos que rechazó el backend. */
  protected volverADatos(errores: ErrorCampo[]): void {
    const stepper = this.stepper();
    if (stepper) stepper.selectedIndex = 1;
    this.pasoDatos()?.mostrarErrores(errores);
  }

  private cargar(id: number): void {
    this.cargando.set(true);
    this.error.set(null);
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('El servicio no existe');
      this.cargando.set(false);
      return;
    }
    this.serviciosApi.obtener(id).subscribe({
      next: (servicio) => {
        this.store.iniciar(servicio);
        this.servicio.set(servicio);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        const e = aApiError(err);
        this.error.set(e.status === 404 ? 'El servicio no existe o no está disponible' : e.mensaje);
        this.cargando.set(false);
      },
    });
  }
}
