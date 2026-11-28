import { DOCUMENT, inject, InjectionToken } from '@angular/core';

/** `window` inyectable, para poder reemplazarlo en los tests (ej. `location.assign`). */
export const WINDOW = new InjectionToken<Window>('WINDOW', {
  providedIn: 'root',
  factory: () => {
    const win = inject(DOCUMENT).defaultView;
    if (!win) {
      throw new Error('window no está disponible en este entorno');
    }
    return win;
  },
});
