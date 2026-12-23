# Eventos en tiempo real (SSE)

El navegador **recibe** por SSE y **ordena** por REST. Los esquemas de cada evento están en `openapi.yaml` (`x-sse-events` de `GET /connect/events` y `GET /public/connect/events`) y los nombres en `js/domain/events.js`.

## Abrir el stream

1. `POST /connect/events/ticket` con la sesión normal. Devuelve `{ ticket, expiresInSeconds }`.
2. `GET /connect/events?ticket=…&lastEventId=…`

`EventSource` no admite cabeceras, y un token de sesión en la URL acabaría en los registros. El ticket es de un solo uso, caduca en segundos e identifica a la persona y a la organización.

El widget hace lo mismo con `/public/connect/conversation/events/ticket` y `/public/connect/events`. Su ticket queda atado a una sola conversación.

## Formato

```
id: 1042
event: connect.message.created
data: {"id":"evt_1042","type":"connect.message.created","version":1,"occurredAt":"2026-01-15T12:30:00Z","organizationId":"org_1","data":{…}}
```

| Campo | Significado |
|---|---|
| `id` de la línea | Cursor: crece siempre dentro de una organización. Es lo que se manda en `lastEventId` |
| `data.id` | Identificador del suceso. Sirve para descartar repetidos |
| `data.version` | Versión del esquema. Añadir campos no la cambia; quitar o cambiar su significado, sí |
| `data.organizationId` | Solo en el panel. El widget no lo recibe |

## Eventos del panel

| Evento | `data` | Cuándo |
|---|---|---|
| `connect.conversation.created` | `conversation` | Entra una conversación nueva |
| `connect.conversation.updated` | `conversation` | Cambia estado, modo de IA, etiquetas, lectura o resumen |
| `connect.conversation.assigned` | `conversation`, `previousAssigneeId` | Se asigna, transfiere o libera |
| `connect.conversation.handoff_requested` | `conversation`, `reason` | La IA o el cliente piden una persona |
| `connect.message.created` | `message` | Mensaje, acción o apunte de la línea de tiempo |
| `connect.message.status_changed` | `conversationId`, `messageId`, `deliveryStatus`, `attempt`, `error` | Avanza o falla la entrega |
| `connect.assistant.action_executed` | `conversationId`, `messageId`, `action` | Cambia el estado de una acción de la IA |
| `connect.channel.status_changed` | `code`, `status`, `lastError` | Un canal se conecta, falla o se desconecta |

`conversation` y `message` llegan enteros, no como diferencias: así un evento perdido o desordenado no deja la pantalla a medias.

## Eventos del widget

| Evento | `data` |
|---|---|
| `connect.public.message_created` | `message`, sin ids internos, notas ni fuentes |
| `connect.public.conversation_updated` | `status`, `humanRequested`, `agentName` |

## Eventos de control

No llevan `id` y no mueven el cursor.

| Evento | Qué hace el cliente |
|---|---|
| `heartbeat` | Reinicia el temporizador. Si pasan 45 s sin nada, da la conexión por muerta. El servidor lo manda cada 20 s |
| `stream.resync_required` | Olvida el cursor y vuelve a pedir los datos por REST. El servidor lo manda si ya no guarda los eventos posteriores a `lastEventId` |

## Qué garantiza cada parte

**Servidor**
- Entrega al menos una vez: puede repetir, no perder.
- Orden por cursor dentro de la organización.
- Guarda los eventos un tiempo limitado para poder reenviarlos.
- Publica después de confirmar la transacción (patrón outbox). Con varias instancias, todas leen del mismo registro o bus: el cliente puede reconectar a cualquiera.
- Filtra por permiso y organización **antes** de enviar.
- Cierra el stream si la persona pierde el acceso.

**Cliente** (`js/services/realtime-service.js`)
- Reconecta tras 1, 2, 4, 8, 15 y 30 s, con ±25 % al azar para que no vuelvan todos a la vez. Pide un ticket nuevo cada vez.
- Descarta repetidos con los últimos 500 `data.id`.
- Ignora una conversación si su `version` es menor que la que ya tiene. El estado de entrega solo avanza dentro del mismo intento.
- En cada apertura vuelve a pedir la vista por REST. Hasta que llega, avisa de que los datos pueden no estar al día.
- Une su mensaje provisional con el definitivo por `clientMessageId`, venga por REST o por SSE.
- Con 401 o 403 al pedir el ticket deja de insistir.

## Configuración del proxy

Sin buffering ni compresión en estas rutas, `Content-Type: text/event-stream`, `Cache-Control: no-cache` y tiempo de espera mayor que el latido.
