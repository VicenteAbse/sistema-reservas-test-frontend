import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { REGLAS_RESERVA } from '../../../../core/config/negocio';
import { HorarioDisponible, Servicio } from '../../../../core/models';
import { DisponibilidadApi } from '../../../../core/services/disponibilidad.api';
import { aFechaLocal, deFechaLocal, horaEnSantiago, hoyEnSantiago, sumarDias } from '../../../../core/utils/fechas';
import { Cargando } from '../../../../shared/components/cargando';
import { EstadoVacio } from '../../../../shared/components/estado-vacio';
import { FechaClPipe } from '../../../../shared/pipes/fecha-cl.pipe';
import { ReservaFlowStore } from '../reserva-flow.store';

/** Paso 1: calendario con los días disponibles y luego los horarios libres del día. */
@Component({
  selector: 'app-paso-fecha-hora',
  imports: [MatDatepickerModule, MatChipsModule, MatButtonModule, MatIconModule, Cargando, EstadoVacio, FechaClPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="layout">
      <section class="calendario" aria-labelledby="titulo-fecha">
        <h3 id="titulo-fecha">Elige un día</h3>
        @if (cargandoDias()) {
          <app-cargando mensaje="Buscando días disponibles…" />
        } @else if (errorDias()) {
          <app-estado-vacio icono="cloud_off" titulo="No pudimos cargar la disponibilidad">
            <button mat-stroked-button type="button" (click)="cargarDias()">Reintentar</button>
          </app-estado-vacio>
        } @else if (diasDisponibles().size === 0) {
          <app-estado-vacio
            icono="event_busy"
            titulo="Sin horas disponibles"
            detalle="No quedan horas para este servicio en los próximos días."
          />
        } @else {
          <mat-calendar
            [selected]="fechaSeleccionada()"
            [startAt]="inicioCalendario()"
            [minDate]="minimo"
            [maxDate]="maximo"
            [dateFilter]="filtroDias()"
            (selectedChange)="elegirFecha($event)"
          />
        }
      </section>

      <section class="horarios" aria-labelledby="titulo-hora" aria-live="polite">
        <h3 id="titulo-hora">Elige un horario</h3>
        @if (!store.fecha()) {
          <p class="ayuda">Selecciona un día en el calendario para ver los horarios.</p>
        } @else {
          <p class="fecha-elegida">{{ store.fecha() | fechaCl: 'fechaLarga' }}</p>
          @if (cargandoHorarios()) {
            <app-cargando mensaje="Buscando horarios…" />
          } @else if (horarios().length === 0) {
            <app-estado-vacio icono="event_busy" titulo="Ya no quedan horarios este día" detalle="Prueba con otra fecha." />
          } @else {
            <mat-chip-listbox aria-label="Horarios disponibles" [value]="store.horario()?.inicio" (change)="elegirHorario($event.value)">
              @for (h of horarios(); track h.inicio) {
                <mat-chip-option [value]="h.inicio">{{ hora(h.inicio) }}</mat-chip-option>
              }
            </mat-chip-listbox>
            @if (finSeleccion()) {
              <p class="ayuda">Tu sesión termina a las {{ finSeleccion() }}.</p>
            }
          }
        }
      </section>
    </div>

    <div class="acciones">
      <button mat-flat-button type="button" [disabled]="!store.horarioElegido()" (click)="continuar.emit()">
        Continuar
        <mat-icon iconPositionEnd>arrow_forward</mat-icon>
      </button>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(280px, 360px) 1fr; gap: 32px; }
    h3 { font: var(--mat-sys-title-medium); margin: 0 0 12px; }
    mat-calendar { border: 1px solid var(--mat-sys-outline-variant); border-radius: 16px; }
    .fecha-elegida { font: var(--mat-sys-title-medium); color: var(--mat-sys-primary); margin: 0 0 12px; }
    .fecha-elegida::first-letter { text-transform: uppercase; }
    .ayuda { color: var(--mat-sys-on-surface-variant); }
    mat-chip-option { font-variant-numeric: tabular-nums; }
    .acciones { display: flex; justify-content: flex-end; margin-top: 24px; }
    @media (max-width: 760px) { .layout { grid-template-columns: 1fr; gap: 16px; } }
  `,
})
export class PasoFechaHora implements OnInit {
  readonly servicio = input.required<Servicio>();
  readonly continuar = output<void>();

  protected readonly store = inject(ReservaFlowStore);
  private readonly disponibilidad = inject(DisponibilidadApi);

  private readonly hoy = hoyEnSantiago();
  private readonly hasta = sumarDias(this.hoy, REGLAS_RESERVA.diasMaximosAnticipacion);
  protected readonly minimo = deFechaLocal(this.hoy);
  protected readonly maximo = deFechaLocal(this.hasta);

  protected readonly diasDisponibles = signal<Set<string>>(new Set());
  protected readonly cargandoDias = signal(true);
  protected readonly errorDias = signal(false);
  protected readonly horarios = signal<HorarioDisponible[]>([]);
  protected readonly cargandoHorarios = signal(false);

  /** Nueva función cada vez que cambian los días, para que mat-calendar se vuelva a pintar. */
  protected readonly filtroDias = computed(() => {
    const dias = this.diasDisponibles();
    return (fecha: Date | null) => !!fecha && dias.has(aFechaLocal(fecha));
  });
  protected readonly fechaSeleccionada = computed(() => {
    const fecha = this.store.fecha();
    return fecha ? deFechaLocal(fecha) : null;
  });
  protected readonly inicioCalendario = computed(() => {
    const primera = [...this.diasDisponibles()].sort()[0];
    return this.fechaSeleccionada() ?? (primera ? deFechaLocal(primera) : this.minimo);
  });
  protected readonly finSeleccion = computed(() => {
    const h = this.store.horario();
    return h ? horaEnSantiago(h.fin) : '';
  });

  ngOnInit(): void {
    this.cargarDias();
  }

  /** Recarga días y horarios (ej. cuando el horario elegido fue tomado por otra persona). */
  recargar(): void {
    this.cargarDias();
  }

  protected hora(instante: string): string {
    return horaEnSantiago(instante);
  }

  cargarDias(): void {
    this.cargandoDias.set(true);
    this.errorDias.set(false);
    this.disponibilidad.diasDisponibles(this.servicio().id, this.hoy, this.hasta).subscribe({
      next: (dias) => {
        this.diasDisponibles.set(new Set(dias));
        this.cargandoDias.set(false);
        const fecha = this.store.fecha();
        if (fecha && dias.includes(fecha)) {
          this.cargarHorarios(fecha);
        } else if (fecha) {
          this.store.seleccionarFecha(null);
        }
      },
      error: () => {
        this.errorDias.set(true);
        this.cargandoDias.set(false);
      },
    });
  }

  protected elegirFecha(fecha: Date | null): void {
    if (!fecha) return;
    const valor = aFechaLocal(fecha);
    this.store.seleccionarFecha(valor);
    this.cargarHorarios(valor);
  }

  protected elegirHorario(inicio: string | null | undefined): void {
    this.store.seleccionarHorario(this.horarios().find((h) => h.inicio === inicio) ?? null);
  }

  private cargarHorarios(fecha: string): void {
    this.cargandoHorarios.set(true);
    this.disponibilidad.horariosDisponibles(this.servicio().id, fecha).subscribe({
      next: (horarios) => {
        this.horarios.set(horarios);
        this.cargandoHorarios.set(false);
        // Si el horario guardado ya no está libre, se descarta.
        const elegido = this.store.horario();
        if (elegido && !horarios.some((h) => h.inicio === elegido.inicio)) {
          this.store.seleccionarHorario(null);
        }
      },
      error: () => {
        this.horarios.set([]);
        this.cargandoHorarios.set(false);
      },
    });
  }
}
