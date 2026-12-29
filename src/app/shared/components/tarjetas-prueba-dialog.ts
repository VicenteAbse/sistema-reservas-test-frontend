import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { APP_ENV } from '../../core/config/app-env';
import {
  AUTENTICACION_WEBPAY,
  DOC_MERCADO_PAGO,
  DOC_WEBPAY,
  TARJETAS_MERCADO_PAGO,
  TARJETAS_WEBPAY,
  TITULARES_MERCADO_PAGO,
} from './tarjetas-prueba';

@Component({
  selector: 'app-tarjetas-prueba-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTabsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Tarjetas de prueba</h2>
    <mat-dialog-content>
      @if (useMocks) {
        <p class="aviso">
          <mat-icon aria-hidden="true">info</mat-icon>
          <span>
            En esta demo la pasarela está <strong>simulada</strong>: elegirás "aprobar" o "rechazar" sin ingresar
            tarjeta. Estos datos sirven cuando el sitio se conecta a los ambientes sandbox reales.
          </span>
        </p>
      }
      <mat-tab-group mat-stretch-tabs="false">
        <mat-tab label="Webpay Plus">
          <div class="tabla-scroll">
            <table>
              <thead>
                <tr><th>Tarjeta</th><th>Número</th><th>CVV</th><th>Resultado</th></tr>
              </thead>
              <tbody>
                @for (t of webpay; track t.numero) {
                  <tr>
                    <td>{{ t.marca }} <small>{{ t.tipo }}</small></td>
                    <td class="mono">{{ t.numero }}</td>
                    <td class="mono">{{ t.cvv }}</td>
                    <td [class.ok]="t.aprobada" [class.ko]="t.aprobada === false">{{ t.resultado }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p>
            Vencimiento: cualquier fecha futura. Autenticación bancaria: RUT
            <span class="mono">{{ auth.rut }}</span>, clave <span class="mono">{{ auth.clave }}</span>.
          </p>
          <a mat-button [href]="docWebpay" target="_blank" rel="noopener">
            Documentación de Transbank <mat-icon iconPositionEnd>open_in_new</mat-icon>
          </a>
        </mat-tab>
        @if (conMercadoPago) {
          <mat-tab label="Mercado Pago">
            <div class="tabla-scroll">
              <table>
                <thead>
                  <tr><th>Tarjeta</th><th>Número</th><th>CVV</th><th>Vence</th></tr>
                </thead>
                <tbody>
                  @for (t of mercadoPago; track t.numero) {
                    <tr>
                      <td>{{ t.marca }} <small>{{ t.tipo }}</small></td>
                      <td class="mono">{{ t.numero }}</td>
                      <td class="mono">{{ t.cvv }}</td>
                      <td class="mono">{{ t.vencimiento }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p>El resultado depende del <strong>nombre del titular</strong>:</p>
            <div class="tabla-scroll">
              <table>
                <thead>
                  <tr><th>Titular</th><th>Resultado</th><th>Documento</th></tr>
                </thead>
                <tbody>
                  @for (t of titulares; track t.titular) {
                    <tr>
                      <td class="mono">{{ t.titular }}</td>
                      <td>{{ t.resultado }}</td>
                      <td>{{ t.documento }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <a mat-button [href]="docMercadoPago" target="_blank" rel="noopener">
              Documentación de Mercado Pago <mat-icon iconPositionEnd>open_in_new</mat-icon>
            </a>
          </mat-tab>
        }
      </mat-tab-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button mat-dialog-close>Entendido</button>
    </mat-dialog-actions>
  `,
  styles: `
    .aviso {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 12px;
      border-radius: 8px;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
      mat-icon { flex-shrink: 0; }
    }
    .tabla-scroll { overflow-x: auto; margin-top: 12px; }
    table { border-collapse: collapse; width: 100%; font: var(--mat-sys-body-medium); }
    th, td { text-align: left; padding: 6px 10px; border-bottom: 1px solid var(--mat-sys-outline-variant); white-space: nowrap; }
    th { font: var(--mat-sys-label-large); color: var(--mat-sys-on-surface-variant); }
    small { color: var(--mat-sys-on-surface-variant); }
    .mono { font-family: ui-monospace, 'SF Mono', Menlo, monospace; }
    .ok { color: var(--app-color-exito); font-weight: 500; }
    .ko { color: var(--mat-sys-error); font-weight: 500; }
  `,
})
export class TarjetasPruebaDialog {
  protected readonly useMocks = inject(APP_ENV).useMocks;
  protected readonly conMercadoPago = inject(APP_ENV).mercadoPago;
  protected readonly webpay = TARJETAS_WEBPAY;
  protected readonly mercadoPago = TARJETAS_MERCADO_PAGO;
  protected readonly titulares = TITULARES_MERCADO_PAGO;
  protected readonly auth = AUTENTICACION_WEBPAY;
  protected readonly docWebpay = DOC_WEBPAY;
  protected readonly docMercadoPago = DOC_MERCADO_PAGO;
}
