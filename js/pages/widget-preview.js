/**
 * Vista previa del chat dentro de app/widget. Usa el MISMO widget.js que se
 * instala en las webs, en modo preview: no crea conversaciones ni llama a la
 * API. La configuración llega por postMessage solo desde este origen.
 */
(function () {
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin || e.source !== window.parent || !e.data || e.data.type !== 'skrat-widget-config') return;
    window.SkratConnectWidget.mount({ widgetKey: 'preview', preview: true, config: e.data.config, lang: e.data.lang, open: e.data.open, transport: { request: function () { return Promise.reject({ status: 0 }); }, eventSource: function () { return {}; } } });
  });
  window.parent.postMessage({ type: 'skrat-widget-ready' }, window.location.origin);
})();
