import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, switchMap } from 'rxjs';
import { Servicio } from '../../../core/models';
import { NotificationService } from '../../../core/notification/notification.service';
import { AdminServiciosApi } from '../../../core/services/admin.api';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/components/confirm-dialog';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { DuracionPipe } from '../../../shared/pipes/duracion.pipe';
import { ServicioFormDialog } from './servicio-form-dialog';

@Component({
  selector: 'app-admin-servicios-page',
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, EstadoVacio, ClpPipe, DuracionPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../admin-page.scss',
  template: `
    <div class="encabezado">
      <h1>Servicios</h1>
      <button mat-flat-button type="button" (click)="abrirFormulario(null)"><mat-icon>add</mat-icon> Nuevo servicio</button>
    </div>

    <div class="tabla-contenedor carga-tabla">
      @if (cargando()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <table mat-table [dataSource]="servicios()">
        <ng-container matColumnDef="nombre">
          <th mat-header-cell *matHeaderCellDef>Servicio</th>
          <td mat-cell *matCellDef="let s" [class.inactivo]="!s.activo">
            {{ s.nombre }}<br />
            <span class="secundario descripcion">{{ s.descripcion }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="duracion">
          <th mat-header-cell *matHeaderCellDef>Duración</th>
          <td mat-cell *matCellDef="let s">{{ s.duracionMinutos | duracion }}</td>
        </ng-container>
        <ng-container matColumnDef="precio">
          <th mat-header-cell *matHeaderCellDef class="numero">Precio</th>
          <td mat-cell *matCellDef="let s" class="numero">{{ s.precio | clp }}</td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let s">
            <span class="estado" [class.activo]="s.activo">{{ s.activo ? 'Activo' : 'Inactivo' }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="acciones">
          <th mat-header-cell *matHeaderCellDef><span class="sr-only">Acciones</span></th>
          <td mat-cell *matCellDef="let s" class="acciones">
            <button mat-icon-button type="button" (click)="abrirFormulario(s)" matTooltip="Editar" [attr.aria-label]="'Editar ' + s.nombre">
              <mat-icon>edit</mat-icon>
            </button>
            @if (s.activo) {
              <button mat-icon-button type="button" (click)="desactivar(s)" matTooltip="Desactivar" [attr.aria-label]="'Desactivar ' + s.nombre">
                <mat-icon>visibility_off</mat-icon>
              </button>
            } @else {
              <button mat-icon-button type="button" (click)="activar(s)" matTooltip="Activar" [attr.aria-label]="'Activar ' + s.nombre">
                <mat-icon>visibility</mat-icon>
              </button>
            }
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let row; columns: columnas"></tr>
      </table>
      @if (!cargando() && servicios().length === 0) {
        <app-estado-vacio icono="spa" titulo="Aún no hay servicios" detalle="Crea el primero con el botón Nuevo servicio." />
      }
    </div>
  `,
  styles: `
    .descripcion { display: inline-block; max-width: 420px; white-space: normal; }
    .inactivo { opacity: 0.6; }
    .estado {
      padding: 2px 10px; border-radius: 999px; font: var(--mat-sys-label-medium);
      background: var(--mat-sys-surface-container-highest); color: var(--mat-sys-on-surface-variant);
      &.activo { background: var(--app-color-exito-container); color: var(--app-color-on-exito-container); }
    }
    .acciones { text-align: right; }
  `,
})
export class AdminServiciosPage implements OnInit {
  private readonly api = inject(AdminServiciosApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly columnas = ['nombre', 'duracion', 'precio', 'estado', 'acciones'];
  protected readonly servicios = signal<Servicio[]>([]);
  protected readonly cargando = signal(false);

  ngOnInit(): void {
    this.cargar();
  }

  protected abrirFormulario(servicio: Servicio | null): void {
    this.dialog
      .open<ServicioFormDialog, Servicio | null, Servicio>(ServicioFormDialog, { data: servicio, width: '560px', maxWidth: 'calc(100vw - 32px)' })
      .afterClosed()
      .pipe(filter((guardado): guardado is Servicio => !!guardado))
      .subscribe((guardado) => {
        this.notifications.exito(servicio ? `"${guardado.nombre}" actualizado.` : `"${guardado.nombre}" creado.`);
        this.cargar();
      });
  }

  protected desactivar(servicio: Servicio): void {
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          titulo: 'Desactivar servicio',
          mensaje: `"${servicio.nombre}" dejará de mostrarse en el sitio y no se podrá reservar. Las reservas existentes se mantienen.`,
          confirmar: 'Desactivar',
          peligroso: true,
        },
      })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.desactivar(servicio.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.exito(`"${servicio.nombre}" desactivado.`);
          this.cargar();
        },
        error: (e: unknown) => this.notifications.errorDe(e),
      });
  }

  protected activar(servicio: Servicio): void {
    const { id: _id, ...request } = servicio;
    this.api.actualizar(servicio.id, { ...request, activo: true }).subscribe({
      next: () => {
        this.notifications.exito(`"${servicio.nombre}" activado.`);
        this.cargar();
      },
      error: (e: unknown) => this.notifications.errorDe(e),
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.api.listar().subscribe({
      next: (servicios) => {
        this.servicios.set(servicios);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
