import { Routes } from '@angular/router';
import { authGuard, guestGuard } from '../../core/auth/auth.guards';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Ingresar · Administración',
    canActivate: [guestGuard],
    loadComponent: () => import('./login/login-page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canMatch: [authGuard],
    loadComponent: () => import('./layout/admin-shell').then((m) => m.AdminShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'reservas' },
      {
        path: 'reservas',
        title: 'Reservas · Administración',
        loadComponent: () => import('./reservas/admin-reservas-page').then((m) => m.AdminReservasPage),
      },
      {
        path: 'pagos',
        title: 'Pagos · Administración',
        loadComponent: () => import('./pagos/admin-pagos-page').then((m) => m.AdminPagosPage),
      },
      {
        path: 'servicios',
        title: 'Servicios · Administración',
        loadComponent: () => import('./servicios/admin-servicios-page').then((m) => m.AdminServiciosPage),
      },
      {
        path: 'horarios',
        title: 'Horarios · Administración',
        loadComponent: () => import('./horarios/admin-horarios-page').then((m) => m.AdminHorariosPage),
      },
    ],
  },
];
