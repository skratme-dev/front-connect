/**
 * skrat.me connect — Utilidades de interfaz compartidas (toasts, modales,
 * copiar, menú móvil, formato de números/fechas/horas, protección de rutas
 * privadas, SSO con el módulo de cuenta). Base: js/ui.js del módulo qr.
 */
(function (global) {
  'use strict';

  const LOCALE_TAG = { es: 'es-ES', en: 'en-GB', bg: 'bg-BG' };
  function localeTag() {
    const lang = global.SkratI18n ? global.SkratI18n.getLang() : 'es';
    return LOCALE_TAG[lang] || LOCALE_TAG.es;
  }

  function fmtNumber(n) { return new Intl.NumberFormat(localeTag()).format(Math.round(n || 0)); }
  function fmtPct(n) {
    return new Intl.NumberFormat(localeTag(), { signDisplay: 'always', maximumFractionDigits: 1 })
      .format(Math.round((n || 0) * 10) / 10) + '%';
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString(localeTag(), { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function initials(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  }

  // ---------- Toasts ----------
  function ensureToastContainer() {
    let el = document.querySelector('.toast-container');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }
  function toast(message, variant) {
    const container = ensureToastContainer();
    const el = document.createElement('div');
    el.className = 'toast' + (variant ? ' toast-' + variant : '');
    el.innerHTML =
      '<span class="material-symbols-outlined icon-sm">' +
      (variant === 'error' ? 'error' : 'check_circle') +
      '</span><span></span>';
    el.querySelector('span:last-child').textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 150ms ease-out';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 180);
    }, 3200);
  }

  // ---------- Copiar al portapapeles ----------
  // Antepone https:// a una URL corta (p. ej. shortUrl de un link) solo si
  // todavía no lo lleva, para no acabar con "https://https://skrat.me/...".
  function ensureHttps(url) {
    return /^https?:\/\//i.test(url) ? url : 'https://' + url;
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return false;
    }
  }
  function copyFeedback(btn, successLabel, originalHtml) {
    const original = originalHtml ?? btn.innerHTML;
    btn.innerHTML = '<span class="material-symbols-outlined icon-sm">check</span>' + (successLabel ? '<span>' + successLabel + '</span>' : '');
    setTimeout(() => { btn.innerHTML = original; }, 1800);
  }

  // ---------- Menú móvil / drawer ----------
  function wireMobileDrawer() {
    const btn = document.getElementById('drawer-btn') || document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-drawer') || document.getElementById('mobile-menu');
    if (!btn || !drawer) return;
    btn.addEventListener('click', () => {
      const show = drawer.hasAttribute('hidden');
      if (show) { drawer.removeAttribute('hidden'); drawer.style.display = 'flex'; }
      else { drawer.setAttribute('hidden', ''); drawer.style.display = ''; }
    });
  }

  // ---------- Modal genérico ----------
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.removeAttribute('hidden');
    el.style.display = 'flex';
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute('hidden', '');
    el.style.display = '';
  }

  // ---------- Sesión / guardas de ruta ----------
  function isAuthenticated() {
    return !!global.SkratApi.getToken();
  }
  // ---------- Enlaces al módulo de cuenta (account) ----------
  // Login, registro, recuperación de contraseña y "Mi cuenta" viven en el
  // front de cuenta único (SKRAT_ACCOUNT_URL, ver js/config.js). Para volver
  // aquí tras iniciar sesión o registrarse, account solo acepta en ?next= el
  // nombre del subdominio del módulo (SKRAT_MODULE, ver js/config.js), nunca
  // una URL completa, y siempre aterriza en app/dashboard.
  function accountUrl(path, withNext) {
    const base = (global.SKRAT_ACCOUNT_URL || 'https://account.skrat.me') + '/' + (path || '');
    return withNext ? base + '?next=' + (global.SKRAT_MODULE || 'connect') : base;
  }

  // En el HTML: <a href="https://account.skrat.me/login" data-account-link="login">
  // (el href es el de producción, de reserva); aquí se reescribe con la URL
  // del entorno y, salvo data-account-next="0", el ?next=connect.
  function wireAccountLinks() {
    document.querySelectorAll('[data-account-link]').forEach((el) => {
      const path = el.getAttribute('data-account-link');
      const withNext = el.getAttribute('data-account-next') !== '0';
      el.setAttribute('href', accountUrl(path, withNext));
    });
  }
  wireAccountLinks();

  function requireAuth() {
    if (!isAuthenticated()) {
      window.location.href = accountUrl('login', true);
      return false;
    }
    return true;
  }

  // Tras iniciar sesión o registrarse en el módulo de cuenta, vuelve aquí
  // con ?t=<token temporal> (localStorage es por origen, así que ese login
  // no deja sesión en este). Si a localStorage le falta el token
  // (skrat_token) o el refresh token (skrat_refresh_token), se canjea ese
  // código de un solo uso (POST /auth/sso/exchange) por el par de tokens,
  // antes de que requireAuth() decida si hay que ir a login. Si están los
  // dos, no se llama al backend: la sesión existente manda. En ambos casos
  // ?t= se quita de la URL para que no quede en el historial ni se reutilice.
  async function consumeCrossToken() {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('t');
    if (!t) return;
    if (!global.SkratApi.getToken() || !global.SkratApi.getRefreshToken()) {
      try {
        await global.SkratApi.auth.exchangeToken(t);
      } catch (e) {
        console.warn('[skrat] No se pudo canjear el código de traspaso', e);
      }
    }
    params.delete('t');
    const query = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : '') + window.location.hash);
  }
  async function logout(redirectTo) {
    try { await global.SkratApi.auth.logout(); } catch (e) { /* ignorar */ }
    global.SkratApi.setToken(null);
    window.location.href = redirectTo || '../index.html';
  }

  async function loadSidebarUser(nameSelEl, emailSelEl, avatarEls) {
    try {
      const user = await global.SkratApi.auth.me();
      if (nameSelEl) nameSelEl.textContent = user.name;
      if (emailSelEl) emailSelEl.textContent = user.email;
      (avatarEls || []).forEach((el) => { if (el) el.textContent = initials(user.name); });
      return user;
    } catch (e) {
      requireAuth();
      return null;
    }
  }

  // El logo de la cabecera vuelve a www.skrat.me/app/dashboard (el selector
  // de productos de skrat.me), otro origen con su propio localStorage:
  // aunque aquí haya sesión, allí puede no haberla. Al pulsar se pide un
  // código temporal de un solo uso (POST /auth/sso/code) y se abre con
  // ?t=<código>, que él canjea por su sesión (POST /auth/sso/exchange). El
  // código se pide en el momento del clic, nunca al pintar la página,
  // porque es de un solo uso y caduca. Si la petición falla se abre igual,
  // sin ?t=: www mandará a iniciar sesión, como si no lo hubiera.
  function wireLogoLink() {
    document.querySelectorAll('.sidebar-brand').forEach((el) => {
      el.setAttribute('href', (global.SKRAT_WWW_URL || 'https://www.skrat.me') + '/app/dashboard');
      el.addEventListener('click', async (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (el.getAttribute('aria-busy') === 'true') return;
        el.setAttribute('aria-busy', 'true');
        const url = new URL(el.href);
        try {
          const res = await global.SkratApi.auth.crossToken();
          if (res && res.code) url.searchParams.set('t', res.code);
          else console.warn('[skrat] /auth/sso/code no devolvió código', res);
        } catch (err) {
          console.warn('[skrat] No se pudo obtener el código de traspaso', err);
        }
        window.location.href = url.href;
      });
    });
  }

  // ---------- Shell de la app privada (sidebar + topbar) ----------
  async function initAppShell() {
    await consumeCrossToken();
    if (!requireAuth()) return null;
    wireMobileDrawer();
    wireLogoLink();

    const nameEls = document.querySelectorAll('[data-user-name]');
    const emailEls = document.querySelectorAll('[data-user-email]');
    const avatarEls = document.querySelectorAll('[data-user-avatar]');

    let user = null;
    try {
      user = await global.SkratApi.auth.me();
      nameEls.forEach((el) => { el.textContent = user.name; });
      emailEls.forEach((el) => { el.textContent = user.email; });
      avatarEls.forEach((el) => { el.textContent = initials(user.name); });
    } catch (e) {
      requireAuth();
      return null;
    }

    paintUsage(readUsage());

    document.querySelectorAll('[data-logout]').forEach((el) => {
      el.addEventListener('click', (e) => { e.preventDefault(); logout(); });
    });

    return user;
  }

  async function refreshShellUser() {
    try {
      const user = await global.SkratApi.auth.me();
      document.querySelectorAll('[data-user-name]').forEach((el) => { el.textContent = user.name; });
      document.querySelectorAll('[data-user-email]').forEach((el) => { el.textContent = user.email; });
      document.querySelectorAll('[data-user-avatar]').forEach((el) => { el.textContent = initials(user.name); });
      return user;
    } catch (e) { return null; }
  }

  // ---------- Easter egg de versión (pie de página) ----------
  // Al pulsar el icono/nombre de skrat.me en el pie, muestra la versión del
  // front (js/config.js) y la del API (GET /version); al volver a pulsar,
  // se oculta. Se autoejecuta: no hace falta llamarla desde cada página.
  function wireVersionEasterEgg() {
    document.querySelectorAll('[data-version-trigger]').forEach((trigger) => {
      const info = trigger.closest('footer') && trigger.closest('footer').querySelector('[data-version-info]');
      if (!info) return;

      const toggle = () => {
        const hidden = info.hasAttribute('hidden');
        trigger.setAttribute('aria-expanded', String(hidden));
        if (!hidden) { info.setAttribute('hidden', ''); return; }

        const front = global.SkratApi.meta.frontendVersion || '?';
        info.textContent = 'Front ' + front + ' · API …';
        info.removeAttribute('hidden');
        global.SkratApi.meta.apiVersion().then((apiVersion) => {
          if (info.hasAttribute('hidden')) return;
          const na = global.SkratI18n ? global.SkratI18n.t('app.shell.notAvailable') : 'no disponible';
          info.textContent = 'Front ' + front + ' · API ' + (apiVersion || na);
        });
      };

      trigger.addEventListener('click', toggle);
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
    });
  }
  wireVersionEasterEgg();

  // ---------- Uso del plan (barra lateral) ----------
  // Puntos de atención frente al límite del plan. Llega en GET
  // /connect/context (usage); el dashboard lo guarda aquí para que el
  // resto de pantallas lo pinten sin una llamada extra.
  const USAGE_KEY = 'skrat_connect_usage';
  function readUsage() {
    try { return JSON.parse(localStorage.getItem(USAGE_KEY) || 'null'); } catch (e) { return null; }
  }
  function storeUsage(usage) {
    try { localStorage.setItem(USAGE_KEY, JSON.stringify(usage || null)); } catch (e) { /* no disponible */ }
    paintUsage(usage);
  }
  function paintUsage(usage) {
    if (!usage) return;
    const t = (k, v) => (global.SkratI18n ? global.SkratI18n.t(k, v) : k);
    document.querySelectorAll('[data-usage-count]').forEach((el) => {
      el.textContent = usage.locationsLimit
        ? fmtNumber(usage.locations) + ' / ' + fmtNumber(usage.locationsLimit)
        : t('app.shell.usageUnlimited', { count: fmtNumber(usage.locations) });
    });
    document.querySelectorAll('[data-usage-fill]').forEach((el) => {
      const pct = usage.locationsLimit ? Math.min(100, Math.round((usage.locations / usage.locationsLimit) * 100)) : 100;
      el.style.width = pct + '%';
    });
  }

  // ---------- Fechas y horas (siempre en la zona horaria del restaurante) ----------
  // Las fechas viajan como 'YYYY-MM-DD' y las horas como 'HH:mm' (hora local
  // del restaurante): nunca se convierten con new Date(iso) para no
  // desplazarlas por la zona horaria del navegador.
  function pad(n) { return String(n).padStart(2, '0'); }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseIsoDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function todayIso() { return isoDate(new Date()); }
  function addDays(iso, n) { const d = parseIsoDate(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function weekdayIso(iso) { const wd = parseIsoDate(iso).getDay(); return wd === 0 ? 7 : wd; }
  function capFirst(s) { return s ? s.charAt(0).toLocaleUpperCase(localeTag()) + s.slice(1) : s; }
  function fmtDay(iso, opts) {
    if (!iso) return '—';
    return capFirst(parseIsoDate(iso).toLocaleDateString(localeTag(), opts || { weekday: 'short', day: 'numeric', month: 'short' }));
  }
  // 'YYYY-MM' -> 'Diciembre de 2026'
  function fmtMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return capFirst(new Date(y, m - 1, 1).toLocaleDateString(localeTag(), { month: 'long', year: 'numeric' }));
  }
  function fmtDayLong(iso) {
    return fmtDay(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function weekdayName(isoWeekday, style) {
    // 2024-01-01 fue lunes: sirve de ancla para nombrar los días ISO 1..7.
    const d = new Date(2024, 0, isoWeekday);
    return d.toLocaleDateString(localeTag(), { weekday: style || 'long' });
  }
  function toMinutes(hhmm) { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); }
  function fromMinutes(min) { return pad(Math.floor(min / 60) % 24) + ':' + pad(min % 60); }

  // ---------- Varios ----------
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  // Toast de error con el texto adecuado al código que devuelve el backend
  // (ver Error.code en openapi.yaml). PLAN_LIMIT lleva enlace a
  // app/plans.
  function apiErrorToast(err, fallbackKey) {
    const t = (k) => (global.SkratI18n ? global.SkratI18n.t(k) : k);
    const code = err && err.code;
    const key = code ? 'errors.' + code : null;
    const msg = key && t(key) !== key ? t(key) : t(fallbackKey || 'errors.generic');
    toast(msg, 'error');
  }

  // Guarda cambios con el botón en estado "guardando".
  async function withBusy(btn, fn) {
    if (!btn) return fn();
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>';
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = original; }
  }

  global.SkratUI = {
    fmtNumber, fmtPct, fmtDate, initials,
    toast, copyText, copyFeedback, ensureHttps,
    wireMobileDrawer, openModal, closeModal,
    isAuthenticated, requireAuth, consumeCrossToken, logout,
    accountUrl,
    loadSidebarUser, initAppShell, refreshShellUser,
    readUsage, storeUsage,
    pad, isoDate, parseIsoDate, todayIso, addDays, weekdayIso, fmtDay, fmtDayLong, fmtMonth, capFirst, weekdayName, toMinutes, fromMinutes,
    escapeHtml, uuid, apiErrorToast, withBusy,
  };
})(window);
