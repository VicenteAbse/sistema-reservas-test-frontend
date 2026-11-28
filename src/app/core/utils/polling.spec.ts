import { Observable, of, throwError } from 'rxjs';
import { sondear } from './polling';

describe('sondear (polling)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function consultaQueDevuelve(valores: string[]): { consulta: () => Observable<string>; llamadas: () => number } {
    let i = 0;
    return {
      consulta: () => of(valores[Math.min(i++, valores.length - 1)]),
      llamadas: () => i,
    };
  }

  it('consulta de inmediato y cada intervalo hasta un valor terminal (que se emite)', () => {
    const { consulta, llamadas } = consultaQueDevuelve(['PENDIENTE', 'PENDIENTE', 'CONFIRMADA', 'X']);
    const emitidos: string[] = [];
    let completo = false;
    sondear(consulta, { intervaloMs: 3000, duracionMaxMs: 60_000, terminado: (v) => v !== 'PENDIENTE' }).subscribe({
      next: (v) => emitidos.push(v),
      complete: () => (completo = true),
    });

    vi.advanceTimersByTime(0);
    expect(emitidos).toEqual(['PENDIENTE']);
    vi.advanceTimersByTime(6000);
    expect(emitidos).toEqual(['PENDIENTE', 'PENDIENTE', 'CONFIRMADA']);
    expect(completo).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(llamadas()).toBe(3);
  });

  it('se detiene al agotar la duración máxima sin error', () => {
    const { consulta, llamadas } = consultaQueDevuelve(['PENDIENTE']);
    let completo = false;
    sondear(consulta, { intervaloMs: 3000, duracionMaxMs: 10_000, terminado: () => false }).subscribe({
      complete: () => (completo = true),
    });
    vi.advanceTimersByTime(10_000);
    expect(completo).toBe(true);
    expect(llamadas()).toBe(4); // t = 0, 3, 6, 9 s
  });

  it('ignora errores transitorios y sigue consultando', () => {
    let i = 0;
    const consulta = () => (i++ === 0 ? throwError(() => new Error('red')) : of('CONFIRMADA'));
    const emitidos: string[] = [];
    sondear(consulta, { intervaloMs: 1000, duracionMaxMs: 10_000, terminado: () => true }).subscribe((v) => emitidos.push(v));
    vi.advanceTimersByTime(1000);
    expect(emitidos).toEqual(['CONFIRMADA']);
  });

  it('propaga los errores fatales', () => {
    const error = { status: 404 };
    let recibido: unknown;
    sondear(() => throwError(() => error), {
      intervaloMs: 1000,
      duracionMaxMs: 10_000,
      terminado: () => false,
      esErrorFatal: (e) => (e as { status: number }).status === 404,
    }).subscribe({ error: (e) => (recibido = e) });
    vi.advanceTimersByTime(0);
    expect(recibido).toBe(error);
  });
});
