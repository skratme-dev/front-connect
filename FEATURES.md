# Qué está hecho y qué falta

**Hecho** significa que la interfaz está completa y funciona contra el simulador. Ninguna función se ha probado todavía contra un backend real: no existe.

## Hecho en el frontend

| Área | Incluye |
|---|---|
| Base | Sesión única, empresa y establecimiento, permisos, límites de plan, es/en/bg, móvil, tableta y escritorio |
| Dashboard | Indicadores comparados con el periodo anterior, pendientes, canales y consumo de IA |
| Conversaciones | Tres columnas, búsqueda y filtros, asignar y transferir, cerrar y reabrir, etiquetas, notas, archivos, respuestas rápidas, plantillas, estado de entrega y reintento |
| IA en la conversación | Tres modos, sugerencias, resumen, fuentes de cada respuesta, aprobar o rechazar acciones sensibles |
| Ficha del cliente | Vínculo verificado o manual con CRM, reservas, pedidos, puntos, consentimientos, exportar y suprimir datos |
| Tiempo real | SSE con reconexión, recuperación de eventos, descarte de repetidos y resincronización |
| Asistente | Personalidad, instrucciones, horarios, fuentes, reglas para derivar y simulador sin guardar |
| Conocimiento | Preguntas, textos, horarios, políticas, PDF, archivos, URL y fuentes sincronizadas, con su estado |
| Canales | Chat web y WhatsApp: conectar, configurar y desconectar |
| Widget público | Aspecto, instalación, vista previa, IA, derivar a una persona, verificar identidad y continuar la conversación |
| Integraciones | Nueve módulos, permisos por acción y últimas ejecuciones |
| Campañas y automatizaciones | Segmentos de Marketing, estimación, programar, pausar, cancelar, entregas y reintentos; nueve disparadores; plantillas |
| Estadísticas | Volumen, tiempos, IA, derivaciones, acciones, campañas, temas y coste estimado |
| Configuración | Horarios, reparto, conservación, privacidad, consumo separado por origen y registro de actividad |
| Contrato | `openapi.yaml`, eventos SSE, simulador y comprobaciones automáticas |

## Falta para salir a producción

**Backend**
- API REST, stream SSE y rutas del widget de `openapi.yaml`.
- Conexión con la API oficial de WhatsApp y su alta guiada.
- Proveedor de IA, búsqueda en el conocimiento y protección contra instrucciones maliciosas.
- Almacenamiento de archivos, antivirus y descarga segura de URL.
- Acciones reales en Booking, Menu, POS y los demás módulos.
- Envío de campañas, trabajos programados, exportación y supresión de datos.

**Negocio**
- Nombres, límites y precios de los planes. Los tres actuales son provisionales y no se pueden contratar.
- Región y contrato del proveedor de IA, plazos legales de conservación y textos de privacidad.
- Revisión del búlgaro por una persona nativa.

**Despliegue**
- Repositorio, bucket, cuenta de servicio, balanceador y dominio.
- Dar de alta `connect` en el inicio de sesión de `account.skrat.me` y en el menú de módulos de skrat.me.

## Aplazado a propósito

Se ha dejado fuera lo que cuesta mucho y no hace falta para vender la primera versión.

| Función | Estado |
|---|---|
| Instagram, Messenger y Telegram | Aparecen como «próximamente». El modelo ya los admite |
| Oportunidades de negocio detectadas por IA | Hay un ejemplo, marcado como función futura |
| Adjuntos enviados por el visitante desde el widget | Solo texto |
| Mover las campañas a un calendario, pruebas A/B y flujos de varios pasos | No empezado |
| Turnos, colas y reparto por habilidades | Solo asignación automática simple |
| Avisos en el móvil o el escritorio | No empezado |
| Encuesta de satisfacción al cerrar | No empezado |
