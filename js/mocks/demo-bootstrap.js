/**
 * [SOLO DEMO] Instala el transporte y el EventSource simulados y el panel de
 * demostración. Lo importa js/core/boot.js con import() dinámico solo si
 * SKRAT_API_MODE === 'mock' (localhost); en producción no se descarga.
 */
import { mockTransport, DEMO_TOKEN_PREFIX } from './mock-server.js';
import { MockEventSource } from './mock-events.js';
import { loadDb, ORG_IDS } from './mock-db.js';
import { startSimulation } from './mock-inbox.js';

export async function installDemo({ privatePage }) {
  window.SkratApi.setDemoTransport(mockTransport); window.SkratDemoEventSource = MockEventSource; loadDb();
  if (!privatePage) return;
  const token = window.SkratApi.getToken();
  if (!token || !token.startsWith(DEMO_TOKEN_PREFIX)) window.SkratApi.setSession({ token: DEMO_TOKEN_PREFIX + 'laura', refreshToken: 'demo-refresh' });
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../css/demo.css', import.meta.url).href; document.head.appendChild(link);
  document.documentElement.classList.add('is-demo');
  const { mountDemoPanel, currentOrg } = await import('./demo-panel.js'); window.SkratI18n.ready.then(mountDemoPanel);
  if (/\/(conversations|dashboard)$/.test(window.location.pathname)) startSimulation(currentOrg() || ORG_IDS[0]);
}
