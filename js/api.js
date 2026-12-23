/**
 * skrat.me connect — Cliente REST base (sesión, SSO, planes, suscripción)
 *
 * Base: js/api.js de assist (y este, de qr y booking). Los endpoints propios
 * de Connect NO están aquí: viven en js/services/*.js (ES Modules), que
 * usan SkratApi.request() como transporte. Contrato:
 * openapi.yaml.
 *
 * Transporte: fetch contra SKRAT_API_BASE_URL (js/config.js). En modo demo
 * (solo localhost, SKRAT_DEMO_MODE) las peticiones esperan a que
 * js/mocks/ registre un transporte simulado con setDemoTransport(); en
 * producción ese código no se carga nunca.
 */
(function (global) {
  'use strict';

  const API_BASE_URL = global.SKRAT_API_BASE_URL || 'https://api.skrat.me/v1';
  const API_ORIGIN = API_BASE_URL.replace(/\/v1\/?$/, '');
  const FRONTEND_VERSION = global.SKRAT_FRONTEND_VERSION || null;
  const TOKEN_KEY = 'skrat_token';
  const REFRESH_TOKEN_KEY = 'skrat_refresh_token';
  // Guarda, solo para la siguiente carga de página, el usuario que ya ha
  // devuelto /auth/login o /auth/register (AuthResponse.user), para que esa
  // primera carga de la app (tras el window.location.href al dashboard) no
  // tenga que repetir la misma consulta con /auth/me. Se consume una única
  // vez: cualquier carga posterior vuelve a pedirlo al backend con normalidad.
  const FRESH_USER_KEY = 'skrat_fresh_user';

  class ApiError extends Error {
    constructor(message, status, code, details) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
  }
  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* almacenamiento no disponible */ }
  }
  function getRefreshToken() {
    try { return localStorage.getItem(REFRESH_TOKEN_KEY); } catch (e) { return null; }
  }
  function setRefreshToken(token) {
    try {
      if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch (e) { /* almacenamiento no disponible */ }
  }

  // Guarda el par de tokens que devuelve login/registro/refresh (ver
  // AuthResponse en openapi/skrat-api.yaml).
  function setSession(authResponse) {
    setToken(authResponse && authResponse.token);
    setRefreshToken(authResponse && authResponse.refreshToken);
    try {
      if (authResponse && authResponse.user) sessionStorage.setItem(FRESH_USER_KEY, JSON.stringify(authResponse.user));
      else sessionStorage.removeItem(FRESH_USER_KEY);
    } catch (e) { /* almacenamiento no disponible */ }
  }
  function clearSession() {
    setToken(null);
    setRefreshToken(null);
    try { sessionStorage.removeItem(FRESH_USER_KEY); } catch (e) { /* almacenamiento no disponible */ }
  }
  // Consume (una sola vez) el usuario recién guardado por setSession, si lo
  // hay, para ahorrarse la llamada a /auth/me justo después de iniciar
  // sesión o registrarse.
  function takeFreshUser() {
    try {
      const raw = sessionStorage.getItem(FRESH_USER_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(FRESH_USER_KEY);
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  // Evita lanzar varios /auth/refresh en paralelo si varias peticiones
  // reciben un 401 a la vez: todas esperan la misma renovación en curso.
  let refreshPromise = null;
  function refreshSession() {
    if (refreshPromise) return refreshPromise;
    const refreshToken = getRefreshToken();
    if (!refreshToken) return Promise.resolve(false);

    refreshPromise = realTransport('POST', '/auth/refresh', { body: { refreshToken } }, { skipAuthRefresh: true })
      .then((result) => {
        if (!result || !result.token) return false;
        setSession(result);
        return true;
      })
      .catch(() => false)
      .finally(() => { refreshPromise = null; });
    return refreshPromise;
  }

  // Versión del backend (GET /version, fuera del prefijo /v1 — ver
  // openapi/skrat-api.yaml). Sin autenticación; se cachea para no repetir
  // la llamada cada vez que se abre/cierra el easter egg del pie de página.
  let apiVersionPromise = null;
  function fetchApiVersion() {
    if (!apiVersionPromise) {
      apiVersionPromise = fetch(API_ORIGIN + '/version')
        .then((res) => (res.ok ? res.text() : Promise.reject(new Error('version'))))
        .then((text) => text.trim())
        .catch(() => null);
    }
    return apiVersionPromise;
  }

  function buildQuery(query) {
    if (!query) return '';
    const parts = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v));
    return parts.length ? '?' + parts.join('&') : '';
  }

  // Modo demo: el transporte simulado lo registra js/mocks/ (import dinámico).
  let demoTransport = null;
  let demoReadyResolve;
  const demoReady = new Promise((r) => { demoReadyResolve = r; });
  function setDemoTransport(fn) { demoTransport = fn; demoReadyResolve(); }

  async function realTransport(method, path, { body, query, headers, auth } = {}, { skipAuthRefresh, isRetry } = {}) {
    if (global.SKRAT_DEMO_MODE) {
      await demoReady;
      return demoTransport(method, path, {
        body, query,
        headers: Object.assign({}, headers, auth !== false && getToken() ? { Authorization: 'Bearer ' + getToken() } : {}),
      });
    }
    let res;
    try {
      res = await fetch(API_BASE_URL + path + buildQuery(query), {
        method,
        headers: Object.assign(
          { 'Content-Type': 'application/json', Accept: 'application/json' },
          auth !== false && getToken() ? { Authorization: 'Bearer ' + getToken() } : {},
          headers || {}
        ),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      // Sin red, DNS, CORS o servidor caído: no hay respuesta que interpretar.
      throw new ApiError(e && e.message ? e.message : 'Network error', 0, 'NETWORK_ERROR');
    }

    let payload = null;
    const text = await res.text();
    if (text) {
      try { payload = JSON.parse(text); } catch (e) { payload = null; }
    }

    if (!res.ok) {
      // Un 401 puede significar "access token caducado": se intenta renovar
      // con el refresh token y, si funciona, se repite esta misma petición
      // una vez con el token nuevo, de forma transparente para quien llamó.
      if (res.status === 401 && !skipAuthRefresh && !isRetry) {
        const renewed = await refreshSession();
        if (renewed) return realTransport(method, path, { body, query, headers, auth }, { isRetry: true });
      }
      if (res.status === 401 && auth !== false) clearSession();

      const err = payload && payload.error ? payload.error : {};
      const apiErr = new ApiError(err.message || res.statusText, res.status, err.code, err.details);
      const retryAfter = Number(res.headers.get('Retry-After'));
      if (retryAfter) apiErr.retryAfter = retryAfter;
      throw apiErr;
    }
    return payload;
  }

  async function request(method, path, opts = {}) {
    return realTransport(method, path, opts);
  }

  const enc = encodeURIComponent;

  const Api = {
    ApiError,
    getToken,
    setToken,
    getRefreshToken,
    clearSession,
    setSession,
    setDemoTransport,
    // Transporte genérico para js/services/ (ES Modules).
    // opts: { body, query, headers, auth (false = endpoint público) }
    request,
    apiBaseUrl: API_BASE_URL,

    meta: {
      frontendVersion: FRONTEND_VERSION,
      apiVersion: fetchApiVersion,
    },

    auth: {
      logout: async () => {
        try {
          await request('POST', '/auth/logout', { body: { refreshToken: getRefreshToken() } });
        } finally {
          clearSession();
        }
      },
      me: () => {
        const fresh = takeFreshUser();
        return fresh ? Promise.resolve(fresh) : request('GET', '/auth/me', {});
      },
      // Canjea el código temporal de un solo uso (?t=) con el que el módulo
      // de cuenta vuelve aquí tras iniciar sesión (ver consumeCrossToken en
      // js/ui.js).
      exchangeToken: (t) =>
        request('POST', '/auth/sso/exchange', { body: { code: t } }).then((res) => { setSession(res); return res; }),
      // Código de un solo uso para volver a www.skrat.me ya con sesión.
      crossToken: () => request('POST', '/auth/sso/code', {}),
    },

    // Catálogo de planes del producto connect (pricing y app/plans).
    plans: {
      list: () => request('GET', '/plans', { query: { product: 'connect' } }),
    },

    // Alta de suscripción (Stripe detrás), común a skrat.me.
    subscription: {
      checkout: (planCode, billingCycle) =>
        request('POST', '/subscription/checkout', { body: { planCode, billingCycle, product: 'connect' } }),
    },
  };

  global.SkratApi = Api;
})(window);
