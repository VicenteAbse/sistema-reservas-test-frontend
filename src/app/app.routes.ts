import { Routes } from '@angular/router';
import { mockOnlyGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/public/layout/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Estudio Calma · Reserva tu hora',
        loadComponent: () => import('./features/public/inicio/inicio-page').then((m) => m.InicioPage),
      },
      {
        path: 'reservar/:servicioId',
        title: 'Reservar · Estudio Calma',
        loadComponent: () => import('./features/public/reservar/reservar-page').then((m) => m.ReservarPage),
      },
      {
        path: 'pago/simulado',
        title: 'Pasarela de prueba',
        canActivate: [mockOnlyGuard],
        loadComponent: () =>
          import('./features/public/pago-simulado/pago-simulado-page').then((m) => m.PagoSimuladoPage),
      },
      {
        path: 'pago/resultado/:reservaId',
        title: 'Resultado del pago · Estudio Calma',
        loadComponent: () =>
          import('./features/public/pago-resultado/pago-resultado-page').then((m) => m.PagoResultadoPage),
      },
    ],
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () => import('./pages/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
