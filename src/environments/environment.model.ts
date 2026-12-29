export interface AppEnvironment {
  /** Build optimizado para producción. */
  production: boolean;
  /** true = usa las implementaciones mock en memoria; false = llama a la API REST real. */
  useMocks: boolean;
  /** URL base de la API REST (sin slash final). */
  apiUrl: string;
  /** Ofrece pagar con Mercado Pago. En false se muestra como "Próximamente" (el backend aún no lo tiene). */
  mercadoPago: boolean;
  /** Muestra el banner de demostración y las ayudas de prueba (tarjetas, credenciales). */
  demoMode: boolean;
  /** Ajustes de la simulación cuando useMocks = true. */
  mock: {
    latenciaMinMs: number;
    latenciaMaxMs: number;
    /** Probabilidad (0..1) de que una llamada mock falle con un error 503 simulado. */
    tasaError: number;
  };
}
