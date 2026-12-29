# Contrato de la API: Sistema de reservas con pago anticipado

**Versión:** 1.4 · **Consumidor:** frontend Angular (este repositorio) · **Proveedor:** backend Spring Boot 4 con Java 21 (repositorio `sistema-reservas-test-backend`)

Este documento es la fuente de verdad del contrato. El frontend lo implementa en `src/app/core/services/http/`
y lo simula en `src/app/core/services/mock/`. El mock (`MockDatabase`) aplica las mismas reglas de negocio,
así que sirve de implementación de referencia ejecutable.

---

## 1. Convenciones generales

| Tema | Regla |
|---|---|
| Base URL | `/api` (producción, mismo dominio) · `http://localhost:8080/api` (desarrollo) |
| Formato | JSON UTF-8. `Content-Type: application/json` |
| Nombres de campos | camelCase (default de Jackson) |
| Enums | Strings con el nombre de la constante Java (`PENDIENTE_PAGO`) |
| Fechas locales | `"yyyy-MM-dd"` → `LocalDate` (ej. `"2026-12-02"`) |
| Horas locales | `"HH:mm"` → `LocalTime` (ej. `"09:30"`) |
| Instantes | ISO-8601 **con offset** → `OffsetDateTime` (ej. `"2026-12-02T10:00:00-03:00"`). Serializar siempre en zona `America/Santiago` |
| Zona horaria del negocio | `America/Santiago` (respeta horario de verano: −03:00 / −04:00) |
| Dinero | Enteros en CLP, sin decimales (`32990`). En Java: `long` o `BigDecimal` con escala 0 |
| IDs | `Reserva.id`: **UUID** (se usa en URLs públicas, no debe ser adivinable). Resto: `long` autoincremental |
| Autenticación admin | `Authorization: Bearer <JWT>` en todo `/api/admin/**` |
| CORS (dev) | Permitir origen `http://localhost:4200`, métodos `GET, POST, PUT, DELETE, OPTIONS`, header `Authorization` |

Configuración Jackson sugerida:

```yaml
spring:
  jackson:
    time-zone: America/Santiago         # Jackson 3 ya escribe las fechas como texto ISO-8601
  data:
    web:
      pageable:
        one-indexed-parameters: false   # page=0 es la primera página
  # Serializa Page<T> como PagedModel { content, page }
  # @EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)
```

Spring Boot 4 usa **Jackson 3** (paquete `tools.jackson`). Los `LocalTime` se escriben por defecto con segundos
(`"10:00:00"`): hay que anotarlos con `@JsonFormat(pattern = "HH:mm")` para cumplir el formato de la tabla.

### 1.1 Errores: `ProblemDetail` (RFC 9457)

Todas las respuestas de error usan `application/problem+json` (nativo en Spring Boot con
`spring.mvc.problemdetails.enabled=true` y un `@RestControllerAdvice`). Se agregan tres propiedades propias:

- `codigo`: código de negocio estable que el frontend usa para decidir qué hacer.
- `errores`: lista de errores de validación por campo (solo en 400).
- `codigoSolicitud`: identifica la solicitud en el registro del backend (ver 1.3). El frontend lo muestra junto al
  mensaje de error.

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "El horario seleccionado ya no está disponible. Elige otro, por favor.",
  "instance": "/api/reservas",
  "codigo": "HORARIO_NO_DISPONIBLE",
  "codigoSolicitud": "K7F3-9QPX"
}
```

```json
{
  "title": "Bad Request",
  "status": 400,
  "detail": "Revisa los datos ingresados.",
  "codigo": "VALIDACION",
  "errores": [
    { "campo": "cliente.email", "mensaje": "El correo no es válido" },
    { "campo": "cliente.telefono", "mensaje": "Debe ser un teléfono chileno en formato +56XXXXXXXXX" }
  ]
}
```

`campo` usa la ruta del JSON de la petición (`cliente.email`, `precio`, `horaInicio`): el frontend muestra cada
`mensaje` junto a su campo, así que también debe estar en español.

`detail` debe estar en **español y apto para el usuario final**: el frontend lo muestra tal cual en los 4xx.
En los 5xx el frontend **ignora** `detail` y muestra un mensaje genérico (no exponer stack traces).

| `codigo` | HTTP | Cuándo |
|---|---|---|
| `VALIDACION` | 400 | Bean Validation falla, o reglas como `horaInicio >= horaFin` |
| `CREDENCIALES_INVALIDAS` | 401 | Login incorrecto |
| — | 401 | JWT ausente, inválido o expirado en `/api/admin/**`. Sin `codigo`; `detail` `"Tu sesión expiró. Vuelve a ingresar."` |
| `NO_ENCONTRADO` | 404 | Recurso inexistente (o servicio inactivo en endpoints públicos) |
| `HORARIO_NO_DISPONIBLE` | 409 | Al crear la reserva, el horario ya no está libre |
| `RESERVA_EXPIRADA` | 409 | Se intenta pagar una reserva expirada |
| `RESERVA_NO_PAGABLE` | 409 | Se intenta pagar una reserva confirmada o cancelada |
| `BLOQUE_SUPERPUESTO` | 409 | Un bloque horario choca con otro del mismo día |
| `BLOQUE_CON_RESERVAS` | 409 | Se intenta borrar un bloque que contiene reservas vigentes |
| `DEMASIADAS_SOLICITUDES` | 429 | Se superó el límite de solicitudes por IP: 240 por minuto en total, y 15 cada 10 minutos entre crear reservas e iniciar pagos. No aplica al retorno de la pasarela |
| `DEMASIADOS_INTENTOS` | 429 | Se superó el límite de intentos de login (5.1) |
| `ERROR_PASARELA` | 502 | Transbank / Mercado Pago fallan al crear la transacción |
| `ERROR_INTERNO` | 500 | Cualquier otro error |

### 1.2 Paginación

Endpoints paginados: query `page` (base 0) y `size`. Respuesta con el formato `PagedModel`:

```json
{
  "content": [ /* elementos */ ],
  "page": { "size": 10, "number": 0, "totalElements": 57, "totalPages": 6 }
}
```

### 1.3 Seguimiento de solicitudes

Cada solicitud recibe un código corto (`K7F3-9QPX`, sin caracteres que se confundan). Acompaña a todas sus líneas del
registro, viaja en la cabecera `X-Codigo-Solicitud` de **toda** respuesta y en `codigoSolicitud` de los errores.

El registro incluye método, ruta, estado y duración. **No** incluye parámetros ni cuerpos: llevan datos personales y
tokens de pago.

Los pagos se identifican además con `ultimoPago.referencia` (3.7), que el cliente ve como "Código de pago".

---

## 2. Modelo de dominio

### 2.1 Enums

```text
EstadoReserva = PENDIENTE_PAGO | CONFIRMADA | PAGO_RECHAZADO | EXPIRADA | CANCELADA
EstadoPago    = PENDIENTE | APROBADO | RECHAZADO | ANULADO
MetodoPago    = WEBPAY | MERCADO_PAGO
```

### 2.2 Máquina de estados de la reserva

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE_PAGO: POST /reservas
    PENDIENTE_PAGO --> CONFIRMADA: pago APROBADO
    PENDIENTE_PAGO --> PAGO_RECHAZADO: pago RECHAZADO
    PAGO_RECHAZADO --> CONFIRMADA: pago APROBADO (2.4)
    PAGO_RECHAZADO --> PENDIENTE_PAGO: POST /reservas/{id}/pagos (reintento)
    PENDIENTE_PAGO --> EXPIRADA: now > expiraEn
    PAGO_RECHAZADO --> EXPIRADA: now > expiraEn
    CONFIRMADA --> CANCELADA: (admin, fuera de alcance v1)
    CONFIRMADA --> [*]
    EXPIRADA --> [*]
```

- **Pagables:** `PENDIENTE_PAGO` y `PAGO_RECHAZADO`, siempre que `now < expiraEn`.
- **Finales:** `CONFIRMADA`, `EXPIRADA`, `CANCELADA`.
- Si el cliente **anula** el pago en la pasarela (Webpay `TBK_TOKEN`), el pago queda `ANULADO` y la reserva
  **sigue** en `PENDIENTE_PAGO` (puede reintentar).
- Si la pasarela aprueba un pago fuera de plazo o ya reemplazado por otro, se aplica la sección 2.4.

Todo pago `RECHAZADO` o `ANULADO` guarda su `motivo` en palabras (ej. "Transbank -4: rechazada por el emisor de la
tarjeta"), para el negocio.

Estados del pago: `PENDIENTE` (creado, esperando la pasarela) → `APROBADO` | `RECHAZADO` | `ANULADO`.
Al iniciar un pago nuevo, cualquier pago `PENDIENTE` anterior de la misma reserva pasa a `ANULADO`. `RECHAZADO` y `ANULADO` no son
definitivos: la pasarela puede aprobar después ese mismo pago (2.4).

### 2.3 Reglas de negocio

| Regla | Valor |
|---|---|
| Plazo para pagar | `expiraEn = creadaEn + 10 minutos` |
| Expiración | Job programado (`@Scheduled`, cada 30–60 s) marca `EXPIRADA` las reservas pagables vencidas y anula sus pagos `PENDIENTE`. **Además**, todo endpoint que lea una reserva debe evaluar la expiración al vuelo (no depender solo del job) |
| Capacidad | 1 cliente a la vez (un solo profesional): dos reservas no pueden superponerse, aunque sean de servicios distintos |
| Reservas que ocupan horario | `CONFIRMADA`, o pagables con `expiraEn > now` |
| Granularidad de horarios | Cada **30 min** desde el inicio de cada bloque |
| Slot válido | `inicio + duracionServicio <= finBloque` y sin superposición con reservas que ocupan |
| Anticipación mínima | El slot debe empezar al menos **60 min** después de `now` |
| Feriados | Sin atención por defecto: los bloques generados y los creados en lote los omiten. Un bloque agregado a mano ese día sí se ofrece |
| Ventana de reserva | Hasta **60 días** hacia adelante |
| Concurrencia | Lo garantiza la base de datos con una restricción de exclusión **obligatoria** (sección 6). Si dos clientes toman el mismo slot, uno recibe 409 `HORARIO_NO_DISPONIBLE` |
| Monto | Se copia de `Servicio.precio` al crear la reserva (cambios de precio posteriores no la afectan) |

### 2.4 Pagos aprobados tarde

Un pago puede aprobarse cuando su reserva ya venció, o cuando el cliente ya inició otro intento. No es un caso raro:
el formulario de Webpay permanece abierto hasta 10 minutos en integración (4 en producción), y en Mercado Pago el
cliente puede probar otra tarjeta en el mismo checkout después de un rechazo.

Regla única para ambas pasarelas, al recibir una **aprobación** de un pago que no está `APROBADO`
(esté `PENDIENTE`, `RECHAZADO` o `ANULADO`):

| Reserva | Acción |
|---|---|
| Pagable y `now < expiraEn` | Se acepta: pago `APROBADO`, reserva `CONFIRMADA`. Otros pagos `PENDIENTE` de la reserva pasan a `ANULADO` |
| `EXPIRADA`, `CANCELADA`, o ya `CONFIRMADA` por otro pago | **Se reembolsa** el total (Webpay `refund`, Mercado Pago `refunds`). El pago queda `ANULADO` y la reserva no cambia |

- Procesar el resultado con la fila de la reserva bloqueada (`SELECT … FOR UPDATE`), para que dos avisos simultáneos
  no se pisen.
- Guardar el avance en `pago.reembolso` (`PENDIENTE` → `REALIZADO` | `FALLIDO`; `null` si no aplica). Es interno: no se
  expone en la API. Si ya tiene valor, un aviso repetido no vuelve a reembolsar.
- Un reembolso `FALLIDO` se registra en el log con nivel de error para revisarlo a mano.
- Un aviso de **rechazo** solo cambia un pago `PENDIENTE`: nunca revierte uno `APROBADO` ni toca uno `ANULADO`.

### 2.5 Reglas de la demo pública

Las credenciales de administración son públicas, así que cualquier visitante ve y modifica los datos. Con
`app.demo=true` (activo en el despliegue público):

- **Datos personales enmascarados** en `/api/admin/reservas` y `/api/admin/pagos`, siempre en el backend:

  | Campo | Original | Respuesta |
  |---|---|---|
  | `cliente.nombre`, `clienteNombre` | `Ana Pérez` | `Ana P.` |
  | `cliente.email` | `ana.perez@correo.cl` | `a***@correo.cl` |
  | `cliente.telefono` | `+56987654321` | `+56*****4321` |

  La respuesta de `POST /api/reservas` no se enmascara: la recibe quien ingresó los datos. El mock tampoco enmascara,
  porque sus datos no salen del navegador.
- **Reinicio nocturno** (`@Scheduled`, 04:00 `America/Santiago`): borra reservas y pagos, y restaura los servicios, el
  usuario admin, los bloques de los próximos 60 días y las reservas de ejemplo (sección 7). Sin esto, el calendario quedaría vacío a los dos meses.
  Conserva las reservas aún pagables y las que tengan un reembolso `PENDIENTE` o `FALLIDO`.

---

## 3. Endpoints públicos

### 3.1 `GET /api/servicios`

Lista los servicios **activos**, ordenados por `id`.

**200**
```json
[
  {
    "id": 1,
    "nombre": "Masaje descontracturante",
    "descripcion": "Trabajo profundo en espalda, cuello y hombros para liberar tensiones acumuladas.",
    "duracionMinutos": 60,
    "precio": 32990,
    "activo": true
  }
]
```

### 3.2 `GET /api/servicios/{id}`

**200**: un `Servicio` (mismo formato). **404** `NO_ENCONTRADO` si no existe o está inactivo.

### 3.3 `GET /api/servicios/{id}/disponibilidad/dias?desde={fecha}&hasta={fecha}`

Fechas (ambas inclusive) que tienen al menos un horario libre para ese servicio. El frontend lo usa para
habilitar días en el calendario; pide desde hoy hasta hoy + 60 días.

| Query | Tipo | Requerido |
|---|---|---|
| `desde` | `LocalDate` | sí |
| `hasta` | `LocalDate` | sí (máx. 62 días después de `desde`; si no, 400) |

**200**
```json
["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05"]
```

**404** si el servicio no existe o está inactivo.

### 3.4 `GET /api/servicios/{id}/disponibilidad?fecha={fecha}`

Horarios libres del servicio en la fecha (reglas de la sección 2.3), ordenados por `inicio`.

**200**
```json
[
  { "inicio": "2026-12-02T10:00:00-03:00", "fin": "2026-12-02T11:00:00-03:00" },
  { "inicio": "2026-12-02T10:30:00-03:00", "fin": "2026-12-02T11:30:00-03:00" },
  { "inicio": "2026-12-02T15:00:00-03:00", "fin": "2026-12-02T16:00:00-03:00" }
]
```

Devuelve `[]` si no hay horarios (no es error).

### 3.5 `POST /api/reservas`

Crea una reserva en `PENDIENTE_PAGO`. No inicia el pago (ver 3.6).

**Request**
```json
{
  "servicioId": 1,
  "inicio": "2026-12-02T10:00:00-03:00",
  "cliente": {
    "nombre": "Ana Pérez",
    "email": "ana.perez@correo.cl",
    "telefono": "+56987654321"
  }
}
```

Validaciones (400 `VALIDACION`):

| Campo | Regla |
|---|---|
| `servicioId` | requerido, servicio activo (si no, 404) |
| `inicio` | requerido; debe coincidir **exactamente** con un horario de 3.4 (si no, 409 `HORARIO_NO_DISPONIBLE`) |
| `cliente.nombre` | requerido, 5–80 caracteres, letras/espacios/`'`/`-`, al menos 2 palabras |
| `cliente.email` | requerido, email válido, máx. 120 |
| `cliente.telefono` | requerido, regex `^\+56[2-9]\d{8}$` (el frontend ya lo envía normalizado) |

**201 Created** (header `Location: /api/reservas/{id}`)
```json
{
  "id": "62c27226-7def-47f7-9044-fcd38b881cac",
  "servicio": { "id": 1, "nombre": "Masaje descontracturante", "duracionMinutos": 60 },
  "inicio": "2026-12-02T10:00:00-03:00",
  "fin": "2026-12-02T11:00:00-03:00",
  "cliente": { "nombre": "Ana Pérez", "email": "ana.perez@correo.cl", "telefono": "+56987654321" },
  "monto": 32990,
  "estado": "PENDIENTE_PAGO",
  "creadaEn": "2026-11-28T11:46:12-03:00",
  "expiraEn": "2026-11-28T11:56:12-03:00"
}
```

**409** `HORARIO_NO_DISPONIBLE`: el frontend vuelve al paso de fecha y hora y recarga la disponibilidad.

### 3.6 `POST /api/reservas/{id}/pagos`

Inicia un pago en la pasarela elegida. Se usa para el primer intento y para los reintentos.

**Request**
```json
{ "metodo": "WEBPAY" }
```

**Precondiciones:** reserva pagable y no expirada. Anula pagos `PENDIENTE` previos. Si la reserva estaba en
`PAGO_RECHAZADO`, vuelve a `PENDIENTE_PAGO`.

**201 Created**: respuesta para **Webpay Plus**:
```json
{
  "pagoId": 54,
  "metodo": "WEBPAY",
  "url": "https://webpay3gint.transbank.cl/webpayserver/initTransaction",
  "token": "01ab5f2c9e7d4b1a8f3e6c0d2b9a7e5f4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f"
}
```
El frontend crea un `<form method="POST" action="{url}">` con un input oculto `token_ws={token}` y lo envía.

**201 Created**: respuesta para **Mercado Pago**:
```json
{
  "pagoId": 55,
  "metodo": "MERCADO_PAGO",
  "url": "https://sandbox.mercadopago.cl/checkout/v1/redirect?pref_id=123456789-abcd-…",
  "token": null
}
```
El frontend hace `window.location.assign(url)`. En sandbox, usar `sandbox_init_point`; en producción, `init_point`.

| Error | Caso |
|---|---|
| 404 `NO_ENCONTRADO` | La reserva no existe |
| 400 `VALIDACION` | Falta `metodo`, o ese medio de pago todavía no está disponible |
| 409 `RESERVA_EXPIRADA` | `now > expiraEn` (marcarla `EXPIRADA` antes de responder) |
| 409 `RESERVA_NO_PAGABLE` | Está `CONFIRMADA` o `CANCELADA` |
| 502 `ERROR_PASARELA` | La pasarela falló. El frontend lleva al cliente a la página de resultado, donde puede reintentar |

### 3.7 `GET /api/reservas/{id}/estado`

Estado **público** de la reserva para la página `/pago/resultado/:id`. No incluye datos personales
(el UUID cumple la función de "secreto"). El frontend lo consulta cada 3 s mientras el último pago esté
`PENDIENTE` (máximo 2 minutos), y también desde que vence `expiraEn` hasta recibir un estado final, así que debe ser liviano. Debe evaluar la expiración al vuelo.

**200**
```json
{
  "reservaId": "62c27226-7def-47f7-9044-fcd38b881cac",
  "estado": "PENDIENTE_PAGO",
  "servicioNombre": "Masaje descontracturante",
  "inicio": "2026-12-02T10:00:00-03:00",
  "monto": 32990,
  "expiraEn": "2026-11-28T11:56:12-03:00",
  "ultimoPago": { "metodo": "MERCADO_PAGO", "estado": "PENDIENTE", "referencia": "R55-62C27226" }
}
```

`ultimoPago.referencia` identifica el intento de pago (es el `buyOrder` en Webpay). El motivo de un rechazo no se
expone aquí. `ultimoPago` es `null` si nunca se inició un pago. Cómo lo interpreta el frontend:

| `estado` | `ultimoPago.estado` | Pantalla |
|---|---|---|
| `CONFIRMADA` | — | Confirmada |
| `PENDIENTE_PAGO` | `PENDIENTE` | Pendiente, con polling y contador. Si el cliente volvió de la pasarela sin pagar, puede iniciar otro pago |
| `PENDIENTE_PAGO` | `ANULADO` / `null` | Pago no completado, con reintento y contador |
| `PAGO_RECHAZADO` | `RECHAZADO` | Rechazado, con reintento y contador |
| `EXPIRADA` | — | Expirada |
| `CANCELADA` | — | Cancelada |

**404** `NO_ENCONTRADO`.

---

## 4. Integración con las pasarelas (solo backend)

Estos endpoints los llaman las pasarelas o el navegador del cliente al volver de ellas, nunca el frontend
directamente. Todos terminan redirigiendo (302) a la página de resultado del frontend:

```text
{FRONTEND_URL}/pago/resultado/{reservaId}
```

### 4.1 Secuencia general

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente
    participant F as Frontend (Angular)
    participant B as Backend (Spring)
    participant P as Pasarela (Webpay / MP)
    C->>F: Elige servicio, horario y datos
    F->>B: POST /api/reservas
    B-->>F: 201 Reserva (PENDIENTE_PAGO, expiraEn)
    F->>B: POST /api/reservas/{id}/pagos {metodo}
    B->>P: Crear transacción / preferencia
    P-->>B: token + url / init_point
    B-->>F: 201 {url, token?}
    F->>P: Webpay: form POST token_ws · MP: redirect GET
    C->>P: Paga con tarjeta de prueba
    P->>B: Retorno del navegador (+ webhook en MP)
    B->>P: Confirmar (commit / consultar pago)
    B->>B: Pago APROBADO → Reserva CONFIRMADA
    B-->>C: 302 → /pago/resultado/{id}
    F->>B: GET /api/reservas/{id}/estado (polling si PENDIENTE)
```

### 4.2 Webpay Plus (Transbank, API REST v1.2)

Se usa la API REST directamente, sin el SDK: son cuatro operaciones (crear, `commit`, `status` y `refund`).

**Crear** (en 3.6):

| Parámetro | Valor |
|---|---|
| `buyOrder` | `"R" + pagoId + "-" +` primeros 8 caracteres de `reservaId` en mayúsculas (máx. 26, único por intento y no adivinable) |
| `sessionId` | `reservaId` |
| `amount` | `monto` |
| `returnUrl` | `{BACKEND_URL}/api/pagos/webpay/retorno` |

Responde `token` + `url`, que se devuelven tal cual en `IniciarPagoResponse`. Guardar `token` como
`Pago.transaccionId`.

**`GET | POST /api/pagos/webpay/retorno`**: aceptar **ambos métodos** y leer los parámetros de query o de formulario:

| Parámetros recibidos | Significado | Acción |
|---|---|---|
| `token_ws` | Flujo normal | `commit(token_ws)`, **aunque el pago esté `ANULADO` o la reserva `EXPIRADA`**. `responseCode == 0` y `status == AUTHORIZED` → guardar `authorizationCode` en `codigoAutorizacion` y aplicar 2.4 (en el caso normal: pago `APROBADO`, reserva `CONFIRMADA`). Otro valor → si el pago estaba `PENDIENTE`, pago `RECHAZADO` y reserva `PAGO_RECHAZADO`; si no, sin cambios |
| `TBK_TOKEN`, `TBK_ORDEN_COMPRA`, `TBK_ID_SESION` | El cliente anuló en el formulario | Pago `ANULADO`; la reserva sigue pagable. **No** hacer commit |
| `TBK_ORDEN_COMPRA`, `TBK_ID_SESION` (sin token) | Timeout en el formulario | Pago `ANULADO` |
| `token_ws` + `TBK_TOKEN` | Error en el formulario de pago | Pago `RECHAZADO` |

Siempre se responde con **302** a `{FRONTEND_URL}/pago/resultado/{reservaId}` (el `reservaId` se obtiene del
pago, por `token` o por `buyOrder`). Si no se encuentra el pago, 302 a `{FRONTEND_URL}`.

El retorno debe ser **idempotente**: si el pago ya está `APROBADO` o `RECHAZADO`, o ya tiene `reembolso`, solo se redirige.
Los casos sin commit de la tabla solo modifican un pago `PENDIENTE`.

No se puede omitir el `commit` esperando que Webpay reverse solo: la API REST eliminó esa reversa y deja el control
de la transacción al comercio. Si el `commit` falla por red, consultar `status(token)` (disponible por 7 días) antes
de decidir.

Si tampoco se puede consultar el estado, el pago queda `PENDIENTE` y se registra en el log: no se supone un rechazo.

Al anular, en integración Webpay vuelve con un **POST desde su dominio**: esta ruta debe quedar fuera de CORS, o el
navegador recibe un 403.

Ambiente de integración: `https://webpay3gint.transbank.cl`, con las credenciales públicas de prueba que documenta Transbank.

### 4.3 Mercado Pago Checkout Pro (SDK `com.mercadopago:sdk-java`)

**Crear** (en 3.6): `PreferenceClient.create(...)` con:

```json
{
  "items": [{ "id": "1", "title": "Masaje descontracturante", "quantity": 1, "currency_id": "CLP", "unit_price": 32990 }],
  "payer": { "name": "Ana Pérez", "email": "ana.perez@correo.cl" },
  "external_reference": "55",
  "metadata": { "reserva_id": "62c27226-…" },
  "back_urls": {
    "success": "{BACKEND_URL}/api/pagos/mercadopago/retorno",
    "failure": "{BACKEND_URL}/api/pagos/mercadopago/retorno",
    "pending": "{BACKEND_URL}/api/pagos/mercadopago/retorno"
  },
  "auto_return": "approved",
  "notification_url": "{BACKEND_URL}/api/pagos/mercadopago/webhook",
  "expires": true,
  "expiration_date_to": "2026-11-28T11:56:12.000-03:00",
  "binary_mode": false
}
```

(`external_reference` = `pagoId`; `expiration_date_to` = `expiraEn` de la reserva.)

**`GET /api/pagos/mercadopago/retorno`**: Mercado Pago agrega `payment_id`, `status`, `external_reference`,
`preference_id`. **No confiar en `status` de la URL**: consultar `GET /v1/payments/{payment_id}` y aplicar:

| `payment.status` | Pago | Reserva |
|---|---|---|
| `approved` | `APROBADO` (`transaccionId` = payment id, `codigoAutorizacion` = `authorization_code`) | `CONFIRMADA`. Si llega tarde o el pago no está `PENDIENTE`, aplicar 2.4 |
| `in_process`, `pending` | `PENDIENTE` | sin cambio (el frontend hace polling) |
| `rejected`, `cancelled` | `RECHAZADO` | `PAGO_RECHAZADO` |
| sin `payment_id` (volvió sin pagar) | `ANULADO` | sin cambio |

Luego, 302 a la página de resultado.

**`POST /api/pagos/mercadopago/webhook`**: notificación `{"type": "payment", "data": {"id": "…"}}`.
Validar la firma `x-signature` con el secreto del webhook, consultar el pago y aplicar la misma tabla.
Un mismo `external_reference` puede recibir un `rejected` y luego un `approved` (otra tarjeta): el segundo se acepta según 2.4.
Responder **200** rápido (idempotente). Así se resuelven los pagos `pending` que se aprueban después,
y por eso el frontend hace polling.

---

## 5. Endpoints de administración

Todos, salvo el login (5.1), requieren `Authorization: Bearer <JWT>`. Sin token o con uno inválido o expirado → **401** (el frontend
cierra la sesión y redirige al login). El frontend envía el token **solo** a `/api/admin/**`: los endpoints públicos
no deben exigirlo ni responder 401.

### 5.1 `POST /api/auth/login`

**Request**
```json
{ "email": "admin@demo.cl", "password": "demo1234" }
```

**200**
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbkBkZW1vLmNsIiwicm9sIjoiQURNSU4iLCJleHAiOjE3OTU5MDY0MDB9.…",
  "tipo": "Bearer",
  "expiraEn": "2026-11-28T20:00:00-03:00",
  "usuario": { "email": "admin@demo.cl", "nombre": "Administración Estudio Calma", "rol": "ADMIN" }
}
```

- JWT HS256, claims `sub` (email), `rol`, `iat`, `exp`. Duración: 8 h.
- **400** `VALIDACION` si falta `email` o `password`.
- **401** `CREDENCIALES_INVALIDAS`, detail `"Correo o contraseña incorrectos."`.
- **Límite de intentos:** 5 fallidos por IP en 15 minutos. Después, **429** `DEMASIADOS_INTENTOS`, detail
  `"Demasiados intentos. Espera unos minutos e inténtalo de nuevo."`. Detrás del proxy, la IP sale de
  `X-Forwarded-For`, confiando solo en el proxy propio.
- Contraseñas con BCrypt. **Seed demo:** usuario `admin@demo.cl` / `demo1234` (el frontend lo muestra en modo demo).

### 5.2 `GET /api/admin/reservas`

| Query | Tipo | Descripción |
|---|---|---|
| `desde`, `hasta` | `LocalDate` opcional | Filtra por la **fecha local de la cita** (`inicio`), inclusive |
| `estado` | `EstadoReserva` opcional | |
| `page`, `size` | int | Default `0`, `10`. `size` entre 1 y 100 (si no, 400) |

En la demo pública, los datos del cliente van enmascarados (2.5).

Orden: `inicio` descendente. Los parámetros vacíos **no se envían**.

**200**: `Pagina<Reserva>` (formato de 3.5)
```json
{
  "content": [
    {
      "id": "62c27226-7def-47f7-9044-fcd38b881cac",
      "servicio": { "id": 1, "nombre": "Masaje descontracturante", "duracionMinutos": 60 },
      "inicio": "2026-12-02T10:00:00-03:00",
      "fin": "2026-12-02T11:00:00-03:00",
      "cliente": { "nombre": "Ana Pérez", "email": "ana.perez@correo.cl", "telefono": "+56987654321" },
      "monto": 32990,
      "estado": "CONFIRMADA",
      "creadaEn": "2026-11-28T11:46:12-03:00",
      "expiraEn": "2026-11-28T11:56:12-03:00"
    }
  ],
  "page": { "size": 10, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

### 5.3 `GET /api/admin/pagos`

| Query | Tipo | Descripción |
|---|---|---|
| `desde`, `hasta` | `LocalDate` opcional | Fecha local de **creación** del pago, inclusive |
| `metodo` | `MetodoPago` opcional | Proveedor |
| `estado` | `EstadoPago` opcional | |
| `page`, `size` | int | |

Orden: `creadoEn` descendente.

**200**: `Pagina<Pago>`
```json
{
  "content": [
    {
      "id": 55,
      "reservaId": "62c27226-7def-47f7-9044-fcd38b881cac",
      "clienteNombre": "Ana Pérez",
      "metodo": "MERCADO_PAGO",
      "monto": 32990,
      "estado": "APROBADO",
      "referencia": "R55-62C27226",
      "motivo": null,
      "transaccionId": "1389337204",
      "codigoAutorizacion": "482913",
      "creadoEn": "2026-11-28T11:58:02-03:00",
      "actualizadoEn": "2026-11-28T11:58:20-03:00"
    }
  ],
  "page": { "size": 10, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

- `referencia`: el "Código de pago" que ve el cliente (3.7).
- `motivo`: por qué terminó `RECHAZADO` o `ANULADO`; `null` en los demás casos.
- `transaccionId`: token de Webpay o id de pago de Mercado Pago (`null` si aún no existe).

### 5.4 Servicios

| Método y ruta | Body | Respuesta |
|---|---|---|
| `GET /api/admin/servicios` | — | `200 Servicio[]`, incluye inactivos, orden por `id` |
| `POST /api/admin/servicios` | `ServicioRequest` | `201 Servicio` |
| `PUT /api/admin/servicios/{id}` | `ServicioRequest` | `200 Servicio` (también para reactivar con `activo: true`) |
| `DELETE /api/admin/servicios/{id}` | — | `204`. **Baja lógica**: `activo = false`. Las reservas existentes no cambian |

`ServicioRequest`:
```json
{
  "nombre": "Masaje prenatal",
  "descripcion": "Masaje suave y seguro para embarazadas desde el segundo trimestre.",
  "duracionMinutos": 60,
  "precio": 30000,
  "activo": true
}
```

Validaciones (400 `VALIDACION`): `nombre` 3–80; `descripcion` ≤ 300; `duracionMinutos` 15–480 y múltiplo de 15;
`precio` entero ≥ 1000. 404 si el `id` no existe.

### 5.5 Horarios (bloques de atención)

`BloqueHorario`:
```json
{ "id": 120, "fecha": "2026-12-02", "horaInicio": "10:00", "horaFin": "14:00" }
```

| Método y ruta | Body / query | Respuesta |
|---|---|---|
| `GET /api/admin/horarios?desde=&hasta=` | fechas requeridas | `200 BloqueHorario[]` ordenados por `fecha`, `horaInicio` |
| `GET /api/admin/feriados?desde=&hasta=` | fechas requeridas | `200 Feriado[]` ordenados por `fecha`: `[{ "fecha": "2027-01-01", "nombre": "Año Nuevo" }]` |
| `POST /api/admin/horarios` | `{ "fecha": "2026-12-06", "horaInicio": "10:00", "horaFin": "13:00" }` | `201 BloqueHorario` |
| `POST /api/admin/horarios/lote` | ver abajo | `201 BloqueHorario[]` (solo los creados) |
| `DELETE /api/admin/horarios/{id}` | — | `204` |

Lote: crea el mismo bloque en cada fecha del rango cuyo día de la semana esté en `diasSemana`
(ISO-8601: 1 = lunes … 7 = domingo). Los feriados y las fechas donde se superpondría con un bloque existente **se omiten**.
Si no se crea ninguno → 409 `BLOQUE_SUPERPUESTO`.

```json
{
  "desde": "2026-12-07",
  "hasta": "2026-12-31",
  "diasSemana": [1, 2, 3, 4, 5],
  "horaInicio": "15:00",
  "horaFin": "19:00"
}
```

| Error | Caso |
|---|---|
| 400 `VALIDACION` | `horaInicio >= horaFin`, `hasta < desde`, rango mayor a 366 días, `diasSemana` vacío o fuera de 1–7 |
| 409 `BLOQUE_SUPERPUESTO` | Choca con otro bloque del mismo día (en `POST` individual) |
| 409 `BLOQUE_CON_RESERVAS` | `DELETE` de un bloque con reservas que ocupan horario dentro de él |
| 404 `NO_ENCONTRADO` | `DELETE` de un id inexistente |

---

## 6. Modelo de datos sugerido (JPA)

```text
servicio(id PK, nombre, descripcion, duracion_minutos, precio, activo)
bloque_horario(id PK, fecha DATE, hora_inicio TIME, hora_fin TIME)        -- índice (fecha)
feriado(fecha DATE PK, nombre)                                            -- nacionales, hasta 2030
reserva(id UUID PK, servicio_id FK, inicio TIMESTAMPTZ, fin TIMESTAMPTZ,
        cliente_nombre, cliente_email, cliente_telefono, monto, estado,
        creada_en TIMESTAMPTZ, expira_en TIMESTAMPTZ, version)             -- índice (inicio), (estado, expira_en)
pago(id PK, reserva_id FK, metodo, monto, estado, token, transaccion_id,
     codigo_autorizacion, buy_order, reembolso, motivo, creado_en, actualizado_en, version)  -- índice (token), (reserva_id)
usuario_admin(id PK, email UNIQUE, nombre, password_hash, rol)
```

**Obligatorio:** la base de datos impide los bloques superpuestos del mismo día (`bloque_sin_superposicion`) y las
reservas superpuestas (migración de Flyway):

```sql
ALTER TABLE reserva ADD CONSTRAINT reserva_sin_superposicion
  EXCLUDE USING gist (tstzrange(inicio, fin) WITH &&)
  WHERE (estado IN ('CONFIRMADA', 'PENDIENTE_PAGO', 'PAGO_RECHAZADO'));
```

- Antes de insertar, en la misma transacción, marcar `EXPIRADA` las reservas pagables vencidas que se superpongan: la
  restricción no conoce la hora actual.
- La violación de esta restricción se traduce a **409** `HORARIO_NO_DISPONIBLE`, no a 500.

---

## 7. Datos semilla recomendados

Para que la demo con backend real se vea igual que la de mocks (`src/app/core/services/mock/seed.ts`):

- 6 servicios (uno inactivo): descontracturante 60′ $32.990 · relajación 45′ $24.990 · piedras calientes 90′
  $45.990 · limpieza facial 60′ $29.990 · reflexología 30′ $18.990 · drenaje linfático 60′ $34.990 (inactivo).
- Bloques: lunes a viernes 10:00–14:00 y 15:00–19:00; sábados 10:00–14:00; feriados sin atención; próximos 60 días
  (el reinicio nocturno los regenera, ver 2.5).
- Usuario admin `admin@demo.cl` / `demo1234`.
- Reservas inventadas con sus pagos, de los últimos 14 días y los próximos 10, para que el panel no aparezca vacío.
  Su correo termina en `@ejemplo.cl`.

---

## 8. Resumen de endpoints

| Método | Ruta | Auth | Uso en el frontend |
|---|---|---|---|
| GET | `/api/servicios` | — | Inicio |
| GET | `/api/servicios/{id}` | — | Reservar |
| GET | `/api/servicios/{id}/disponibilidad/dias` | — | Calendario |
| GET | `/api/servicios/{id}/disponibilidad` | — | Horarios del día |
| POST | `/api/reservas` | — | Confirmar reserva |
| POST | `/api/reservas/{id}/pagos` | — | Ir a pagar / reintentar |
| GET | `/api/reservas/{id}/estado` | — | Página de resultado (polling) |
| GET/POST | `/api/pagos/webpay/retorno` | — | Retorno de Transbank (solo backend) |
| GET | `/api/pagos/mercadopago/retorno` | — | Retorno de Mercado Pago (solo backend) |
| POST | `/api/pagos/mercadopago/webhook` | firma MP | Notificaciones (solo backend) |
| POST | `/api/auth/login` | — | Login admin |
| GET | `/api/admin/reservas` | JWT | Listado de reservas |
| GET | `/api/admin/pagos` | JWT | Listado de pagos |
| GET/POST | `/api/admin/servicios` | JWT | CRUD servicios |
| PUT/DELETE | `/api/admin/servicios/{id}` | JWT | CRUD servicios |
| GET/POST | `/api/admin/horarios` | JWT | Bloques |
| GET | `/api/admin/feriados` | JWT | Feriados de la semana |
| POST | `/api/admin/horarios/lote` | JWT | Bloques en lote |
| DELETE | `/api/admin/horarios/{id}` | JWT | Bloques |
