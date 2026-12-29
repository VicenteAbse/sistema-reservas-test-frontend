# Estudio Calma: reservas con pago anticipado (frontend)

Sistema de reservas en línea para un negocio de servicios (en la demo, un centro de masajes): el cliente
elige servicio, día y hora, y **paga por adelantado** con **Webpay Plus** (Transbank) o **Mercado Pago**.
Incluye un panel de administración para gestionar reservas, pagos, servicios y horarios.

> Proyecto de portafolio. Los pagos usan los **ambientes de prueba** de cada pasarela: no se realizan cobros reales.

## El problema y la solución

Los negocios pequeños de servicios pierden tiempo coordinando horas por WhatsApp y dinero con los clientes
que no llegan. Esta aplicación:

- muestra **solo los horarios realmente disponibles**, según los bloques de atención y la duración de cada servicio;
- **retiene la hora 10 minutos** mientras el cliente paga, con un contador visible, y la libera sola si no paga;
- confirma la reserva **solo cuando la pasarela aprueba el pago**, incluidos los pagos que quedan "pendientes"
  y se resuelven después (polling del estado);
- permite **reintentar el pago** con otro medio si fue rechazado, o retomarlo si el cliente volvió atrás desde la
  pasarela, sin perder la hora;
- da al negocio un panel con reservas, pagos (proveedor, monto, estado, id de transacción), servicios y horarios.

## Aspectos técnicos destacados

- **Angular 22** con componentes standalone, **signals**, zoneless, control flow (`@if`/`@for`),
  `input()`/`output()` y carga *lazy* de cada pantalla.
- **TypeScript estricto** (`strict` + `strictTemplates`) y **Reactive Forms** tipados, con validadores propios
  (teléfono chileno con normalización a E.164, nombre completo, email).
- **Arquitectura por capas intercambiables:** cada servicio de datos es una clase abstracta con dos
  implementaciones, una HTTP y otra mock. `environment.useMocks` elige cuál usar; los componentes no se enteran.
- **Backend simulado realista:** latencia, persistencia en `sessionStorage`, reglas de negocio (superposición,
  anticipación mínima, expiración, capacidad 1), pagos aprobados, rechazados, pendientes y anulados, y una
  **pasarela falsa** para recorrer todos los flujos sin backend.
- **Abstracción de redirección a pasarelas** (patrón Strategy): Webpay necesita un `POST` de formulario con
  `token_ws`; Mercado Pago, una redirección `GET` al `init_point`. Agregar otra pasarela es agregar una estrategia.
- **Manejo centralizado de errores:** el backend responde `ProblemDetail` (RFC 9457) con un `codigo` de negocio.
  Un interceptor lo convierte en mensajes amigables en español y cierra la sesión ante un 401.
- **Autenticación JWT** del panel: guard `canMatch` (ni siquiera descarga el código del panel sin sesión),
  interceptor que solo envía el token a la API propia y `returnUrl` protegido contra redirecciones abiertas.
- **Localización para Chile:** `es-CL`, montos en CLP sin decimales (`$32.990`) y **todas las fechas en
  `America/Santiago`**, sin importar la zona del navegador (incluido el horario de verano).
- **Contrato de API documentado** en [`docs/api-contract.md`](docs/api-contract.md), listo para implementar
  el backend en Spring Boot (endpoints, ejemplos, errores, máquina de estados e integración con Transbank
  y Mercado Pago).
- **103 tests unitarios** (Vitest): flujo de pago del backend simulado, servicios HTTP, guards, interceptores,
  redirección a pasarelas, polling, contador, validadores y pipes.

## Cómo correrlo

Requisitos: **Node 24** (ver `.nvmrc`). Angular 22 exige Node `^22.22.3 || ^24.15 || >=26`.

```bash
nvm use
```

```bash
npm install
```

```bash
npm start
```

Abre http://localhost:4200. Por defecto todo funciona **con mocks**, sin backend.

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo con mocks |
| `npm run start:api` | Servidor de desarrollo contra el backend local (`http://localhost:8080/api`) |
| `npm run build` | Build de producción (API real en `/api`) |
| `npm run build:demo` | Build de producción **con mocks**, para publicar la demo como sitio estático |
| `npm test` | Tests en modo watch |
| `npm run test:ci` | Tests una sola vez |

### Modos (environments)

| Archivo | `useMocks` | API | Uso |
|---|---|---|---|
| `environment.development.ts` | `true` | — | `npm start` |
| `environment.api.ts` | `false` | `http://localhost:8080/api` | `npm run start:api` |
| `environment.ts` | `false` | `/api` | `npm run build` (producción) |
| `environment.demo.ts` | `true` | — | `npm run build:demo` |

Cambiar a la API real es solo cambiar `useMocks`: ningún componente cambia.

> Al publicar el build como sitio estático, configura el hosting para que devuelva `index.html`
> en rutas desconocidas (fallback de SPA), por ejemplo `/pago/resultado/...`.

## Publicar

El sitio vive en `https://reservas.vicenteabse.cl`, como archivos estáticos que entrega Caddy. La API responde en el mismo
dominio, bajo `/api` (su despliegue está en el README del backend).

```bash
npm run build
```

```bash
rsync -az --delete dist/reservas-frontend/browser/ vabse-prod:sites/reservas/
```

`--delete` borra del servidor los archivos de la versión anterior, solo dentro de `sites/reservas/`.

Mercado Pago aparece como "Próximamente" mientras `mercadoPago` sea `false` en `environment.ts`.

## Recorrido de la demo

1. **Inicio:** elige un servicio y presiona *Reservar*.
2. **Fecha y hora:** el calendario solo habilita días con horas libres.
3. **Tus datos:** nombre, correo y teléfono (prueba con datos inválidos para ver las validaciones).
4. **Confirmar y pagar:** elige Webpay o Mercado Pago. Se crea la reserva y se abre la **pasarela de prueba**.
5. En la pasarela simulada elige:
   - **Aprobar pago:** la reserva queda confirmada;
   - **Rechazar pago:** puedes reintentar con otro medio mientras corre el contador;
   - **Dejar pendiente:** la página de resultado consulta el estado cada 3 s y se confirma sola a los ~15 s;
   - **Anular y volver al comercio:** como si el cliente se arrepintiera en Webpay.
6. Si dejas correr el contador de 10 minutos, la reserva **expira** y el horario vuelve a estar disponible.

**Panel de administración:** `/admin`, con usuario `admin@demo.cl` y contraseña `demo1234` (el login tiene un
botón para completarlos).

Reservas de ejemplo para ver la página de resultado directamente:

| Estado | URL |
|---|---|
| Confirmada | `/pago/resultado/c0f1a7e2-5b3d-4c8e-9a10-3e2f1d000001` |
| Expirada | `/pago/resultado/9d1f6b38-2e7c-4d90-a5b3-8f4a2c000004` |
| Rechazada (con reintento) | `/pago/resultado/b7d24e91-0c6a-4f35-8e21-7a9c4b000002` |
| Pendiente | `/pago/resultado/e5a83c06-9d4b-4a17-b2f8-1c6e0d000003` |

Las dos últimas son reservas con plazo de pago, así que expiran 10 minutos después de cargar los datos.
El botón **"Reiniciar datos de la demo"** del pie de página las vuelve a crear.

### Tarjetas de prueba (ambientes sandbox reales)

El banner superior tiene un botón con las tarjetas de prueba oficiales de cada pasarela. En modo mock no hacen
falta (la pasarela es simulada), pero sirven al conectar el backend con los sandbox reales:

- **Webpay Plus:** VISA `4051 8856 0044 6623` (aprobada), Mastercard `5186 0595 5959 0568` (rechazada),
  CVV `123`; autenticación con RUT `11.111.111-1` y clave `123`.
  [Documentación](https://www.transbankdevelopers.cl/documentacion/como_empezar#ambiente-de-integracion)
- **Mercado Pago:** Mastercard `5416 7526 0258 2580`, CVV `123`, vence `11/30`. El resultado depende del nombre
  del titular: `APRO` (aprobado), `OTHE` (rechazado), `CONT` (pendiente).
  [Documentación](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases)

## Estructura

```text
src/app/
├── core/                    # Singletons y lógica transversal
│   ├── api/                 # provideDataServices(): mock vs HTTP según environment
│   ├── auth/                # AuthService (signals), guards, interceptor JWT
│   ├── http/                # ApiError, ProblemDetail, interceptor de errores
│   ├── models/              # DTOs del contrato (Servicio, Reserva, Pago, enums…)
│   ├── payment/             # Redirección a pasarelas (estrategias Webpay / Mercado Pago)
│   ├── services/            # Contratos abstractos + http/ + mock/ (backend simulado)
│   └── utils/               # Fechas en America/Santiago, polling
├── shared/                  # Banner demo, contador, badges, pipes (clp, fechaCl), validadores
├── features/
│   ├── public/              # Inicio, asistente de reserva, pasarela simulada, resultado
│   └── admin/               # Login, reservas, pagos, servicios, horarios
└── pages/not-found/
docs/api-contract.md         # Contrato para el backend Spring Boot
```

| Ruta | Pantalla |
|---|---|
| `/` | Inicio y listado de servicios |
| `/reservar/:servicioId` | Asistente: fecha y hora → datos → resumen y pago |
| `/pago/simulado` | Pasarela de prueba (solo con mocks) |
| `/pago/resultado/:reservaId` | Resultado, polling y contador de expiración |
| `/admin/login` | Ingreso al panel |
| `/admin/reservas` · `/admin/pagos` · `/admin/servicios` · `/admin/horarios` | Panel (requiere sesión) |

## Próximos pasos

- Mercado Pago en el backend (**Spring Boot 4**, repositorio `sistema-reservas-test-backend`), que ya cubre reservas,
  Webpay Plus y el panel según [`docs/api-contract.md`](docs/api-contract.md).
- Correo de confirmación al cliente.
- Cancelación y reprogramación de reservas desde el panel, con reembolso.
- Tests end-to-end (Playwright) del flujo de pago.

## Stack

Angular 22 · Angular Material 3 · TypeScript 6 · RxJS · date-fns + @date-fns/tz · Vitest
