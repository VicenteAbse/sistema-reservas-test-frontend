import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { EstadoVacio } from '../../shared/components/estado-vacio';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, MatButtonModule, EstadoVacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="contenedor">
      <app-estado-vacio icono="explore_off" titulo="Página no encontrada" detalle="La dirección no existe o fue movida.">
        <a mat-flat-button routerLink="/">Volver al inicio</a>
      </app-estado-vacio>
    </div>
  `,
  styles: `:host { display: block; padding-top: 10vh; }`,
})
export class NotFoundPage {}
