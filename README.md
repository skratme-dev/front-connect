# skrat.me Connect

Front-end de `connect.skrat.me`: el centro de comunicaciones con clientes de skrat.me. Reúne las conversaciones del chat web y de WhatsApp, deja contestar a una persona o a la IA, y conecta con los demás módulos. Incluye el panel, el widget que se pega en la web del negocio y un simulador para trabajar sin backend.

HTML5, CSS3 y JavaScript con ES Modules, sin frameworks. Node solo se usa para el servidor de desarrollo, las comprobaciones, los tests y la minificación.

- [FEATURES.md](FEATURES.md): qué está hecho y qué falta
- [docs/arquitectura.md](docs/arquitectura.md): decisiones y estructura
- [docs/sse-events.md](docs/sse-events.md): contrato de tiempo real
- [openapi.yaml](openapi.yaml): contrato REST

## Arrancar

Hace falta Node 22. El servidor de desarrollo no usa dependencias:

```powershell
npm run dev
```

Abre <http://localhost:4182/app/dashboard>. En `localhost` arranca en **modo demo**: datos de ejemplo y un simulador con los mismos contratos que la API. Los cambios se guardan en ese navegador. En la demo no hay ninguna conexión real con WhatsApp ni con un modelo de IA, y la interfaz lo dice.

| URL | Qué se ve |
|---|---|
| `/` y `/pricing` | Portada y planes, sin sesión |
| `/app/dashboard` | Panel |
| `/demo/site.html` | Una web de ejemplo con el widget. Lo que escribas aparece en Conversaciones, en otra pestaña |
| `?demo=0` / `?demo=1` | Usa el backend local (`http://localhost:8080/v1`) o vuelve a la demo. Se recuerda |

El botón **Demo** cambia de negocio y de rol; provoca mensajes, transferencias, errores, cortes del tiempo real, falta de conexión y límites de plan; y restablece los datos. El código para verificar la identidad en el widget es `246810`.

## Configuración

Todo está en `js/config.js` y se elige según el dominio, sin paso de build:

| Variable | Producción | Local |
|---|---|---|
| `SKRAT_API_BASE_URL` | `https://api.skrat.me/v1` | `http://localhost:8080/v1` |
| `SKRAT_API_MODE` | `api` | `mock`, o `api` con `?demo=0` |
| `SKRAT_ACCOUNT_URL` | `https://account.skrat.me` | `http://localhost:4174` |
| `SKRAT_CONNECT_WIDGET_URL` | `https://connect.skrat.me/widget.js` | el del servidor local |

El front no guarda credenciales de Meta, claves de IA ni prompts internos. Todo eso vive en el backend.

## Poner el widget en una web

Se copia desde **Canales → Widget**:

```html
<script src="https://connect.skrat.me/widget.js" data-widget-key="wk_…" async></script>
```

`data-lang` (`es`, `en` o `bg`) fuerza el idioma y `data-open` lo abre al cargar. La clave es pública: el backend solo atiende a los dominios autorizados. Se pinta en Shadow DOM, así que no choca con los estilos de la web.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run check` | Sintaxis, imports, textos en es/en/bg, iconos, contrato OpenAPI y reglas del widget |
| `npm test` | Tests unitarios, incluidas las respuestas y los eventos del simulador contra el contrato |
| `npm run openapi` | Regenera `openapi.yaml` desde `scripts/openapi/spec.mjs`. No se edita a mano |
| `npm run build` | Minifica en `dist/`. Necesita antes `npm install` |

## Conectar el backend

1. Implementa `openapi.yaml` y `docs/sse-events.md`.
2. Permite el origen `http://localhost:4182` y las cabeceras `Authorization`, `X-Organization-Id`, `Idempotency-Key`, `Accept-Language` y `X-Visitor-Token`. Las rutas `/public/connect/**` admiten los dominios de cada widget, sin cookies.
3. Abre el panel con `?demo=0`. No hay que tocar nada más: los servicios son los mismos.

## Despliegue

`.github/workflows/deploy.yml` publica al hacer push a `main` y con `workflow_dispatch`: comprueba el sitio, corre los tests, minifica y sube `dist/` a `gs://skratme-connect-prod` con `scripts/deploy_gcs.py`. Autentica con Workload Identity Federation (`google-github-actions/auth@v2`) y la cuenta `skrat-connect-deployer@project-4c63ead7-b166-4513-911.iam.gserviceaccount.com`. No sube el simulador, la web de ejemplo, los tests, la documentación ni el contrato. No invalida la CDN: esa cuenta no tiene ese permiso.

Las exclusiones se comprueban con:

```powershell
python3 -m unittest scripts/test_deploy_exclude.py
```

El HTML sale con `Cache-Control: public, no-cache`. CSS, JS y JSON, `max-age=300`. Imágenes, fuentes y favicon, `max-age=86400`. Si no hay archivos públicos, el script termina sin tocar el bucket.

El bucket `skratme-connect-prod` y el dominio `https://connect.skrat.me` ya existen. Falta fusionar `deploy/url-map.yaml` en el balanceador `skratme-web-lb` (cabeceras de `/widget.js`, `/app/widget-preview` y `/app/`) y que el certificado HTTPS incluya `connect.skrat.me`. El proveedor de Workload Identity tiene que aceptar el repositorio `skratme-dev/front-connect` en la rama `main`. También hay que añadir `connect` a los módulos que admite el inicio de sesión de `account.skrat.me`.

Al cambiar el front, sube `SKRAT_FRONTEND_VERSION` en `js/config.js`.
