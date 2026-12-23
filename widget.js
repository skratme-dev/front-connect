/*!
 * skrat.me connect — Chat web incrustable. Un solo archivo, sin dependencias.
 *
 *   <script src="https://connect.skrat.me/widget.js" data-widget-key="wk_…" async></script>
 *
 * - Todo vive en un Shadow DOM: ni hereda ni ensucia los estilos de la página.
 * - Solo habla con /public/connect/**. La clave del widget es pública; la
 *   seguridad la ponen el backend (dominios permitidos, límites de uso) y el
 *   token opaco del visitante. Aquí no hay secretos.
 * - El texto que llega del servidor se escribe con textContent, nunca como HTML.
 *
 * Atributos: data-widget-key (obligatorio), data-lang (es|en|bg), data-open.
 * API: window.SkratConnectWidget.{ mount(options), open(), close(), destroy() }.
 */
(function () {
  'use strict';
  if (window.SkratConnectWidget) return;
  var script = document.currentScript;
  var local = script && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(script.src);
  var API = local ? 'http://localhost:8080/v1' : 'https://api.skrat.me/v1';
  var MAX_TEXT = 1000;
  var BACKOFF = [1000, 2000, 5000, 10000, 30000];

  var TEXT = {
    es: { open: 'Abrir chat', close: 'Cerrar chat', placeholder: 'Escribe tu mensaje', send: 'Enviar', online: 'El equipo está disponible', today: 'Hoy: {hours}', closed: 'Hoy cerrado', ai: 'Te responde un asistente de IA. Puedes pedir hablar con una persona.', you: 'Tú', book: 'Reservar', menu: 'Ver carta', human: 'Hablar con una persona', humanAsked: 'Hemos avisado al equipo. Te responderán aquí.', humanDone: 'Persona solicitada', privacy: 'Acepto que se traten mis datos para responder a mi consulta.', privacyLink: 'Privacidad', privacyNeeded: 'Marca la casilla para poder escribirnos.', failed: 'No se ha enviado.', retry: 'Reintentar', offline: 'Sin conexión. Reintentando…', unavailable: 'El chat no está disponible ahora mismo.', ended: 'Esta conversación ha terminado.', restart: 'Empezar otra', verify: 'Identificarme', verifyText: 'Escribe tu email o teléfono y te enviamos un código. Así podemos ver tus reservas.', contact: 'Email o teléfono', sendCode: 'Enviar código', code: 'Código', confirm: 'Confirmar', codeSent: 'Escribe el código que te hemos enviado.', badCode: 'El código no es correcto.', badContact: 'Revisa el email o el teléfono.', verified: 'Identidad confirmada.', cancel: 'Cancelar', tooMany: 'Demasiados intentos. Prueba más tarde.', suggestions: 'Preguntas frecuentes', newTab: 'se abre en otra pestaña', messages: 'Mensajes', team: 'Equipo' },
    en: { open: 'Open chat', close: 'Close chat', placeholder: 'Write your message', send: 'Send', online: 'The team is available', today: 'Today: {hours}', closed: 'Closed today', ai: 'An AI assistant replies here. You can ask to talk to a person.', you: 'You', book: 'Book', menu: 'See menu', human: 'Talk to a person', humanAsked: 'We have told the team. They will reply here.', humanDone: 'Person requested', privacy: 'I agree to my data being used to answer my question.', privacyLink: 'Privacy', privacyNeeded: 'Tick the box so you can write to us.', failed: 'Not sent.', retry: 'Try again', offline: 'No connection. Trying again…', unavailable: 'Chat is not available right now.', ended: 'This conversation has ended.', restart: 'Start another', verify: 'Identify myself', verifyText: 'Enter your email or phone and we will send you a code. Then we can see your bookings.', contact: 'Email or phone', sendCode: 'Send code', code: 'Code', confirm: 'Confirm', codeSent: 'Enter the code we sent you.', badCode: 'That code is not right.', badContact: 'Check the email or phone.', verified: 'Identity confirmed.', cancel: 'Cancel', tooMany: 'Too many attempts. Try again later.', suggestions: 'Common questions', newTab: 'opens in a new tab', messages: 'Messages', team: 'Team' },
    bg: { open: 'Отвори чата', close: 'Затвори чата', placeholder: 'Напишете съобщение', send: 'Изпрати', online: 'Екипът е на линия', today: 'Днес: {hours}', closed: 'Днес е затворено', ai: 'Отговаря ИИ асистент. Можете да поискате разговор с човек.', you: 'Вие', book: 'Резервация', menu: 'Меню', human: 'Разговор с човек', humanAsked: 'Уведомихме екипа. Ще ви отговорят тук.', humanDone: 'Поискан е човек', privacy: 'Съгласен съм данните ми да се използват, за да ми отговорите.', privacyLink: 'Поверителност', privacyNeeded: 'Отбележете полето, за да ни пишете.', failed: 'Не е изпратено.', retry: 'Опитай пак', offline: 'Няма връзка. Нов опит…', unavailable: 'Чатът не е достъпен в момента.', ended: 'Този разговор приключи.', restart: 'Нов разговор', verify: 'Потвърди кой съм', verifyText: 'Въведете имейл или телефон и ще ви изпратим код. Така ще видим резервациите ви.', contact: 'Имейл или телефон', sendCode: 'Изпрати код', code: 'Код', confirm: 'Потвърди', codeSent: 'Въведете кода, който ви изпратихме.', badCode: 'Кодът не е верен.', badContact: 'Проверете имейла или телефона.', verified: 'Самоличността е потвърдена.', cancel: 'Отказ', tooMany: 'Твърде много опити. Опитайте по-късно.', suggestions: 'Чести въпроси', newTab: 'отваря се в нов раздел', messages: 'Съобщения', team: 'Екип' },
  };
  var ICON = {
    chat: '<path d="M4 4h16v12H8l-4 4z"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', send: '<path d="M4 12l16-8-6 16-3-7z"/>',
  };
  var CSS = ':host{all:initial}*{box-sizing:border-box;margin:0}.r{position:fixed;bottom:20px;z-index:2147483000;font:400 15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#181d1a}.r.right{right:20px}.r.left{left:20px}button,input,textarea{font:inherit;color:inherit}button{cursor:pointer}svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round;stroke-linecap:round;display:block}[hidden]{display:none!important}'
    + '.l{width:58px;height:58px;border:0;border-radius:50%;background:var(--p);color:var(--t);display:grid;place-items:center;box-shadow:0 6px 20px rgba(0,0,0,.25);position:relative}.right .l{margin-left:auto}.b{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;border-radius:10px;background:#ba1a1a;color:#fff;font-size:12px;line-height:20px;font-weight:700;padding:0 5px}'
    + ':focus-visible{outline:3px solid #1d4ed8;outline-offset:2px}.w{width:min(380px,calc(100vw - 40px));height:min(620px,calc(100vh - 110px));background:#fff;border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;margin-bottom:12px}'
    + '.h{background:var(--p);color:var(--t);padding:14px 16px;display:flex;align-items:center;gap:12px}.h img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#fff}.h div{flex:1;min-width:0}.h h2{font-size:16px;line-height:1.3;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.h p{font-size:13px;opacity:.92}.h button{background:none;border:0;color:inherit;width:44px;height:44px;display:grid;place-items:center;border-radius:10px}'
    + '.s{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:#f5f7f5}.m{max-width:84%;padding:9px 13px;border-radius:16px 16px 16px 4px;background:#fff;border:1px solid #e1e6e2;align-self:flex-start;overflow-wrap:anywhere;white-space:pre-wrap}.m.me{align-self:flex-end;background:var(--p);color:var(--t);border-color:transparent;border-radius:16px 16px 4px 16px}.m small{display:block;font-size:12px;font-weight:600;opacity:.75}.m.pending{opacity:.65}.n{align-self:center;text-align:center;font-size:13px;color:#4a554e;max-width:92%}.e{align-self:flex-end;font-size:13px;color:#ba1a1a}.k{background:none;border:0;padding:4px;color:#1d4ed8;text-decoration:underline;font-weight:600}'
    + '.c{display:flex;flex-wrap:wrap;gap:8px}.c button,.c a{border:1px solid #b9c4bd;background:#fff;color:#181d1a;border-radius:18px;padding:8px 13px;font-size:14px;text-decoration:none;text-align:left;min-height:38px}.c button:hover,.c a:hover{border-color:var(--p)}.d{width:7px;height:7px;border-radius:50%;background:#7b8780;display:inline-block;margin-right:4px;animation:b 1.2s infinite}.d+.d{animation-delay:.2s}.d+.d+.d{animation-delay:.4s}@keyframes b{50%{opacity:.25}}'
    + '.f{border-top:1px solid #e1e6e2;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:#fff}.i{display:flex;gap:8px;align-items:flex-end}.i textarea,.v input{flex:1;width:100%;border:1px solid #aab5ae;border-radius:12px;padding:10px 12px;resize:none;min-height:44px;max-height:120px;background:#fff;font-size:16px}.go{width:44px;height:44px;flex:none;border:0;border-radius:12px;background:var(--p);color:var(--t);display:grid;place-items:center}.go:disabled{opacity:.5}.a{display:flex;gap:8px;font-size:13px;line-height:1.4}.a input{width:20px;height:20px;flex:none;accent-color:var(--p)}.a a{color:#1d4ed8}.x{color:#ba1a1a;font-size:13px}.u{display:flex;justify-content:space-between;gap:8px}.v{display:flex;flex-direction:column;gap:8px;font-size:14px}.y{border:0;background:var(--p);color:var(--t);border-radius:12px;padding:11px 14px;font-weight:600;min-height:44px}'
    + '@media(max-width:480px){.r.on{inset:0;bottom:0}.r.on .w{width:100vw;height:100vh;height:100dvh;border-radius:0;margin:0}.r.on .l{display:none}}@media(prefers-reduced-motion:reduce){.d{animation:none}}';

  function httpTransport(base) {
    return {
      request: function (method, path, o) {
        var headers = Object.assign({ Accept: 'application/json' }, o.headers); if (o.body) headers['Content-Type'] = 'application/json';
        return fetch(base + path, { method: method, headers: headers, body: o.body ? JSON.stringify(o.body) : undefined, credentials: 'omit' }).then(function (r) {
          return r.text().then(function (x) { var b = null; try { b = x ? JSON.parse(x) : null; } catch (e) { /* no es JSON */ } if (!r.ok) throw { status: r.status, code: (b && b.code) || 'INTERNAL' }; return b; });
        });
      },
      eventSource: function (path) { return new EventSource(base + path); },
    };
  }
  var uid = function () { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(16) + '-' + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2); };
  var hex = function (v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; };
  var web = function (u) { return /^https:\/\//i.test(u || '') ? u : null; };
  function h(tag, props, kids) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { var v = props[k]; if (v == null || v === false) return; if (k === 'text') el.textContent = v; else if (k === 'class') el.className = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v); });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); }); return el;
  }
  function svg(name) { var s = h('span', { 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24">' + ICON[name] + '</svg>'; return s; }

  function Widget(o) {
    var self = this; var key = o.widgetKey; var net = o.transport || window.SkratConnectWidgetTransport || httpTransport(API); var STORE = 'skrat_connect_visitor_' + key;
    var cfg = null; var lang = 'es'; var T = TEXT.es; var isOpen = false; var dead = false; var token = null; var state = null; var messages = []; var unread = 0; var notice = null; var waiting = false; var verify = null; var privacyError = false;
    var es = null; var cursor = null; var attempt = 0; var timer = null; var waitTimer = null; var online = true; var draft = ''; var accepted = false; var startKey = null; var last = null;
    try { token = o.preview ? null : localStorage.getItem(STORE); } catch (e) { /* sin almacenamiento */ }
    var host = h('div', { 'data-skrat-connect': '' }); var root = host.attachShadow({ mode: 'open' }); root.appendChild(h('style', { text: CSS })); var box = h('div', { class: 'r' }); root.appendChild(box); (o.container || document.body).appendChild(host);
    var saveToken = function (v) { token = v; try { if (o.preview) return; if (v) localStorage.setItem(STORE, v); else localStorage.removeItem(STORE); } catch (e) { /* solo esta visita */ } };
    var call = function (method, path, body, idem) { var hd = { 'Accept-Language': lang }; if (token) hd['X-Visitor-Token'] = token; if (idem) hd['Idempotency-Key'] = idem; return net.request(method, path, { headers: hd, body: body }); };

    // ---------- Mensajes ----------
    function put(m) { var i = messages.findIndex(function (x) { return x.id === m.id || (m.clientMessageId && x.clientMessageId === m.clientMessageId); }); if (i >= 0) { messages[i] = m; return false; } messages.push(m); messages.sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; }); return true; }
    function setWaiting(v) { clearTimeout(waitTimer); waiting = v; if (v) waitTimer = setTimeout(function () { waiting = false; paint(); }, 20000); }
    function sync() { return Promise.all([call('GET', '/public/connect/conversation'), call('GET', '/public/connect/conversation/messages')]).then(function (r) { state = r[0]; r[1].items.forEach(put); online = true; paint(); }); }
    function reset() { stopStream(); saveToken(null); state = null; messages = []; notice = null; verify = null; startKey = null; cursor = null; setWaiting(false); }

    // ---------- Tiempo real: ticket de un solo uso, reanudación y foto completa en cada apertura ----------
    function stopStream() { clearTimeout(timer); if (es) { es.close(); es = null; } }
    function retry() { stopStream(); if (dead || !token) return; online = false; paint(); timer = setTimeout(stream, BACKOFF[Math.min(attempt++, BACKOFF.length - 1)] * (0.75 + Math.random() / 2)); }
    function stream() {
      stopStream(); if (dead || !token) return;
      call('POST', '/public/connect/conversation/events/ticket').then(function (t) {
        if (dead || !token) return; var src = net.eventSource('/public/connect/events?ticket=' + encodeURIComponent(t.ticket) + (cursor ? '&lastEventId=' + encodeURIComponent(cursor) : '')); es = src;
        src.onopen = function () { if (es === src) { sync().then(function () { attempt = 0; }).catch(function () { if (es === src) retry(); }); } }; src.onerror = function () { if (es === src) retry(); };
        var on = function (type, fn) { src.addEventListener(type, function (ev) { if (es !== src) return; if (ev.lastEventId) cursor = ev.lastEventId; try { fn(JSON.parse(ev.data).data); } catch (e) { /* evento ilegible */ } }); };
        on('connect.public.message_created', function (d) { if (put(d.message) && d.message.from !== 'VISITOR') { setWaiting(false); if (!isOpen) unread += 1; } paint(); });
        on('connect.public.conversation_updated', function (d) { state = d; paint(); });
        src.addEventListener('stream.resync_required', function () { cursor = null; sync().catch(retry); });
      }).catch(function (e) { if (e && e.status === 401) { reset(); paint(); } else retry(); });
    }

    // ---------- Acciones ----------
    function start() {
      if (token) return Promise.resolve(); startKey = startKey || uid();
      return call('POST', '/public/connect/widgets/' + encodeURIComponent(key) + '/conversations', { language: lang, privacyAccepted: true, pageUrl: location.origin + location.pathname }, startKey).then(function (r) { saveToken(r.visitorToken); state = r.conversation; stream(); });
    }
    function needPrivacy() { if (token || accepted || o.preview) return false; privacyError = true; paint(); var c = root.querySelector('.a input'); if (c) c.focus(); return true; }
    function send(text, again) {
      text = String(text || '').trim().slice(0, MAX_TEXT); if (!text || needPrivacy()) return;
      var m = again || { id: 'tmp_' + uid(), from: 'VISITOR', text: text, attachments: [], clientMessageId: uid(), createdAt: new Date().toISOString() }; m.failed = false; m.pending = true; if (!again) { draft = ''; put(m); } setWaiting(cfg.aiActive && !(state && state.humanRequested)); paint(); focusInput();
      if (o.preview) { m.pending = false; setWaiting(false); paint(); return; }
      start().then(function () { return call('POST', '/public/connect/conversation/messages', { text: text, clientMessageId: m.clientMessageId }, m.clientMessageId); }).then(function (r) { put(r); paint(); }).catch(function (e) { setWaiting(false); if (e && e.status === 401) reset(); m.pending = false; m.failed = true; put(m); if (e && e.status === 429) notice = T.tooMany; paint(); });
    }
    function human() { if (needPrivacy()) return; if (o.preview) { notice = T.humanAsked; paint(); return; } start().then(function () { return call('POST', '/public/connect/conversation/handoff'); }).then(function (r) { state = r; notice = T.humanAsked; setWaiting(false); paint(); }).catch(function () { notice = T.failed; paint(); }); }
    function requestCode(value) { verify.error = null; verify.busy = true; paint(); call('POST', '/public/connect/conversation/verification', { value: value }).then(function () { verify = { step: 'code', value: value }; paint(); focusInput(); }).catch(function (e) { verify.busy = false; verify.error = e && e.status === 429 ? T.tooMany : T.badContact; paint(); }); }
    function confirmCode(code) { verify.error = null; verify.busy = true; paint(); call('POST', '/public/connect/conversation/verification/confirm', { code: code }).then(function (r) { if (r.verified) { verify = null; notice = T.verified; } else { verify.busy = false; verify.error = T.badCode; } paint(); }).catch(function (e) { verify.busy = false; verify.error = e && e.status === 429 ? T.tooMany : T.badCode; paint(); }); }

    // ---------- Pintado ----------
    function focusInput() { var i = root.querySelector('.f textarea, .v input'); if (i) i.focus(); }
    function hours() { var a = cfg.availability; if (!cfg.showHours || !a) return ''; return a.teamOnline && a.today.length ? T.today.replace('{hours}', a.today.map(function (r) { return r.from + '–' + r.to; }).join(', ')) : T.closed; }
    function header() { var img = web(cfg.logoUrl) || web(cfg.avatarUrl); return h('div', { class: 'h' }, [img && h('img', { src: img, alt: '' }), h('div', {}, [h('h2', { id: 'ttl', text: cfg.title }), h('p', { text: hours() || (cfg.availability && cfg.availability.teamOnline ? T.online : '') })]), h('button', { type: 'button', 'aria-label': T.close, onclick: function () { self.close(); } }, [svg('close')])]); }
    function bubble(m) {
      var mine = m.from === 'VISITOR'; var el = h('div', { class: 'm' + (mine ? ' me' : '') + (m.pending ? ' pending' : '') }, [h('small', { text: mine ? T.you : m.authorName || (m.from === 'ASSISTANT' ? cfg.assistantName : T.team) }), h('span', { text: m.text || (m.attachments[0] || {}).fileName || '' })]);
      return m.failed ? [el, h('div', { class: 'e' }, [h('span', { text: T.failed }), h('button', { type: 'button', class: 'k', text: T.retry, onclick: function () { send(m.text, m); } })])] : [el];
    }
    function starters() {
      var q = (cfg.suggestedQuestions || []).slice(0, 5); var a = (cfg.quickActions || []).map(function (x) { if (x === 'HUMAN') return null; var u = web((cfg.actionUrls || {})[x]); return u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: x === 'BOOK' ? T.book : T.menu, 'aria-label': (x === 'BOOK' ? T.book : T.menu) + ' (' + T.newTab + ')' }) : null; }).filter(Boolean);
      return [a.length ? h('div', { class: 'c' }, a) : null, !messages.length && q.length ? h('div', { class: 'c', role: 'group', 'aria-label': T.suggestions }, q.map(function (x) { return h('button', { type: 'button', text: x, onclick: function () { send(x); } }); })) : null].filter(Boolean);
    }
    function footer() {
      if (state && state.status === 'CLOSED') return h('div', { class: 'f' }, [h('p', { class: 'n', text: T.ended }), h('button', { type: 'button', class: 'y', text: T.restart, onclick: function () { reset(); paint(); focusInput(); } })]);
      if (verify) { var code = verify.step === 'code'; var input = h('input', { type: 'text', inputmode: code ? 'numeric' : 'email', autocomplete: code ? 'one-time-code' : 'email', maxlength: code ? 8 : 120, 'aria-label': code ? T.code : T.contact, placeholder: code ? T.code : T.contact }); return h('form', { class: 'f v', novalidate: true, onsubmit: function (e) { e.preventDefault(); var v = input.value.trim(); if (v) (code ? confirmCode : requestCode)(v); } }, [h('p', { text: code ? T.codeSent : T.verifyText }), input, verify.error && h('p', { class: 'x', role: 'alert', text: verify.error }), h('button', { type: 'submit', class: 'y', disabled: verify.busy, text: code ? T.confirm : T.sendCode }), h('button', { type: 'button', class: 'k', text: T.cancel, onclick: function () { verify = null; paint(); focusInput(); } })]); }
      var ta = h('textarea', { rows: 1, maxlength: MAX_TEXT, 'aria-label': T.placeholder, placeholder: T.placeholder }); ta.value = draft; var submit = function () { send(ta.value); };
      ta.addEventListener('input', function () { draft = ta.value; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }); ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
      var kids = [];
      if (!token) { var chk = h('input', { type: 'checkbox', id: 'pv', onchange: function () { accepted = chk.checked; privacyError = false; var x = root.querySelector('.f .x'); if (x) x.remove(); } }); chk.checked = accepted; var pu = web(cfg.privacyUrl); kids.push(h('div', { class: 'a' }, [chk, h('span', {}, [h('label', { for: 'pv', text: T.privacy + ' ' }), pu && h('a', { href: pu, target: '_blank', rel: 'noopener noreferrer', text: T.privacyLink })])])); if (privacyError) kids.push(h('p', { class: 'x', role: 'alert', text: T.privacyNeeded })); }
      kids.push(h('div', { class: 'i' }, [ta, h('button', { type: 'button', class: 'go', 'aria-label': T.send, onclick: submit }, [svg('send')])]));
      var links = []; if (cfg.allowHandoff && (cfg.quickActions || []).indexOf('HUMAN') >= 0) links.push(state && state.humanRequested ? h('span', { class: 'n', text: T.humanDone }) : h('button', { type: 'button', class: 'k', text: T.human, onclick: human })); if (token) links.push(h('button', { type: 'button', class: 'k', text: T.verify, onclick: function () { verify = { step: 'contact' }; notice = null; paint(); focusInput(); } })); if (links.length) kids.push(h('div', { class: 'u' }, links));
      return h('div', { class: 'f' }, kids);
    }
    /** Solo se rehace el pie cuando cambia su forma: así no se pierde lo que se está escribiendo. */
    function paint() {
      if (dead || !cfg) return; box.className = 'r ' + (cfg.position === 'LEFT' ? 'left' : 'right') + (isOpen ? ' on' : ''); box.style.setProperty('--p', hex(cfg.primaryColor, '#005D42')); box.style.setProperty('--t', hex(cfg.textColor, '#FFFFFF'));
      var shape = JSON.stringify([isOpen, !!token, state && state.status, state && state.humanRequested, verify, privacyError]);
      if (!isOpen || shape !== last) {
        var typing = root.activeElement && root.activeElement.matches('.f textarea'); box.textContent = '';
        if (isOpen) box.appendChild(h('div', { class: 'w', role: 'dialog', 'aria-labelledby': 'ttl', onkeydown: function (e) { if (e.key === 'Escape') { e.stopPropagation(); self.close(); } } }, [header(), h('div', { class: 's', tabindex: 0, role: 'log', 'aria-live': 'polite', 'aria-label': T.messages }), footer()]));
        box.appendChild(h('button', { type: 'button', class: 'l', 'aria-label': isOpen ? T.close : T.open, 'aria-expanded': String(isOpen), onclick: function () { if (isOpen) self.close(); else self.open(); } }, [svg(isOpen ? 'close' : 'chat'), unread && !isOpen ? h('span', { class: 'b', text: unread > 9 ? '9+' : String(unread) }) : null])); if (typing) focusInput(); last = shape;
      }
      var field = root.querySelector('.f textarea'); if (field && field.value !== draft) { field.value = draft; field.style.height = 'auto'; }
      var s = root.querySelector('.s'); if (!s) return; s.textContent = ''; var add = function (x) { s.appendChild(x); };
      if (cfg.discloseAi && cfg.aiActive) add(h('p', { class: 'n', text: T.ai })); var g = (cfg.greeting || {})[lang] || (cfg.greeting || {})[cfg.defaultLanguage]; if (g) add(h('div', { class: 'm' }, [h('span', { text: g })])); starters().forEach(add); messages.forEach(function (m) { bubble(m).forEach(add); });
      if (waiting) add(h('div', { class: 'm', 'aria-hidden': 'true' }, [h('i', { class: 'd' }), h('i', { class: 'd' }), h('i', { class: 'd' })])); if (notice) add(h('p', { class: 'n', text: notice })); if (!online && token) add(h('p', { class: 'n', text: T.offline })); s.scrollTop = s.scrollHeight;
    }
    self.open = function () { if (!cfg) return; isOpen = true; unread = 0; paint(); focusInput(); }; self.close = function () { isOpen = false; paint(); var b = root.querySelector('.l'); if (b) b.focus(); };
    self.destroy = function () { dead = true; stopStream(); clearTimeout(waitTimer); window.removeEventListener('online', wake); host.remove(); };
    var wake = function () { if (token && !online) { attempt = 0; stream(); } }; window.addEventListener('online', wake);
    function ready(c) {
      if (dead) return; cfg = c; var wanted = [o.lang, (document.documentElement.lang || '').slice(0, 2), (navigator.language || '').slice(0, 2), c.defaultLanguage]; lang = wanted.filter(function (l) { return TEXT[l] && (l === o.lang || !c.greeting || c.greeting[l]); })[0] || 'es'; T = TEXT[lang]; host.setAttribute('lang', lang); if (o.open) isOpen = true; paint(); if (token) stream();
    }
    if (o.config) ready(o.config); else net.request('GET', '/public/connect/widgets/' + encodeURIComponent(key), { headers: {} }).then(ready).catch(function (e) { console.warn('[skrat connect] ' + T.unavailable, e && e.code); host.remove(); });
  }

  var current = null;
  window.SkratConnectWidget = {
    mount: function (o) { if (current) current.destroy(); current = new Widget(o || {}); return current; },
    open: function () { if (current) current.open(); }, close: function () { if (current) current.close(); }, destroy: function () { if (current) { current.destroy(); current = null; } },
  };
  var k = script && script.getAttribute('data-widget-key');
  if (k) { var go = function () { window.SkratConnectWidget.mount({ widgetKey: k, lang: script.getAttribute('data-lang'), open: script.hasAttribute('data-open') }); }; if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); }
})();
