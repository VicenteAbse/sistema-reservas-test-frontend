import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-cargando',
  imports: [MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cargando" role="status" aria-live="polite">
      <mat-progress-spinner mode="indeterminate" [diameter]="diametro()" />
      @if (mensaje()) {
        <p>{{ mensaje() }}</p>
      }
    </div>
  `,
  styles: `
    .cargando { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 32px 16px; }
    p { margin: 0; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Cargando {
  readonly mensaje = input<string>('');
  readonly diametro = input(40);
}
