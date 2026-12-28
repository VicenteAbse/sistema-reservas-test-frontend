# CLAUDE.md: convenciones del proyecto

Frontend Angular de un sistema de reservas con pago anticipado (Webpay Plus y Mercado Pago, en sandbox).
El backend (Spring Boot) es otro repositorio; su contrato está en `docs/api-contract.md`.

## Entorno
- Node 24 (`.nvmrc`). Antes de cualquier comando: `source ~/.nvm/nvm.sh && nvm use`.
- Angular 22, TypeScript 6 strict, zoneless, Vitest. Usar siempre el CLI local (`npx ng …`), no el global.
- `npm start` (mocks) · `npm run start:api` (backend local en :8080) · `npm run build` · `npm run build:demo` · `npm run test:ci`.

## Arquitectura
- `core/`: singletons: modelos (DTOs), servicios de datos, auth, interceptores, pagos, utilidades.
- `shared/`: componentes, pipes y validadores reutilizables, sin lógica de negocio.
- `features/public/` y `features/admin/`: pantallas, siempre con carga lazy (`loadComponent` / `loadChildren`).
- **Servicios de datos:** cada uno es una clase abstracta en `core/services/*.api.ts` (sirve de token de DI)
  con una implementación `Http*` (`services/http/`) y otra `Mock*` (`services/mock/`). `provideDataServices()`
  elige una de las dos según `environment.useMocks`. Los componentes inyectan **solo la clase abstracta**.
- Al agregar un endpoint: (1) modelo en `core/models`, (2) método abstracto, (3) implementación HTTP,
  (4) implementación mock en `MockBackend.responder()`, (5) documentarlo en `docs/api-contract.md`, (6) test.
- El mock replica las reglas de negocio del backend (`MockDatabase`): si cambias una regla, cámbiala también
  en el contrato.
- **Errores:** todo error llega a los componentes como `ApiError` (mensaje en español + `codigo`). Los errores
  globales (sin conexión, 5xx, 403) ya se notifican en `ApiErrorPresenter`; las pantallas manejan los de negocio
  (409, 400, 404) por `codigo`. Los errores por campo (`ApiError.errores`) se muestran con
  `aplicarErroresServidor()`. Las consultas en segundo plano usan `sinAvisoGlobal()` y avisan en la propia pantalla.
- **Códigos:** `ApiError.mensaje` ya trae el código de la solicitud en una segunda línea, si el backend lo envió. No
  armarlo a mano; donde se muestre, usar `white-space: pre-line`.
- **Sesión:** el token se envía solo a `/admin/**`, y solo un 401 de esos endpoints lleva al login.
- **Redirección a pasarelas:** `PasarelaRedirectService` + `EstrategiaRedireccion` por método
  (`FORM_POST` para Webpay, `GET_REDIRECT` para Mercado Pago). Una pasarela nueva = una estrategia nueva.

## Código
- Componentes standalone, `ChangeDetectionStrategy.OnPush`, `inject()`, `input()`/`output()`, signals para el
  estado local, control flow `@if/@for`. Nada de NgModules, `*ngIf` ni `any`.
- Formularios: Reactive Forms tipados (`NonNullableFormBuilder`). Validadores propios en `shared/validators`.
- Nombres de archivo con el estilo 2025 (`inicio-page.ts`, sin sufijo `.component`). Clases: `InicioPage`, `Countdown`.
- Dominio y textos en **español** (nombres de clases, métodos y UI). Términos técnicos de Angular en inglés.
- Fechas: la API usa `yyyy-MM-dd` para fechas locales e ISO-8601 con offset para instantes. Para mostrar, usar
  siempre el pipe `fechaCl` (zona America/Santiago); para calcular, `core/utils/fechas.ts`. Nunca `toLocaleString`
  sin zona.
- Montos: enteros en CLP; mostrar con el pipe `clp` (`$32.990`).
- Estilos: tokens de Material 3 (`var(--mat-sys-*)`) y colores propios `--app-color-*` de `styles.scss`.
  Diseño mobile-first; probar en 375 px.

## Tests
- Vitest (`*.spec.ts` junto al archivo). Prioridad: servicios, guards, interceptores, lógica de pago y polling.
- HTTP con `provideHttpClientTesting()` + `HttpTestingController`. Mocks con `APP_ENV` sobrescrito con latencia 0.
- Para tiempo: `vi.useFakeTimers()` / `vi.setSystemTime()`.
