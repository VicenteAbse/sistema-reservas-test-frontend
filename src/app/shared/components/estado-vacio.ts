import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Mensaje para listas vacías o errores de carga, con espacio para acciones (ng-content). */
@Component({
  selector: 'app-estado-vacio',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="vacio">
      <mat-icon aria-hidden="true">{{ icono() }}</mat-icon>
      <p class="titulo">{{ titulo() }}</p>
      @if (detalle()) {
        <p class="detalle">{{ detalle() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .vacio { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 4px; padding: 40px 16px; }
    mat-icon { width: 48px; height: 48px; font-size: 48px; color: var(--mat-sys-outline); }
    .titulo { margin: 8px 0 0; font: var(--mat-sys-title-medium); white-space: pre-line; }
    .detalle { margin: 0 0 12px; color: var(--mat-sys-on-surface-variant); white-space: pre-line; }
  `,
})
export class EstadoVacio {
  readonly icono = input('inbox');
  readonly titulo = input.required<string>();
  readonly detalle = input('');
}
