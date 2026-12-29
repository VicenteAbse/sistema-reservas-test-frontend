/** Generador pseudoaleatorio determinista (mulberry32), para que el seed sea siempre igual. */
export function crearAleatorio(semilla: number): () => number {
  let a = semilla;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexAleatorio(largo: number, aleatorio: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < largo; i++) {
    s += Math.floor(aleatorio() * 16).toString(16);
  }
  return s;
}

export function uuid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${hexAleatorio(8)}-${hexAleatorio(4)}-4${hexAleatorio(3)}-a${hexAleatorio(3)}-${hexAleatorio(12)}`;
}

/** ¿Se superponen los intervalos [aInicio, aFin) y [bInicio, bFin)? Acepta ISO o números. */
export function seSuperponen(
  aInicio: string | number,
  aFin: string | number,
  bInicio: string | number,
  bFin: string | number,
): boolean {
  const ms = (v: string | number) => (typeof v === 'number' ? v : new Date(v).getTime());
  return ms(aInicio) < ms(bFin) && ms(bInicio) < ms(aFin);
}

/** "Código de pago" que ve el cliente: el mismo formato que usa el backend como orden de compra. */
export function referenciaPago(pagoId: number, reservaId: string): string {
  return `R${pagoId}-${reservaId.slice(0, 8).toUpperCase()}`;
}
