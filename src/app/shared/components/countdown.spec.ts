import { TestBed } from '@angular/core/testing';
import { Countdown, formatearMmSs, segundosRestantes } from './countdown';

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00-03:00'));
  });
  afterEach(() => vi.useRealTimers());

  it('formatea y calcula los segundos restantes', () => {
    expect(formatearMmSs(125)).toBe('02:05');
    expect(formatearMmSs(0)).toBe('00:00');
    expect(segundosRestantes('2026-12-01T10:01:30-03:00')).toBe(90);
    expect(segundosRestantes('2026-12-01T09:00:00-03:00')).toBe(0);
  });

  it('descuenta cada segundo, advierte bajo 2 minutos y emite expirado una vez', () => {
    const fixture = TestBed.createComponent(Countdown);
    fixture.componentRef.setInput('expiraEn', '2026-12-01T10:02:05-03:00');
    const expirado = vi.fn();
    fixture.componentInstance.expirado.subscribe(expirado);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.tiempo')?.textContent).toBe('02:05');
    expect(el.querySelector('.countdown')?.classList).not.toContain('advertencia');

    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();
    expect(el.querySelector('.tiempo')?.textContent).toBe('01:55');
    expect(el.querySelector('.countdown')?.classList).toContain('advertencia');

    vi.advanceTimersByTime(120_000);
    fixture.detectChanges();
    expect(el.textContent).toContain('El tiempo para pagar terminó');
    expect(expirado).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(5000);
    fixture.detectChanges();
    expect(expirado).toHaveBeenCalledOnce();
  });
});
