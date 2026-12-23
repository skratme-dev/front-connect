/**
 * Arranque común de las páginas públicas (index.html, pricing): menú móvil
 * y botones de alta. ui.js ya reescribe los enlaces de cuenta
 * ([data-account-link]) con ?next=connect.
 */
export function initPublicPage() {
  const UI = window.SkratUI;
  UI.wireMobileDrawer();
  // Con sesión iniciada, los botones de alta llevan directamente a la app.
  if (UI.isAuthenticated()) {
    document.querySelectorAll('[data-account-link="register"]').forEach((el) => {
      el.removeAttribute('data-account-link');
      el.setAttribute('href', 'app/dashboard');
      const label = el.hasAttribute('data-i18n') ? el : el.querySelector('[data-i18n]');
      if (label) label.setAttribute('data-i18n', 'public.nav.openApp');
    });
    window.SkratI18n.ready.then(() => window.SkratI18n.applyTranslations());
    document.querySelectorAll('[data-account-link="login"]').forEach((el) => { el.hidden = true; });
  }
  // El menú móvil lo abre/cierra wireMobileDrawer; aquí reflejamos su estado para lectores de pantalla.
  const btn = document.getElementById('mobile-menu-btn');
  const menu = document.getElementById('mobile-menu');
  if (btn && menu) new MutationObserver(() => btn.setAttribute('aria-expanded', String(!menu.hidden))).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
}
