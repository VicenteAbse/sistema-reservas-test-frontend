import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { NEGOCIO } from '../../../core/config/negocio';

@Component({
  selector: 'app-admin-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-sidenav-container class="contenedor-admin">
      <mat-sidenav #sidenav [mode]="esMovil() ? 'over' : 'side'" [opened]="!esMovil()" class="menu">
        <div class="marca"><mat-icon aria-hidden="true">spa</mat-icon> {{ negocio }}</div>
        <mat-nav-list>
          @for (item of menu; track item.ruta) {
            <a mat-list-item [routerLink]="item.ruta" routerLinkActive #rla="routerLinkActive" [activated]="rla.isActive" (click)="cerrarEnMovil()">
              <mat-icon matListItemIcon>{{ item.icono }}</mat-icon>
              <span matListItemTitle>{{ item.titulo }}</span>
            </a>
          }
        </mat-nav-list>
        <div class="pie-menu">
          <a mat-button routerLink="/"><mat-icon>storefront</mat-icon> Ver sitio público</a>
        </div>
      </mat-sidenav>

      <mat-sidenav-content>
        <mat-toolbar class="barra">
          @if (esMovil()) {
            <button mat-icon-button type="button" (click)="sidenav.toggle()" aria-label="Abrir menú">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <span class="titulo">Panel de administración</span>
          <span class="espacio"></span>
          <span class="usuario">{{ auth.usuario()?.nombre }}</span>
          <button mat-icon-button type="button" (click)="cerrarSesion()" matTooltip="Cerrar sesión" aria-label="Cerrar sesión">
            <mat-icon>logout</mat-icon>
          </button>
        </mat-toolbar>
        <main class="contenido">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    .contenedor-admin { min-height: 100vh; }
    .menu { width: 240px; border-right: 1px solid var(--mat-sys-outline-variant); display: flex; flex-direction: column; }
    .marca {
      display: flex; align-items: center; gap: 8px; height: 64px; padding: 0 20px;
      color: var(--mat-sys-primary); font: var(--mat-sys-title-medium); font-family: var(--mat-sys-display-medium-font);
    }
    .pie-menu { position: absolute; bottom: 16px; left: 8px; }
    .barra {
      position: sticky; top: 0; z-index: 2;
      background: var(--mat-sys-surface); border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .titulo { font: var(--mat-sys-title-medium); }
    .espacio { flex: 1; }
    .usuario { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); margin-right: 4px; }
    .contenido { padding: 24px; max-width: 1280px; }
    @media (max-width: 760px) {
      .usuario { display: none; }
      .contenido { padding: 16px; }
    }
  `,
})
export class AdminShell {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly sidenav = viewChild.required<MatSidenav>('sidenav');

  protected readonly negocio = NEGOCIO.nombre;
  protected readonly esMovil = toSignal(
    inject(BreakpointObserver).observe('(max-width: 900px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  protected readonly menu = [
    { ruta: '/admin/reservas', titulo: 'Reservas', icono: 'event_note' },
    { ruta: '/admin/pagos', titulo: 'Pagos', icono: 'payments' },
    { ruta: '/admin/servicios', titulo: 'Servicios', icono: 'spa' },
    { ruta: '/admin/horarios', titulo: 'Horarios', icono: 'schedule' },
  ];

  protected cerrarEnMovil(): void {
    if (this.esMovil()) void this.sidenav().close();
  }

  protected cerrarSesion(): void {
    this.auth.cerrarSesion();
    void this.router.navigate(['/admin/login']);
  }
}
