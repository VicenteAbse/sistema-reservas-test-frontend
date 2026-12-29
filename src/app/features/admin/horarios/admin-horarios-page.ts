import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, forkJoin, switchMap } from 'rxjs';
import { BloqueHorario, Feriado } from '../../../core/models';
import { NotificationService } from '../../../core/notification/notification.service';
import { AdminHorariosApi } from '../../../core/services/admin.api';
import { diaSemanaIso, hoyEnSantiago, rangoFechas, sumarDias } from '../../../core/utils/fechas';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/components/confirm-dialog';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';
import { BloqueFormData, BloqueFormDialog } from './bloque-form-dialog';

/** Lunes de la semana de una fecha local. */
function lunesDe(fecha: string): string {
  return sumarDias(fecha, 1 - diaSemanaIso(fecha));
}

@Component({
  selector: 'app-admin-horarios-page',
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, FechaClPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../admin-page.scss',
  template: `
    <div class="encabezado">
      <h1>Horarios de atención</h1>
      <div class="botones">
        <button mat-stroked-button type="button" (click)="abrir('lote')"><mat-icon>date_range</mat-icon> Crear en lote</button>
        <button mat-flat-button type="button" (click)="abrir('dia')"><mat-icon>add</mat-icon> Agregar bloque</button>
      </div>
    </div>

    <div class="semana-nav">
      <button mat-icon-button type="button" (click)="moverSemana(-1)" aria-label="Semana anterior"><mat-icon>chevron_left</mat-icon></button>
      <span class="rango">{{ lunes() | fechaCl: 'diaMes' }} – {{ domingo() | fechaCl: 'diaMes' }}</span>
      <button mat-icon-button type="button" (click)="moverSemana(1)" aria-label="Semana siguiente"><mat-icon>chevron_right</mat-icon></button>
      <button mat-button type="button" (click)="irAHoy()">Hoy</button>
    </div>

    <div class="carga-tabla">
      @if (cargando()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <div class="semana">
        @for (dia of dias(); track dia.fecha) {
          <section class="dia" [class.hoy]="dia.fecha === hoy" [attr.aria-label]="dia.fecha | fechaCl: 'fechaLarga'">
            <header>
              <span class="nombre">{{ dia.fecha | fechaCl: 'fecha' }}</span>
              <button mat-icon-button type="button" (click)="abrir('dia', dia.fecha)" matTooltip="Agregar bloque" aria-label="Agregar bloque este día">
                <mat-icon>add</mat-icon>
              </button>
            </header>
            @if (dia.feriado) {
              <p class="feriado">Feriado: {{ dia.feriado }}</p>
            }
            @for (b of dia.bloques; track b.id) {
              <div class="bloque">
                <span>{{ b.horaInicio }} – {{ b.horaFin }}</span>
                <button mat-icon-button type="button" (click)="eliminar(b)" matTooltip="Eliminar" [attr.aria-label]="'Eliminar bloque ' + b.horaInicio + ' a ' + b.horaFin">
                  <mat-icon>delete</mat-icon>
                </button>
              </div>
            } @empty {
              <p class="cerrado">Cerrado</p>
            }
          </section>
        }
      </div>
    </div>
    <p class="secundario">
      Los clientes ven horarios cada 30 minutos dentro de estos bloques, según la duración de cada servicio.
      Los feriados no tienen atención, salvo que agregues un bloque ese día.
    </p>
  `,
  styles: `
    .botones { display: flex; gap: 8px; flex-wrap: wrap; }
    .semana-nav { display: flex; align-items: center; gap: 4px; margin-bottom: 12px; }
    .rango { font: var(--mat-sys-title-medium); min-width: 260px; text-align: center; }
    .rango::first-letter { text-transform: uppercase; }
    .semana { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; padding-top: 4px; }
    .dia {
      min-height: 160px;
      padding: 8px;
      border-radius: 12px;
      border: 1px solid var(--mat-sys-outline-variant);
      background: var(--mat-sys-surface);
      &.hoy { border-color: var(--mat-sys-primary); box-shadow: inset 0 0 0 1px var(--mat-sys-primary); }
      header { display: flex; justify-content: space-between; align-items: center; }
    }
    .nombre { font: var(--mat-sys-label-large); text-transform: capitalize; }
    .bloque {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 6px;
      padding-left: 10px;
      border-radius: 8px;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cerrado { color: var(--mat-sys-outline); font: var(--mat-sys-body-small); margin: 8px 0 0; }
    .feriado {
      margin: 4px 0 0;
      padding: 4px 8px;
      border-radius: 8px;
      font: var(--mat-sys-body-small);
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    @media (max-width: 600px) { .semana { grid-template-columns: 1fr; } .dia { min-height: auto; } }
  `,
})
export class AdminHorariosPage implements OnInit {
  private readonly api = inject(AdminHorariosApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly hoy = hoyEnSantiago();
  protected readonly lunes = signal(lunesDe(this.hoy));
  protected readonly domingo = computed(() => sumarDias(this.lunes(), 6));
  protected readonly bloques = signal<BloqueHorario[]>([]);
  protected readonly feriados = signal<Feriado[]>([]);
  protected readonly cargando = signal(false);
  protected readonly dias = computed(() =>
    rangoFechas(this.lunes(), this.domingo()).map((fecha) => ({
      fecha,
      feriado: this.feriados().find((f) => f.fecha === fecha)?.nombre,
      bloques: this.bloques().filter((b) => b.fecha === fecha),
    })),
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected moverSemana(delta: number): void {
    this.lunes.update((l) => sumarDias(l, delta * 7));
    this.cargar();
  }

  protected irAHoy(): void {
    this.lunes.set(lunesDe(this.hoy));
    this.cargar();
  }

  protected abrir(modo: BloqueFormData['modo'], fecha: string = this.lunes() > this.hoy ? this.lunes() : this.hoy): void {
    this.dialog
      .open<BloqueFormDialog, BloqueFormData, BloqueHorario[]>(BloqueFormDialog, {
        data: { modo, fecha },
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .pipe(filter((creados): creados is BloqueHorario[] => !!creados))
      .subscribe((creados) => {
        this.notifications.exito(creados.length === 1 ? 'Bloque creado.' : `${creados.length} bloques creados.`);
        this.cargar();
      });
  }

  protected eliminar(bloque: BloqueHorario): void {
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          titulo: 'Eliminar bloque',
          mensaje: `Se eliminará el bloque de ${bloque.horaInicio} a ${bloque.horaFin}. Los clientes ya no podrán reservar en ese horario.`,
          confirmar: 'Eliminar',
          peligroso: true,
        },
      })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.eliminar(bloque.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.exito('Bloque eliminado.');
          this.cargar();
        },
        error: (e: unknown) => this.notifications.errorDe(e),
      });
  }

  private cargar(): void {
    this.cargando.set(true);
    forkJoin({
      bloques: this.api.listar(this.lunes(), this.domingo()),
      feriados: this.api.listarFeriados(this.lunes(), this.domingo()),
    }).subscribe({
      next: ({ bloques, feriados }) => {
        this.bloques.set(bloques);
        this.feriados.set(feriados);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
