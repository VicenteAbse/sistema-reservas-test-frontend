import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterOutlet } from '@angular/router';
import { APP_ENV } from '../../../core/config/app-env';
import { NEGOCIO } from '../../../core/config/negocio';
import { MockDatabase } from '../../../core/services/mock/mock-database';
import { NotificationService } from '../../../core/notification/notification.service';
import { DemoBanner } from '../../../shared/components/demo-banner';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, MatToolbarModule, MatButtonModule, MatIconModule, DemoBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (env.demoMode) {
      <app-demo-banner />
    }
    <header class="cabecera">
      <div class="contenedor fila">
        <a routerLink="/" class="marca" aria-label="{{ negocio.nombre }}, ir al inicio">
          <mat-icon aria-hidden="true">spa</mat-icon>
          <span>{{ negocio.nombre }}</span>
        </a>
        <nav>
          <a mat-button routerLink="/" fragment="servicios">Servicios</a>
          <a mat-button routerLink="/admin">
            <mat-icon>admin_panel_settings</mat-icon>
            <span class="ocultar-movil">Administración</span>
          </a>
        </nav>
      </div>
    </header>

    <main>
      <router-outlet />
    </main>

    <footer class="pie">
      <div class="contenedor columnas">
        <div>
          <strong>{{ negocio.nombre }}</strong>
          <p>{{ negocio.direccion }}</p>
          <p>{{ negocio.horarioAtencion }}</p>
        </div>
        <div>
          <p>{{ negocio.telefono }} · {{ negocio.email }}</p>
          <p class="nota">
            Proyecto de portafolio · Angular + Spring Boot · Pagos en ambientes de prueba.
          </p>
          @if (env.useMocks) {
            <button mat-button type="button" (click)="reiniciarDemo()">
              <mat-icon>restart_alt</mat-icon> Reiniciar datos de la demo
            </button>
          }
        </div>
      </div>
    </footer>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100vh; }
    main { flex: 1; }
    .cabecera {
      position: sticky;
      top: 0;
      z-index: 10;
      background: color-mix(in srgb, var(--mat-sys-surface) 92%, transparent);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .fila { display: flex; align-items: center; justify-content: space-between; height: 64px; }
    .marca {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      text-decoration: none;
      color: var(--mat-sys-primary);
      font: var(--mat-sys-title-large);
      font-family: var(--mat-sys-display-medium-font);
    }
    nav { display: flex; gap: 4px; }
    .pie {
      margin-top: 48px;
      padding: 32px 0;
      background: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface-variant);
    }
    .columnas { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 24px; }
    .pie p { margin: 4px 0; }
    .nota { font-style: italic; }
    @media (max-width: 600px) { .ocultar-movil { display: none; } }
  `,
})
export class PublicLayout {
  protected readonly env = inject(APP_ENV);
  protected readonly negocio = NEGOCIO;
  private readonly db = inject(MockDatabase);
  private readonly notifications = inject(NotificationService);

  reiniciarDemo(): void {
    this.db.reiniciar();
    this.notifications.info('Datos de la demo reiniciados.');
    location.reload();
  }
}
