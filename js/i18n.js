/**
 * skrat.me — Internacionalización (i18n)
 *
 * Carga el diccionario del idioma activo desde /locales/{lang}.json y
 * traduce el DOM marcado con [data-i18n] / [data-i18n-attr]. La preferencia
 * se guarda en localStorage; si no hay ninguna, se usa el idioma del
 * navegador cuando está soportado, y si no, español (idioma por defecto,
 * el que ya está escrito a mano en el HTML de cada página).
 *
 * Para evitar el parpadeo (y el salto de layout/CLS) de contenido en
 * español al cargar con otro idioma, el <head> de cada página incluye un
 * script mínimo que repite el mismo criterio que detectLang() de aquí
 * abajo (idioma guardado en localStorage o, a falta de él, el del
 * navegador) y oculta <html> si no es español, hasta que esta librería
 * aplica la traducción real (ver cualquier página pública, justo tras
 * <meta charset>). Si cambia detectLang(), hay que mantener ese script en
 * sincronía: ver scripts/check-public.mjs.
 */
(function (global) {
  'use strict';

  var SUPPORTED = ['es', 'en', 'bg'];
  var DEFAULT_LANG = 'es';
  var STORAGE_KEY = 'skrat_lang';

  var currentLang = null;
  var dict = null;

  // Esta librería se usa tanto desde la raíz (index.html...) como desde
  // app/* (un nivel más abajo), así que la carpeta /locales se localiza a
  // partir de la URL del propio script en vez de con una ruta relativa fija.
  var scriptEl = document.currentScript;
  var baseUrl = scriptEl ? scriptEl.src.replace(/js\/i18n\.js(\?.*)?$/, '') : '';

  function detectLang() {
    try {
      var stored = global.localStorage.getItem(STORAGE_KEY);
      if (stored && SUPPORTED.indexOf(stored) !== -1) return stored;
    } catch (e) { /* almacenamiento no disponible */ }
    var nav = ((global.navigator && global.navigator.language) || '').slice(0, 2).toLowerCase();
    return SUPPORTED.indexOf(nav) !== -1 ? nav : DEFAULT_LANG;
  }

  function get(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : undefined;
    }, obj);
  }

  // t('home.hero.title') ; con variables: t('plans.notice.current', { name: 'PRO' })
  function t(key, vars) {
    var value = dict ? get(dict, key) : undefined;
    if (value === undefined) return key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        value = value.split('{' + k + '}').join(vars[k]);
      });
    }
    return value;
  }

  function applyTranslations(root) {
    root = root || document;
    // Normalmente la clave va en data-i18n (texto plano) o en data-i18n-html
    // (innerHTML, para textos con alguna etiqueta como <strong> o <a> dentro);
    // hay que consultar ambos atributos porque un elemento puede llevar solo
    // uno de los dos.
    root.querySelectorAll('[data-i18n], [data-i18n-html]').forEach(function (el) {
      var htmlKey = el.getAttribute('data-i18n-html');
      var value = t(htmlKey || el.getAttribute('data-i18n'));
      if (htmlKey) el.innerHTML = value;
      else el.textContent = value;
    });
    // Formato: data-i18n-attr="placeholder:home.hero.urlPlaceholder|aria-label:common.footer.langLabel"
    root.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split('|').forEach(function (pair) {
        var sep = pair.indexOf(':');
        if (sep === -1) return;
        var attr = pair.slice(0, sep);
        var key = pair.slice(sep + 1);
        el.setAttribute(attr, t(key));
      });
    });
    var titleKey = document.documentElement.getAttribute('data-i18n-title');
    if (titleKey) document.title = t(titleKey);
  }

  function loadDict(lang) {
    return fetch(baseUrl + 'locales/' + lang + '.json').then(function (res) {
      if (!res.ok) throw new Error('No se ha podido cargar el idioma ' + lang);
      return res.json();
    });
  }

  function reveal() {
    document.documentElement.style.visibility = '';
  }

  function setLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) lang = DEFAULT_LANG;
    return loadDict(lang)
      .catch(function () { return lang === DEFAULT_LANG ? {} : loadDict(DEFAULT_LANG); })
      .then(function (loaded) {
        dict = loaded;
        currentLang = lang;
        try { global.localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* no disponible */ }
        document.documentElement.setAttribute('lang', lang);
        applyTranslations(document);
        document.querySelectorAll('[data-lang-select]').forEach(function (sel) { sel.value = lang; });
        document.dispatchEvent(new CustomEvent('skrat:langchange', { detail: { lang: lang, dict: dict } }));
        reveal();
      });
  }

  function getLang() { return currentLang || DEFAULT_LANG; }
  function getDict() { return dict; }

  function wireLangSelectors() {
    document.querySelectorAll('[data-lang-select]').forEach(function (sel) {
      sel.value = getLang();
      sel.addEventListener('change', function () { setLang(sel.value); });
    });
  }

  var ready = setLang(detectLang()).then(wireLangSelectors);

  global.SkratI18n = {
    SUPPORTED: SUPPORTED,
    DEFAULT_LANG: DEFAULT_LANG,
    ready: ready,
    t: t,
    setLang: setLang,
    getLang: getLang,
    getDict: getDict,
    applyTranslations: applyTranslations,
  };
})(window);
