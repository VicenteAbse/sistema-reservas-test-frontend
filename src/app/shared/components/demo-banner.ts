import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { APP_ENV } from '../../core/config/app-env';
import { TarjetasPruebaDialog } from './tarjetas-prueba-dialog';

/** Aviso permanente de que el sitio es una demostración sin cobros reales. */
@Component({
  selector: 'app-demo-banner',
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="banner" role="note" aria-label="Aviso de sitio de demostración">
      <mat-icon aria-hidden="true">science</mat-icon>
      <p>
        <strong>Sitio de demostración.</strong>
        <span class="detalle"> No se realizan cobros reales: los pagos usan {{ mercadoPago ? 'los ambientes de prueba de Webpay y Mercado Pago' : 'el ambiente de prueba de Webpay' }}.</span>
      </p>
      <button mat-stroked-button type="button" (click)="verTarjetas()">
        <mat-icon>credit_card</mat-icon>
        Tarjetas de prueba
      </button>
    </div>
  `,
  styles: `
    .banner {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 8px 16px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
      font: var(--mat-sys-body-medium);
    }
    p { margin: 0; }
    button { --mat-button-outlined-label-text-color: var(--mat-sys-on-tertiary-container); flex-shrink: 0; }
    @media (max-width: 640px) {
      .banner { justify-content: space-between; }
      .detalle { display: none; }
      mat-icon:first-child { display: none; }
    }
  `,
})
export class DemoBanner {
  protected readonly mercadoPago = inject(APP_ENV).mercadoPago;
  private readonly dialog = inject(MatDialog);

  verTarjetas(): void {
    this.dialog.open(TarjetasPruebaDialog, { maxWidth: '720px', width: 'calc(100vw - 32px)', autoFocus: 'dialog' });
  }
}
