/** [SOLO DEMO] Conecta el widget con la API simulada. No se publica (ver deploy_gcs.py). */
import { mockTransport } from '../js/mocks/mock-server.js';
import { MockEventSource } from '../js/mocks/mock-events.js';
import { loadDb } from '../js/mocks/mock-db.js';

if (window.SKRAT_API_MODE === 'mock') {
  const db = loadDb(); const org = db.orgs[new URLSearchParams(window.location.search).get('org')] || db.orgs.org_elfaro; document.getElementById('name').textContent = org.widget.title;
  window.SkratConnectWidget.mount({ widgetKey: org.widget.widgetKey, transport: { request: (method, path, o) => mockTransport(method, path, o), eventSource: (path) => new MockEventSource(path) } });
}
