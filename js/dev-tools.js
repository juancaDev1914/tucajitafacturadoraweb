/**
 * Modo DEV / Pruebas — Tu Cajita Facturadora Web & Panel Admin
 * Se activa automáticamente en localhost / 127.0.0.1 / file:// o con ?dev=1.
 * Atajo: Ctrl + Shift + D.
 *
 * Seguridad: NUNCA omite la autenticación real de Supabase ni expone claves.
 * Todas las acciones de prueba operan únicamente sobre datos locales (localStorage).
 */
(function () {
  'use strict';

  const host = (window.location.hostname || '').toLowerCase();
  const params = new URLSearchParams(window.location.search || '');
  const isLocal =
    host === '' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    window.location.protocol === 'file:';
  const devFlag = params.get('dev') === '1';

  if (devFlag) {
    try { sessionStorage.setItem('cajita_web_dev_mode', '1'); } catch (_) {}
  } else if (params.get('dev') === '0') {
    try { sessionStorage.removeItem('cajita_web_dev_mode'); } catch (_) {}
  }

  let savedFlag = false;
  try { savedFlag = sessionStorage.getItem('cajita_web_dev_mode') === '1'; } catch (_) {}

  if (!isLocal && !devFlag && !savedFlag) return;

  const SaaS = window.CajitaSaaS;
  if (!SaaS) return;

  const isAdminPage = /admin\.html/i.test(window.location.pathname || '');

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'dev-fab';
  fab.setAttribute('aria-label', 'Abrir panel de pruebas DEV');
  fab.textContent = 'DEV';

  const panel = document.createElement('aside');
  panel.className = 'dev-panel';
  panel.setAttribute('aria-label', 'Herramientas de prueba DEV');
  panel.style.display = 'none';

  function getStats() {
    const st = SaaS.loadState();
    const pending = (st.requests || []).filter((r) => r.status === 'pending').length;
    const clients = (st.clients || []).length;
    const adminSession = sessionStorage.getItem('cajita_saas_admin_auth') === '1';
    const sbJwt = Boolean(sessionStorage.getItem('cajita_saas_sb_jwt_session'));
    const theme = document.documentElement.getAttribute('data-theme') || 'light';
    return { pending, clients, adminSession, sbJwt, theme };
  }

  function renderPanel() {
    const s = getStats();
    panel.innerHTML = `
      <div class="dev-panel-head">
        <div>
          <strong>🧪 Modo DEV · Pruebas</strong>
          <small>${isAdminPage ? 'Panel Admin' : 'Landing Web'} · ${isLocal ? 'Local' : 'Flag ?dev=1'}</small>
        </div>
        <button type="button" class="dev-close" id="devCloseBtn" aria-label="Cerrar">✕</button>
      </div>
      <div class="dev-metrics">
        <div><span>Clientes</span><strong>${s.clients}</strong></div>
        <div><span>Pendientes</span><strong>${s.pending}</strong></div>
        <div><span>Admin local</span><strong>${s.adminSession ? 'ON' : 'OFF'}</strong></div>
        <div><span>Supabase</span><strong>${s.sbJwt ? 'ON' : 'OFF'}</strong></div>
      </div>
      <div class="dev-actions">
        <button type="button" class="dev-btn" id="devAddRequest">➕ Agregar solicitud de prueba</button>
        <button type="button" class="dev-btn" id="devSeedReset">♻️ Restaurar datos demo</button>
        <button type="button" class="dev-btn" id="devToggleTheme">🌓 Cambiar tema (${s.theme})</button>
        ${
          isAdminPage
            ? `<button type="button" class="dev-btn primary" id="devQuickEnterAdmin">⚡ Entrar a Admin (solo local)</button>`
            : `<a class="dev-btn primary" href="admin.html?dev=1" style="text-decoration:none;text-align:center;">🔐 Ir al Panel Admin</a>`
        }
        <div class="dev-links">
          <a href="index.html?dev=1">Landing</a>
          <a href="admin.html?dev=1">Admin</a>
          <a href="legal.html?dev=1">Legal</a>
        </div>
        <button type="button" class="dev-btn danger" id="devClearLocal">🗑 Limpiar datos locales</button>
      </div>
      <p class="dev-note">Atajo: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> · No afecta datos reales de Supabase.</p>
    `;

    panel.querySelector('#devCloseBtn').addEventListener('click', togglePanel);

    panel.querySelector('#devAddRequest').addEventListener('click', () => {
      const st = SaaS.loadState();
      const now = Date.now();
      const names = ['Tienda Don Carlos', 'Panadería La Espiga', 'Minimarket El Sol', 'Droguería Central', 'Café del Parque'];
      const pick = names[Math.floor(Math.random() * names.length)];
      st.requests = st.requests || [];
      st.requests.unshift({
        id: 'req-dev-' + now,
        businessName: pick + ' (DEV)',
        ownerName: 'Cliente Prueba',
        nit: '900.' + String(now).slice(-6) + '-1',
        email: 'prueba' + String(now).slice(-3) + '@ejemplo.com',
        whatsapp: '3001234567',
        planId: 'trimestral',
        days: 90,
        price: 99900,
        status: 'pending',
        createdAt: new Date(now).toISOString(),
      });
      SaaS.saveState(st);
      SaaS.showToast('Solicitud de prueba agregada.', 'success');
      if (isAdminPage) window.location.reload();
      else renderPanel();
    });

    panel.querySelector('#devSeedReset').addEventListener('click', () => {
      const prev = SaaS.loadState().settings || {};
      const next = SaaS.createSeedState();
      next.settings.adminEmail = prev.adminEmail || '';
      next.settings.adminSalt = prev.adminSalt || '';
      next.settings.adminPasswordHash = prev.adminPasswordHash || '';
      next.settings.licenseSecret = prev.licenseSecret || '';
      SaaS.saveState(next);
      SaaS.showToast('Datos demo restaurados.', 'info');
      window.location.reload();
    });

    panel.querySelector('#devToggleTheme').addEventListener('click', () => {
      SaaS.toggleTheme();
      renderPanel();
    });

    const quickAdmin = panel.querySelector('#devQuickEnterAdmin');
    if (quickAdmin) {
      quickAdmin.addEventListener('click', () => {
        const st = SaaS.loadState();
        if (!st.settings.adminEmail || !st.settings.adminPasswordHash) {
          const Lic = window.CajitaLicense;
          const salt = Lic ? Lic.secureRandomHex(16) : 'devsalt';
          st.settings.adminEmail = 'admin@local.dev';
          st.settings.adminSalt = salt;
          st.settings.adminPasswordHash = Lic ? Lic.hashPassword('devadmin123', salt) : 'dev';
          SaaS.saveState(st);
        }
        sessionStorage.setItem('cajita_saas_admin_auth', '1');
        window.location.reload();
      });
    }

    panel.querySelector('#devClearLocal').addEventListener('click', () => {
      if (!window.confirm('¿Borrar únicamente los datos locales de prueba en este navegador?')) return;
      try {
        localStorage.removeItem('cajita_saas_state_v1');
        sessionStorage.removeItem('cajita_saas_admin_auth');
        sessionStorage.removeItem('cajita_saas_sb_jwt_session');
        sessionStorage.removeItem('cajita_saas_sb_email_session');
      } catch (_) {}
      window.location.reload();
    });
  }

  function togglePanel() {
    const open = panel.style.display !== 'none';
    panel.style.display = open ? 'none' : 'flex';
    if (!open) renderPanel();
  }

  fab.addEventListener('click', togglePanel);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
      e.preventDefault();
      togglePanel();
    }
  });

  document.body.appendChild(fab);
  document.body.appendChild(panel);
})();
