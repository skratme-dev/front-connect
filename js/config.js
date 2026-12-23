/**
 * skrat.me connect — Configuración de entorno
 *
 * Punto único para apuntar el front al backend. Se carga antes que el resto
 * de scripts en cada página del panel.
 *
 * La URL se elige sola según location.hostname, sin paso de build.
 *
 * Modo de datos — ÚNICO interruptor mock/API real (SKRAT_API_MODE):
 *   'mock' → js/mocks/ responde con los mismos contratos que la API real.
 *   'api'  → fetch contra SKRAT_API_BASE_URL.
 *
 * Modo demo (SKRAT_DEMO_MODE): SOLO en localhost. js/mocks/ se carga con
 * import() dinámico, nunca en producción. ?demo=0 usa el backend local real
 * (se recuerda); ?demo=1 lo vuelve a activar.
 */
(function () {
  var LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];
  var isLocal = LOCAL_HOSTS.indexOf(window.location.hostname) !== -1;

  window.SKRAT_API_BASE_URL = isLocal ? 'http://localhost:8080/v1' : 'https://api.skrat.me/v1';

  var demo = false;
  if (isLocal) {
    try {
      var p = new URLSearchParams(window.location.search).get('demo');
      if (p === '0' || p === '1') localStorage.setItem('skrat_connect_demo', p);
      demo = localStorage.getItem('skrat_connect_demo') !== '0';
    } catch (e) { demo = true; }
  }
  window.SKRAT_DEMO_MODE = demo;
  window.SKRAT_API_MODE = demo ? 'mock' : 'api';

  // Nombre de este módulo para el ?next= del módulo de cuenta.
  window.SKRAT_MODULE = 'connect';
  window.SKRAT_ACCOUNT_URL = isLocal ? 'http://localhost:4174' : 'https://account.skrat.me';
  window.SKRAT_WWW_URL = isLocal ? 'http://localhost:4175' : 'https://www.skrat.me';

  // Guion público del chat web que se pega en otras páginas.
  window.SKRAT_CONNECT_WIDGET_URL = (isLocal ? window.location.origin : 'https://connect.skrat.me') + '/widget.js';

  // Versión del front. Se sube a mano en cada cambio.
  window.SKRAT_FRONTEND_VERSION = '0.1.0';
})();
