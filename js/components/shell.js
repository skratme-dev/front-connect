/**
 * Shell del panel: sidebar, topbar, cajón móvil y pestañas inferiores.
 * Mismo marcado y clases que el shell de los demás módulos (css/app.css).
 */
import { t, esc, icon } from '../core/boot.js';

export const NAV = [
  { area: 'general', items: [{ key: 'dashboard', href: 'dashboard', icon: 'space_dashboard' }, { key: 'conversations', href: 'conversations', icon: 'forum', badge: 'conversations' }] },
  { area: 'ai', items: [{ key: 'assistant', href: 'assistant', icon: 'auto_awesome' }, { key: 'knowledge', href: 'knowledge', icon: 'menu_book' }] },
  { area: 'connections', items: [{ key: 'channels', href: 'channels', icon: 'hub' }, { key: 'integrations', href: 'integrations', icon: 'apps' }] },
  { area: 'outreach', items: [{ key: 'campaigns', href: 'campaigns', icon: 'campaign' }, { key: 'stats', href: 'stats', icon: 'bar_chart' }] },
  { area: 'settings', items: [{ key: 'settings', href: 'settings', icon: 'settings' }, { key: 'plans', href: 'plans', icon: 'workspace_premium' }] },
];
const allItems = () => NAV.flatMap((g) => g.items);
const tabs = () => ['dashboard', 'conversations', 'knowledge', 'channels', 'stats'].map((k) => allItems().find((i) => i.key === k));

function navLink(item, active, withIcon = true) {
  const label = `<span data-i18n="shell.nav.${item.key}">${esc(t('shell.nav.' + item.key))}</span>`;
  const ic = withIcon ? icon(item.icon, 'icon-md') : '';
  const isActive = item.key === active;
  return `<a href="${item.href}"${isActive ? ' class="active" aria-current="page"' : ''}>${ic}${label}${item.badge ? `<span class="nav-badge" data-nav-badge="${item.badge}" hidden></span>` : ''}</a>`;
}

function navGroups(active, withIcon) {
  return NAV.map((g) => {
    const head = g.area === 'general' ? '' : `<p class="nav-area area-${g.area}"><span data-i18n="shell.area.${g.area}">${esc(t('shell.area.' + g.area))}</span></p>`;
    return `<div class="nav-group">${head}${g.items.map((i) => navLink(i, active, withIcon)).join('')}</div>`;
  }).join('');
}

/**
 * @param {{ active: string, titleKey: string, actions?: string, area?: string }} o
 */
export function renderShell({ active, titleKey, actions = '' }) {
  const main = document.querySelector('main.app-content');
  const area = (NAV.find((g) => g.items.some((i) => i.key === active)) || {}).area || 'general';
  const shell = document.createElement('div');
  shell.className = 'app-shell';
  shell.dataset.area = area;
  shell.innerHTML = `
    <a class="skip-link" href="#main" data-i18n="shell.skip">${esc(t('shell.skip'))}</a>
    <aside class="sidebar">
      <div class="sidebar-top">
        <a href="https://www.skrat.me/app/dashboard" class="sidebar-brand">
          <div class="logo-mark"><img src="../img/brand/mark.png" alt=""></div>
          <img src="../img/brand/wordmark.png" alt="skrat.me" class="logo-wordmark">
          <span class="product-tag">connect</span>
        </a>
        <div data-slot="org"></div>
        <nav class="sidebar-nav" aria-label="${esc(t('shell.mainNav'))}">
          ${navGroups(active, true)}
          <div class="nav-group"><a href="https://account.skrat.me/" data-account-link=""><span class="material-symbols-outlined icon-md" aria-hidden="true">person</span><span data-i18n="shell.nav.account">${esc(t('shell.nav.account'))}</span></a></div>
        </nav>
      </div>
      <div class="sidebar-bottom">
        <div class="usage-card" data-slot="usage" hidden>
          <div class="usage-card-top"><span class="text-muted" data-i18n="shell.usageLabel">${esc(t('shell.usageLabel'))}</span><span data-usage-count class="tabular">—</span></div>
          <div class="usage-track"><div class="usage-fill" data-usage-fill style="width:0%;"></div></div>
        </div>
        <div class="sidebar-user">
          <div class="avatar" data-user-avatar>··</div>
          <div class="flex flex-col min-w-0">
            <span class="sidebar-user-name truncate" data-user-name>…</span>
            <span class="sidebar-user-email truncate" data-user-email></span>
          </div>
        </div>
      </div>
    </aside>
    <div class="app-main">
      <header class="app-topbar">
        <div class="flex items-center gap-3 min-w-0">
          <button type="button" id="drawer-btn" class="btn btn-icon drawer-btn" aria-label="${esc(t('shell.openNav'))}" aria-controls="mobile-drawer" aria-expanded="false"><span class="material-symbols-outlined icon-lg" aria-hidden="true">menu</span></button>
          <div class="min-w-0">
            <p class="topbar-area area-${area}" data-i18n="shell.area.${area}">${esc(t('shell.area.' + area))}</p>
            <h1 class="h-headline-sm truncate" data-i18n="${titleKey}">${esc(t(titleKey))}</h1>
          </div>
        </div>
        <div class="topbar-actions">
          <div data-slot="connection"></div>
          <div data-slot="establishment"></div>
          ${actions}
          <a href="https://account.skrat.me/" data-account-link="" class="avatar topbar-avatar" aria-label="${esc(t('shell.nav.account'))}" data-user-avatar>··</a>
        </div>
      </header>
      <nav id="mobile-drawer" class="mobile-drawer" hidden aria-label="${esc(t('shell.mainNav'))}">
        <div data-slot="org-mobile"></div>
        ${navGroups(active, false)}
        <a href="https://account.skrat.me/" data-account-link="" data-i18n="shell.nav.account">${esc(t('shell.nav.account'))}</a>
      </nav>
    </div>
    <nav class="bottom-tabs" aria-label="${esc(t('shell.tabsNav'))}">
      ${tabs().map((n) => navLink(n, active)).join('')}
    </nav>`;
  main.id = 'main';
  main.tabIndex = -1;
  main.parentNode.insertBefore(shell, main);
  shell.querySelector('.app-main').appendChild(main);
  shell.querySelectorAll('[data-account-link]').forEach((el) => {
    el.setAttribute('href', window.SkratUI.accountUrl(el.getAttribute('data-account-link'), el.getAttribute('data-account-next') !== '0'));
  });
  const drawerBtn = shell.querySelector('#drawer-btn');
  drawerBtn.addEventListener('click', () => drawerBtn.setAttribute('aria-expanded', String(shell.querySelector('#mobile-drawer').hidden)));

  return {
    root: shell,
    slot: (name) => shell.querySelector(`[data-slot="${name}"]`),
    setBadge(name, count) {
      document.querySelectorAll(`[data-nav-badge="${name}"]`).forEach((el) => {
        el.hidden = !count;
        el.textContent = count > 99 ? '99+' : String(count);
        el.setAttribute('aria-label', t('shell.badgeAria', { count }));
      });
    },
  };
}
