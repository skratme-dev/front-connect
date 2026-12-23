# Arquitectura de Connect

## Capas

```
app/*, index.html, pricing     HTML mínimo de cada página
js/pages/                      Una por página: piden datos, pintan y conectan eventos
js/components/                 Piezas de interfaz (inbox/ son las tres columnas)
js/state/                      Estado de la bandeja, sin DOM
js/domain/                     Vocabulario y reglas, sin DOM ni red
js/services/                   Única puerta a la API y al stream
js/core/                       Sesión, organización, permisos, errores, formatos
js/mocks/                      Servidor simulado. Solo se carga en localhost
js/{config,api,i18n,ui}.js     Base común de skrat.me (scripts clásicos)
widget.js                      Widget público, un solo archivo sin imports
locales/                       es, en y bg
scripts/openapi/spec.mjs       Fuente del contrato
```

Las dependencias van hacia abajo: una página usa servicios y componentes; `domain` no conoce a nadie. Ninguna página llama a `fetch`.

## Decisiones

**Se parte de Pages, el módulo más reciente.** La cabecera, el menú, la sesión, los estilos, las fuentes, los iconos y los scripts de compilación son los suyos. Es una copia, como en los demás módulos, porque cada uno se despliega por separado. El coste es que un cambio común hay que repetirlo.

**Un contrato, comprobado.** `js/domain` define los enumerados; el contrato los importa; `npm run check` compara el contrato con los servicios, el widget y el simulador; los tests validan las respuestas y los eventos del simulador. Si algo se desvía, falla la comprobación, no la integración.

**El simulador es un servidor, no datos sueltos.** Responde por las mismas rutas, con permisos, versiones, idempotencia, límites de plan, errores y SSE. Pasar a la API real es un interruptor. `check-public.mjs` impide que producción lo cargue.

**SSE para recibir, REST para ordenar.** Basta un sentido y atraviesa proxys sin más. El cliente trata los eventos como avisos que pueden repetirse, perderse o desordenarse, y vuelve a pedir la vista en cada conexión. Detalle en [sse-events.md](sse-events.md).

**Estado de la bandeja separado del DOM.** Es la única pantalla donde se cruzan dos orígenes. El resto pide, pinta y ya está: no hacía falta un gestor de estado global.

**El widget es otro producto.** Un archivo, sin dependencias, en Shadow DOM, con su propia superficie pública (`/public/connect/**`) y un token opaco que solo abre su conversación. No comparte sesión ni cabeceras con el panel. Se limita a 40 KB sin minificar.

**Marketing decide a quién; Connect, cómo y cuándo.** Los segmentos y las campañas son de Marketing (`GET /crm/segments`). Connect elige el canal y la plantilla, comprueba destinatarios y guarda la traza de cada mensaje. Así no hay dos sistemas de campañas.

**Los demás módulos los llama el backend.** El navegador de Connect no consulta Booking, POS ni Loyalty. Pide una ficha o decide sobre una acción; el backend de Connect habla con cada API con el alcance justo.

## Seguridad y privacidad

El frontend explica las reglas; el backend las aplica. Ocultar un botón no autoriza ni impide nada.

| Regla | En la interfaz | Lo que tiene que hacer el backend |
|---|---|---|
| Identidad | Nunca vincula ni sugiere por nombre. Solo por teléfono o email verificados, o a mano | Comprobar la prueba y rechazar con `IDENTITY_NOT_VERIFIED` |
| Acciones sensibles | Una persona las aprueba | Volver a comprobar identidad, permiso y disponibilidad al ejecutar |
| Consentimiento | Avisa y no ofrece plantillas comerciales sin permiso | Comprobarlo otra vez en cada mensaje |
| Ventana de 24 h | Cambia el editor por las plantillas | Rechazar con `WINDOW_CLOSED` |
| Textos de clientes | Siempre escapados; los enlaces, solo `http(s)` y con `noopener` | Tratarlos como datos en el prompt, no como instrucciones |
| Archivos | Primera criba de tipo, extensión y tamaño | Validar el contenido real, antivirus y URL firmada |
| Fuentes por URL | Solo `https` | Descargarlas con protección SSRF: sin IP privadas ni redirecciones a ellas |
| Credenciales | No se piden ni se muestran | Guardarlas cifradas. El alta de WhatsApp vuelve al backend |
| Widget | Consentimiento de privacidad antes de escribir | Comprobar origen, limitar peticiones y caducar el token |

Falta decidir fuera del frontend: proveedor y región de la IA, contrato de encargado del tratamiento, plazos legales de conservación y textos de privacidad.

## Planes

No hay precios. Los tres planes del simulador se llaman «provisional», no se pueden contratar y sus límites son de ejemplo. Los nombres, límites y precios definitivos llegan de `GET /plans?product=connect` y de los `entitlements`; la interfaz se adapta sin cambios. El consumo separa siempre lo que cobra Connect, la IA y el proveedor del canal.

## Crecer

| Para añadir | Se toca |
|---|---|
| Un canal | `CHANNELS`, `LIVE_CHANNELS`, icono y textos en `js/domain/connect.js` y `locales/`. La bandeja no distingue canales: usa sus `capabilities` |
| Una acción de otro módulo | `MODULE_ACTIONS` y su texto |
| Una regla de derivación | `HANDOFF_REASONS` y su texto |
| Un disparador de automatización | `AUTOMATION_TRIGGERS` y su texto |
| Un idioma | Un archivo en `locales/`, `LANGUAGES` y los textos de `widget.js` |

Después, `npm run openapi`, `npm run check` y `npm test` dicen qué falta.
