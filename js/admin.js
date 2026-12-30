/**
 * Lógica del Panel Admin SaaS — Tu Cajita Facturadora
 * Seguridad: hash iterado con sal, bloqueo por intentos fallidos,
 * sanitización XSS/CSV, validación HTTPS y clave Supabase solo en sesión.
 */
(function () {
  'use strict';

  const SaaS = window.CajitaSaaS;
  const Lic = window.CajitaLicense;
  if (!SaaS || !Lic) return;

  const SESSION_KEY = 'cajita_saas_admin_auth';
  const SB_SESSION_KEY = 'cajita_saas_sb_key_session';
  const DEFAULT_SB_URL = 'https://buakvkujydoztdttdjtp.supabase.co';
  const SB_ANON_KEY_STORAGE = 'cajita_saas_sb_anon_key';
  const SB_JWT_SESSION_KEY = 'cajita_saas_sb_jwt_session';
  const SB_EMAIL_SESSION_KEY = 'cajita_saas_sb_email_session';
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_MS = 60 * 1000;

  let failedAttempts = 0;
  let lockoutUntil = 0;
  let state = SaaS.loadState();

  const clientSearch = document.getElementById('clientSearch');
  const clientFilter = document.getElementById('clientFilter');

  SaaS.initTheme();
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => SaaS.toggleTheme());
  });

  // ================= AUTENTICACIÓN SEGURA =================
  const loginScreen = document.getElementById('adminLoginScreen');
  const adminShell = document.getElementById('adminShell');
  const loginForm = document.getElementById('adminLoginForm');
  const loginError = document.getElementById('loginError');
  const loginTitle = document.getElementById('loginTitle');
  const loginSubtitle = document.getElementById('loginSubtitle');
  const loginConfirmGroup = document.getElementById('loginConfirmGroup');
  const loginConfirmPass = document.getElementById('loginConfirmPass');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');
  const loginSetupNotice = document.getElementById('loginSetupNotice');

  function isSetupMode() {
    return !state.settings.adminPasswordHash || !state.settings.adminEmail;
  }

  function updateLoginUI() {
    const setup = isSetupMode();
    if (loginTitle) {
      loginTitle.textContent = setup ? 'Configurar Cuenta Admin' : 'Iniciar sesión como Admin';
    }
    if (loginSubtitle) {
      loginSubtitle.textContent = setup
        ? 'Primera vez en este navegador: crea tus credenciales locales de administrador (mínimo 8 caracteres).'
        : 'Gestiona clientes, solicitudes, seriales HMAC-SHA256 y sincronización en Supabase.';
    }
    if (loginConfirmGroup) {
      loginConfirmGroup.style.display = setup ? 'flex' : 'none';
    }
    if (loginConfirmPass) {
      loginConfirmPass.required = setup;
    }
    if (loginSubmitBtn) {
      loginSubmitBtn.textContent = setup ? '🛡️ Crear acceso y entrar' : '🔐 Entrar al Panel Admin';
    }
    if (loginSetupNotice) {
      loginSetupNotice.style.display = setup ? 'block' : 'none';
    }
  }

  function showApp() {
    loginScreen.style.display = 'none';
    adminShell.style.display = 'flex';
    renderAll();
  }

  function showLogin() {
    adminShell.style.display = 'none';
    loginScreen.style.display = 'flex';
    updateLoginUI();
  }

  updateLoginUI();

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state = SaaS.loadState();

    const now = Date.now();
    if (lockoutUntil > now) {
      const secs = Math.ceil((lockoutUntil - now) / 1000);
      loginError.textContent = `Demasiados intentos fallidos. Espera ${secs}s para volver a intentar.`;
      loginError.style.display = 'block';
      return;
    }

    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const pass = document.getElementById('loginPassword').value;

    if (isSetupMode()) {
      const confirmPass = loginConfirmPass ? loginConfirmPass.value : '';
      if (pass.length < 8) {
        loginError.textContent = 'La contraseña debe tener al menos 8 caracteres.';
        loginError.style.display = 'block';
        return;
      }
      if (pass !== confirmPass) {
        loginError.textContent = 'Las contraseñas no coinciden.';
        loginError.style.display = 'block';
        return;
      }
      const salt = Lic.secureRandomHex(16);
      state.settings.adminEmail = email;
      state.settings.adminSalt = salt;
      state.settings.adminPasswordHash = Lic.hashPassword(pass, salt);
      SaaS.saveState(state);

      document.getElementById('loginPassword').value = '';
      if (loginConfirmPass) loginConfirmPass.value = '';
      sessionStorage.setItem(SESSION_KEY, '1');
      loginError.style.display = 'none';
      showApp();
      SaaS.showToast('Cuenta de administrador configurada con cifrado local.', 'success');
      return;
    }

    const expectedEmail = (state.settings.adminEmail || '').toLowerCase();
    const candidateHash = Lic.hashPassword(pass, state.settings.adminSalt || '');
    const emailOk = Lic.constantTimeEqual(email, expectedEmail);
    const passOk = Lic.constantTimeEqual(candidateHash, state.settings.adminPasswordHash || '');

    if (emailOk && passOk) {
      failedAttempts = 0;
      lockoutUntil = 0;
      document.getElementById('loginPassword').value = '';
      sessionStorage.setItem(SESSION_KEY, '1');
      loginError.style.display = 'none';
      showApp();
      SaaS.showToast('Bienvenido al Panel Admin SaaS.', 'success');
    } else {
      failedAttempts += 1;
      if (failedAttempts >= MAX_LOGIN_ATTEMPTS) {
        lockoutUntil = Date.now() + LOCKOUT_MS;
        failedAttempts = 0;
        loginError.textContent = 'Cuenta bloqueada temporalmente por 60 segundos por seguridad.';
      } else {
        loginError.textContent = 'Credenciales incorrectas. Verifica correo y contraseña.';
      }
      loginError.style.display = 'block';
    }
  });

  document.getElementById('adminLogoutBtn').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SB_SESSION_KEY);
    showLogin();
    SaaS.showToast('Sesión cerrada.', 'info');
  });

  // ================= NAVEGACIÓN SIDEBAR =================
  const VIEW_META = {
    dashboard: ['Dashboard SaaS', 'Resumen general de licencias, ingresos y solicitudes'],
    requests: ['Solicitudes de Licencia', 'Leads recibidos desde la Landing Page listos para aprobar'],
    feedback: ['Feedback Web', 'Opiniones, sugerencias y reportes recibidos desde la Landing Page'],
    clients: ['Clientes y Licencias', 'Control de suscripciones, renovaciones y estados'],
    serials: ['Generador y Verificador HMAC', 'Emisión criptográfica compatible 100% con la App POS'],
    supabase: ['Supabase Cloud', 'Gestión directa de negocios en producción (tabla businesses)'],
    settings: ['Configuración SaaS', 'Marca, WhatsApp, clave HMAC y respaldos'],
  };

  const sidebar = document.getElementById('adminSidebar');
  const sidebarBackdrop = document.getElementById('adminSidebarBackdrop');
  const sidebarCloseBtn = document.getElementById('adminSidebarClose');
  const menuToggle = document.getElementById('adminMenuToggle');

  function setSidebarOpen(open) {
    if (!sidebar) return;
    sidebar.classList.toggle('open', open);
    if (sidebarBackdrop) sidebarBackdrop.classList.toggle('open', open);
    if (menuToggle) menuToggle.setAttribute('aria-expanded', String(open));
  }

  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      setSidebarOpen(!sidebar.classList.contains('open'));
    });
  }
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false));
  }
  if (sidebarCloseBtn) {
    sidebarCloseBtn.addEventListener('click', () => setSidebarOpen(false));
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('open')) {
      setSidebarOpen(false);
    }
  });

  function switchView(viewId) {
    document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminView === viewId);
    });
    document.querySelectorAll('.admin-view').forEach((v) => {
      v.classList.toggle('active', v.id === 'view-' + viewId);
    });
    const meta = VIEW_META[viewId] || ['Panel Admin', ''];
    document.getElementById('adminViewTitle').textContent = meta[0];
    document.getElementById('adminViewSub').textContent = meta[1];
    setSidebarOpen(false);
    if (viewId === 'requests' && getSbJwt()) fetchSupabaseRequests();
    if (viewId === 'feedback' && getSbJwt()) fetchSupabaseFeedback();
  }

  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.adminView));
  });

  function requireLicenseSecret() {
    const secret = String(state.settings.licenseSecret || '').trim();
    if (!secret) {
      SaaS.showToast('Configura primero tu clave secreta HMAC-SHA256 en la pestaña Configuración.', 'warning');
      switchView('settings');
      const secretInput = document.getElementById('setSecret');
      if (secretInput) secretInput.focus();
      return null;
    }
    return secret;
  }

  // ================= RENDER GLOBAL =================
  function renderAll() {
    state = SaaS.loadState();
    renderDashboard();
    renderRequests();
    renderFeedback();
    renderClients();
    loadSettingsForm();
  }

  function renderDashboard() {
    const clients = state.clients || [];
    const requests = getActiveRequests().filter((r) => r.status === 'pending');

    let activeCount = 0;
    let attentionCount = 0;
    let totalRevenue = 0;
    let mrr = 0;
    const byPlan = { mensual: 0, trimestral: 0, anual: 0 };
    const attentionList = [];

    clients.forEach((c) => {
      const st = SaaS.getClientStatus(c);
      const paid = Number(c.pricePaid) || 0;
      totalRevenue += paid;
      if (byPlan[c.planId] !== undefined) byPlan[c.planId] += paid;

      if (st.code === 'active' || st.code === 'expiring') {
        activeCount++;
        const months = Math.max(1, Math.round((Number(c.days) || 30) / 30));
        mrr += paid / months;
      }
      if (st.code === 'expiring' || st.code === 'expired') {
        attentionCount++;
        attentionList.push({ client: c, status: st });
      }
    });

    document.getElementById('kpiActive').textContent = activeCount;
    document.getElementById('kpiTotalClients').textContent = `${clients.length} clientes registrados`;
    document.getElementById('kpiAttention').textContent = attentionCount;
    document.getElementById('kpiRequests').textContent = requests.length;
    document.getElementById('kpiRevenue').textContent = SaaS.formatCOP(totalRevenue);
    document.getElementById('kpiMrr').textContent = `MRR estimado: ${SaaS.formatCOP(Math.round(mrr))}`;

    const badge = document.getElementById('pendingBadge');
    if (requests.length > 0) {
      badge.textContent = requests.length;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }

    // Gráfico de barras
    const maxVal = Math.max(1, byPlan.mensual, byPlan.trimestral, byPlan.anual);
    const chartRows = [
      { label: 'Mensual (30d)', val: byPlan.mensual },
      { label: 'Trimestral (90d)', val: byPlan.trimestral },
      { label: 'Anual (365d)', val: byPlan.anual },
    ];
    document.getElementById('planChart').innerHTML = chartRows
      .map(
        (r) => `
      <div class="bar-row">
        <strong>${SaaS.escapeHtml(r.label)}</strong>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round((r.val / maxVal) * 100)}%"></div></div>
        <span class="bar-val">${SaaS.escapeHtml(SaaS.formatCOP(r.val))}</span>
      </div>`
      )
      .join('');

    // Lista de atención
    const expEl = document.getElementById('expiringList');
    if (attentionList.length === 0) {
      expEl.innerHTML = '<p class="muted small">🎉 Todas las licencias están al día.</p>';
    } else {
      expEl.innerHTML = attentionList
        .map(
          ({ client, status }) => `
        <div class="attention-row">
          <div>
            <strong class="small">${SaaS.escapeHtml(client.businessName)}</strong>
            <div class="tiny muted">${SaaS.escapeHtml(client.ownerName)} · Vence: ${SaaS.escapeHtml(SaaS.formatDate(client.expiresAt))}</div>
          </div>
          <div class="attention-actions">
            <span class="badge ${SaaS.escapeHtml(status.badge)}">${SaaS.escapeHtml(status.label)}</span>
            <button type="button" class="btn btn-primary btn-xs" data-renew-client="${SaaS.escapeHtml(client.id)}">⚡ Renovar</button>
          </div>
        </div>`
        )
        .join('');

      expEl.querySelectorAll('[data-renew-client]').forEach((btn) => {
        btn.addEventListener('click', () => renewClient(btn.dataset.renewClient));
      });
    }
  }

  // ================= SOLICITUDES =================
  let sbRequests = [];
  let sbFeedback = [];

  function getActiveRequests() {
    if (getSbJwt()) return sbRequests;
    return state.requests || [];
  }

  function renderRequests() {
    const tbody = document.getElementById('requestsTableBody');
    const badgeEl = document.getElementById('requestsSourceBadge');
    const usingSb = Boolean(getSbJwt());
    if (badgeEl) {
      badgeEl.textContent = usingSb
        ? `🟢 Conectado a Supabase (public.license_requests) · ${sbRequests.length} registro(s)`
        : '⚪ Mostrando datos locales · Inicia sesión en Supabase Cloud para ver las solicitudes reales de la web.';
    }
    const requests = getActiveRequests();
    if (requests.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">No hay solicitudes registradas aún.</td></tr>';
      return;
    }

    tbody.innerHTML = requests
      .map((r) => {
        const safeId = SaaS.escapeHtml(r.id);
        const badge =
          r.status === 'approved'
            ? '<span class="badge badge-success">Aprobada</span>'
            : r.status === 'rejected'
            ? '<span class="badge badge-danger">Rechazada</span>'
            : '<span class="badge badge-warning">Pendiente</span>';
        const actions =
          r.status === 'pending'
            ? `<div class="table-actions">
                 <button type="button" class="btn btn-success btn-xs" data-approve-req="${safeId}">✅ Aprobar y emitir</button>
                 <button type="button" class="btn btn-danger btn-xs" data-reject-req="${safeId}" aria-label="Rechazar">✖️</button>
               </div>`
            : `<span class="muted tiny">Procesada</span>`;

        return `
        <tr>
          <td class="tiny muted nowrap">${SaaS.escapeHtml(SaaS.formatDate(r.createdAt))}</td>
          <td><strong>${SaaS.escapeHtml(r.businessName)}</strong><div class="tiny muted">${SaaS.escapeHtml(r.ownerName)} · NIT: ${SaaS.escapeHtml(r.nit)}</div></td>
          <td class="tiny">${SaaS.escapeHtml(r.email)}<br/>📱 ${SaaS.escapeHtml(r.whatsapp)}</td>
          <td class="nowrap"><strong>${SaaS.escapeHtml(String(Number(r.days) || 0))} días</strong><div class="tiny muted">${SaaS.escapeHtml(SaaS.formatCOP(r.price))}</div></td>
          <td>${badge}</td>
          <td>${actions}</td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-approve-req]').forEach((btn) => {
      btn.addEventListener('click', () => approveRequest(btn.dataset.approveReq));
    });
    tbody.querySelectorAll('[data-reject-req]').forEach((btn) => {
      btn.addEventListener('click', () => rejectRequest(btn.dataset.rejectReq));
    });
  }

  async function approveRequest(reqId) {
    const secret = requireLicenseSecret();
    if (!secret) return;
    const req = getActiveRequests().find((r) => r.id === reqId);
    if (!req) return;
    const serial = Lic.generateSerial(req.days, secret);
    const now = Date.now();
    const client = {
      id: 'cli-' + now,
      businessName: req.businessName,
      ownerName: req.ownerName,
      nit: req.nit || 'No registrado',
      email: req.email,
      whatsapp: req.whatsapp,
      planId: req.planId,
      days: req.days,
      pricePaid: req.price,
      serial,
      status: 'active',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + req.days * 24 * 60 * 60 * 1000).toISOString(),
      notes: 'Aprobada desde solicitud web',
    };
    req.status = 'approved';
    if (req.source === 'supabase' && getSbJwt()) {
      try {
        await sbRestRequest(`license_requests?id=eq.${encodeURIComponent(req.id)}`, {
          method: 'PATCH',
          body: { status: 'approved', updated_at: new Date().toISOString() },
        });
      } catch (err) {
        SaaS.showToast(`Aviso: no se actualizó estado en Supabase (${err.message}).`, 'warning');
      }
    }
    state.clients.unshift(client);
    SaaS.saveState(state);
    renderAll();
    copyText(serial);
    SaaS.showToast(`✅ Licencia emitida para ${client.businessName}. Serial copiado.`, 'success');
  }

  async function rejectRequest(reqId) {
    const req = getActiveRequests().find((r) => r.id === reqId);
    if (!req) return;
    req.status = 'rejected';
    if (req.source === 'supabase' && getSbJwt()) {
      try {
        await sbRestRequest(`license_requests?id=eq.${encodeURIComponent(req.id)}`, {
          method: 'PATCH',
          body: { status: 'rejected', updated_at: new Date().toISOString() },
        });
      } catch (err) {
        SaaS.showToast(`Error actualizando en Supabase: ${err.message}`, 'danger');
        return;
      }
    } else {
      SaaS.saveState(state);
    }
    renderAll();
    SaaS.showToast('Solicitud marcada como rechazada.', 'warning');
  }

  function renderFeedback() {
    const tbody = document.getElementById('feedbackTableBody');
    const badgeEl = document.getElementById('feedbackSourceBadge');
    if (!tbody) return;
    const usingSb = Boolean(getSbJwt());
    if (badgeEl) {
      badgeEl.textContent = usingSb
        ? `🟢 Conectado a Supabase (public.web_feedback) · ${sbFeedback.length} mensaje(s)`
        : '⚪ Inicia sesión en Supabase Cloud para ver el feedback enviado desde la web.';
    }
    if (!usingSb) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">Inicia sesión en <strong>Supabase Cloud</strong> para consultar el feedback.</td></tr>';
      return;
    }
    if (sbFeedback.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">Aún no hay feedback registrado en Supabase.</td></tr>';
      return;
    }
    const labels = {
      sugerencia: 'Sugerencia',
      problema: 'Problema',
      diseno: 'Diseño',
      otro: 'Otro',
    };
    tbody.innerHTML = sbFeedback
      .map((f) => {
        const safeId = SaaS.escapeHtml(f.id);
        const stars = '★'.repeat(Math.min(5, Math.max(1, Number(f.rating) || 5)));
        return `
        <tr>
          <td class="tiny muted nowrap">${SaaS.escapeHtml(SaaS.formatDate(f.created_at))}</td>
          <td><span class="badge badge-neutral">${SaaS.escapeHtml(labels[f.category] || f.category)}</span></td>
          <td class="nowrap" style="color:#f59e0b;">${stars}</td>
          <td class="tiny"><strong>${SaaS.escapeHtml(f.name || 'Visitante')}</strong>${f.email ? `<br/>${SaaS.escapeHtml(f.email)}` : ''}</td>
          <td class="small">${SaaS.escapeHtml(f.message)}</td>
          <td><button type="button" class="btn btn-danger btn-xs" data-del-feedback="${safeId}" aria-label="Eliminar">🗑️</button></td>
        </tr>`;
      })
      .join('');
    tbody.querySelectorAll('[data-del-feedback]').forEach((btn) => {
      btn.addEventListener('click', () => deleteSupabaseFeedback(btn.dataset.delFeedback));
    });
  }

  // ================= CLIENTES =================
  clientSearch?.addEventListener('input', renderClients);
  clientFilter?.addEventListener('change', () => {
    syncFilterPills();
    renderClients();
  });

  function syncFilterPills() {
    const val = clientFilter.value;
    document.querySelectorAll('#clientFilterPills [data-pill-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pillFilter === val);
    });
  }

  document.querySelectorAll('#clientFilterPills [data-pill-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clientFilter.value = btn.dataset.pillFilter;
      syncFilterPills();
      renderClients();
    });
  });

  function updateClientPillCounts() {
    const counts = { all: 0, active: 0, expiring: 0, expired: 0, suspended: 0 };
    (state.clients || []).forEach((c) => {
      counts.all += 1;
      const code = SaaS.getClientStatus(c).code;
      if (counts[code] !== undefined) counts[code] += 1;
    });
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('pillCountAll', counts.all);
    set('pillCountActive', counts.active);
    set('pillCountExpiring', counts.expiring);
    set('pillCountExpired', counts.expired);
    set('pillCountSuspended', counts.suspended);
  }

  function renderClients() {
    updateClientPillCounts();
    const tbody = document.getElementById('clientsTableBody');
    const q = (clientSearch.value || '').trim().toLowerCase();
    const filter = clientFilter.value;

    const filtered = (state.clients || []).filter((c) => {
      const st = SaaS.getClientStatus(c);
      if (filter !== 'all' && st.code !== filter) return false;
      if (!q) return true;
      return (
        (c.businessName || '').toLowerCase().includes(q) ||
        (c.ownerName || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.serial || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted table-empty">No se encontraron clientes con ese criterio.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((c) => {
        const st = SaaS.getClientStatus(c);
        const safeId = SaaS.escapeHtml(c.id);
        const safeSerial = SaaS.escapeHtml(c.serial);
        const waPhone = (c.whatsapp || '').replace(/\D/g, '');
        const waFull = waPhone.startsWith('57') ? waPhone : '57' + waPhone;
        const waHref = `https://wa.me/${encodeURIComponent(waFull)}?text=${encodeURIComponent(SaaS.buildWhatsAppMessage(c, state.settings.appUrl))}`;

        return `
        <tr>
          <td><strong>${SaaS.escapeHtml(c.businessName)}</strong><div class="tiny muted">NIT: ${SaaS.escapeHtml(c.nit || '—')}</div></td>
          <td class="tiny"><strong>${SaaS.escapeHtml(c.ownerName)}</strong><br/>${SaaS.escapeHtml(c.email)}</td>
          <td class="tiny nowrap"><strong>${SaaS.escapeHtml(String(Number(c.days) || 0))}d</strong><br/>${SaaS.escapeHtml(SaaS.formatCOP(c.pricePaid))}</td>
          <td class="nowrap">
            <button type="button" class="serial-chip" data-act-copy="${safeSerial}" title="Clic para copiar serial">${safeSerial}</button>
          </td>
          <td class="tiny nowrap">${SaaS.escapeHtml(SaaS.formatDate(c.expiresAt))}</td>
          <td class="nowrap"><span class="badge ${SaaS.escapeHtml(st.badge)}">${SaaS.escapeHtml(st.label)}</span></td>
          <td class="nowrap">
            <div class="table-actions">
              <button type="button" class="btn btn-primary btn-xs" data-act-renew="${safeId}" title="Renovar licencia">⚡</button>
              <button type="button" class="btn btn-secondary btn-xs" data-act-edit="${safeId}" title="Editar cliente">✏️</button>
              <a class="btn btn-success btn-xs" href="${SaaS.escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" title="Enviar por WhatsApp">💬</a>
              <button type="button" class="btn btn-secondary btn-xs" data-act-toggle="${safeId}" title="Suspender / Activar">${c.status === 'suspended' ? '▶️' : '🚫'}</button>
              <button type="button" class="btn btn-danger btn-xs" data-act-del="${safeId}" title="Eliminar">🗑️</button>
            </div>
          </td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-act-renew]').forEach((b) => b.addEventListener('click', () => renewClient(b.dataset.actRenew)));
    tbody.querySelectorAll('[data-act-edit]').forEach((b) => b.addEventListener('click', () => openEditClient(b.dataset.actEdit)));
    tbody.querySelectorAll('[data-act-copy]').forEach((b) => b.addEventListener('click', () => {
      copyText(b.dataset.actCopy);
      SaaS.showToast('Serial copiado al portapapeles.', 'info');
    }));
    tbody.querySelectorAll('[data-act-toggle]').forEach((b) => b.addEventListener('click', () => toggleSuspendClient(b.dataset.actToggle)));
    tbody.querySelectorAll('[data-act-del]').forEach((b) => b.addEventListener('click', () => deleteClient(b.dataset.actDel)));
  }

  // Modal Renovar Licencia (reemplaza prompt() nativo)
  const renewModal = document.getElementById('renewModal');
  const renewForm = document.getElementById('renewForm');
  const renewDaysInput = document.getElementById('renewDaysInput');
  function closeRenewModal() {
    if (renewModal) renewModal.classList.remove('open');
  }
  document.getElementById('closeRenewModal')?.addEventListener('click', closeRenewModal);
  document.getElementById('cancelRenewModal')?.addEventListener('click', closeRenewModal);
  renewModal?.addEventListener('click', (e) => { if (e.target === renewModal) closeRenewModal(); });

  document.querySelectorAll('#renewPresets [data-renew-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.renewDays;
      if (renewDaysInput) renewDaysInput.value = d;
      document.querySelectorAll('#renewPresets [data-renew-days]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  function renewClient(clientId) {
    const c = state.clients.find((x) => x.id === clientId);
    if (!c || !renewModal) return;
    document.getElementById('renewClientId').value = c.id;
    document.getElementById('renewClientLabel').textContent = `Renovar licencia de "${c.businessName}" (actual: ${c.days || 30}d).`;
    const defDays = String(c.days || 30);
    if (renewDaysInput) renewDaysInput.value = defDays;
    document.querySelectorAll('#renewPresets [data-renew-days]').forEach((b) => b.classList.toggle('active', b.dataset.renewDays === defDays));
    renewModal.classList.add('open');
  }

  renewForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const clientId = document.getElementById('renewClientId').value;
    const c = state.clients.find((x) => x.id === clientId);
    if (!c) return;
    const days = Math.max(1, Math.min(365, parseInt(renewDaysInput?.value || '30', 10) || 30));
    let newSerial = '';
    if (getSbJwt() && getSbAnonKey()) {
      try {
        const res = await callManageLicenses({ action: 'generate_serial', days });
        newSerial = res.serial || '';
      } catch (err) {
        SaaS.showToast(`Error en servidor: ${err.message}`, 'danger');
        return;
      }
    } else {
      const secret = requireLicenseSecret();
      if (!secret) return;
      newSerial = Lic.generateSerial(days, secret);
    }
    const baseTime = Math.max(Date.now(), new Date(c.expiresAt).getTime());
    c.serial = newSerial;
    c.days = days;
    c.status = 'active';
    c.expiresAt = new Date(baseTime + days * 24 * 60 * 60 * 1000).toISOString();
    SaaS.saveState(state);
    closeRenewModal();
    renderAll();
    copyText(newSerial);
    SaaS.showToast(`⚡ Renovada +${days} días. Nuevo serial copiado.`, 'success');
  });

  // Modal Editar Cliente
  const editModal = document.getElementById('editClientModal');
  const editForm = document.getElementById('editClientForm');
  function closeEditClientModal() {
    if (editModal) editModal.classList.remove('open');
  }
  document.getElementById('closeEditClientModal')?.addEventListener('click', closeEditClientModal);
  document.getElementById('cancelEditClientModal')?.addEventListener('click', closeEditClientModal);
  editModal?.addEventListener('click', (e) => { if (e.target === editModal) closeEditClientModal(); });

  function openEditClient(clientId) {
    const c = state.clients.find((x) => x.id === clientId);
    if (!c || !editModal) return;
    document.getElementById('ecId').value = c.id;
    document.getElementById('ecBusiness').value = c.businessName || '';
    document.getElementById('ecOwner').value = c.ownerName || '';
    document.getElementById('ecEmail').value = c.email || '';
    document.getElementById('ecWhatsapp').value = c.whatsapp || '';
    document.getElementById('ecNit').value = c.nit || '';
    editModal.classList.add('open');
  }

  editForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const c = state.clients.find((x) => x.id === document.getElementById('ecId').value);
    if (!c) return;
    c.businessName = document.getElementById('ecBusiness').value.trim().slice(0, 120);
    c.ownerName = document.getElementById('ecOwner').value.trim().slice(0, 120);
    c.email = document.getElementById('ecEmail').value.trim().slice(0, 160);
    c.whatsapp = document.getElementById('ecWhatsapp').value.trim().slice(0, 24);
    c.nit = document.getElementById('ecNit').value.trim().slice(0, 32) || 'No registrado';
    SaaS.saveState(state);
    closeEditClientModal();
    renderAll();
    SaaS.showToast('Datos del cliente actualizados.', 'success');
  });

  function toggleSuspendClient(clientId) {
    const c = state.clients.find((x) => x.id === clientId);
    if (!c) return;
    c.status = c.status === 'suspended' ? 'active' : 'suspended';
    SaaS.saveState(state);
    renderAll();
    SaaS.showToast(c.status === 'suspended' ? 'Licencia suspendida.' : 'Licencia reactivada.', 'warning');
  }

  function deleteClient(clientId) {
    const c = state.clients.find((x) => x.id === clientId);
    if (!c) return;
    if (!confirm(`¿Eliminar el registro de "${c.businessName}" del panel local?`)) return;
    state.clients = state.clients.filter((x) => x.id !== clientId);
    SaaS.saveState(state);
    renderAll();
    SaaS.showToast('Cliente eliminado.', 'danger');
  }

  // Modal Nuevo Cliente
  const ncModal = document.getElementById('newClientModal');
  const ncForm = document.getElementById('newClientForm');
  function closeNewClientModal() {
    if (ncModal) ncModal.classList.remove('open');
  }
  document.getElementById('quickNewClientBtn').addEventListener('click', () => ncModal.classList.add('open'));
  document.getElementById('closeNewClientModal').addEventListener('click', closeNewClientModal);
  document.getElementById('cancelNewClientBtn').addEventListener('click', closeNewClientModal);
  if (ncModal) {
    ncModal.addEventListener('click', (e) => {
      if (e.target === ncModal) closeNewClientModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ncModal && ncModal.classList.contains('open')) {
      closeNewClientModal();
    }
  });

  ncForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const secret = requireLicenseSecret();
    if (!secret) return;
    const planId = document.getElementById('ncPlan').value;
    const plan = SaaS.DEFAULT_PLANS.find((p) => p.id === planId) || SaaS.DEFAULT_PLANS[1];
    const serial = Lic.generateSerial(plan.days, secret);
    const now = Date.now();
    const client = {
      id: 'cli-' + now,
      businessName: document.getElementById('ncBusiness').value.trim().slice(0, 120),
      ownerName: document.getElementById('ncOwner').value.trim().slice(0, 120),
      email: document.getElementById('ncEmail').value.trim().slice(0, 160),
      whatsapp: document.getElementById('ncWhatsapp').value.trim().slice(0, 24),
      nit: document.getElementById('ncNit').value.trim().slice(0, 32) || 'No registrado',
      planId: plan.id,
      days: plan.days,
      pricePaid: plan.price,
      serial,
      status: 'active',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + plan.days * 24 * 60 * 60 * 1000).toISOString(),
    };
    state.clients.unshift(client);
    SaaS.saveState(state);
    ncForm.reset();
    closeNewClientModal();
    renderAll();
    copyText(serial);
    SaaS.showToast(`Cliente creado y serial copiado: ${serial}`, 'success');
  });

  // Exportar CSV (protegido contra CSV Formula Injection)
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    const header = ['Negocio', 'Titular', 'NIT', 'Correo', 'WhatsApp', 'Plan', 'Dias', 'Precio', 'Serial', 'Vencimiento', 'Estado'];
    const rows = (state.clients || []).map((c) => [
      c.businessName, c.ownerName, c.nit, c.email, c.whatsapp, c.planId, c.days, c.pricePaid, c.serial, c.expiresAt, SaaS.getClientStatus(c).label,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((v) => SaaS.sanitizeCsvCell(v)).join(',')).join('\n');
    downloadFile('clientes_cajita_saas.csv', csv, 'text/csv;charset=utf-8;');
    SaaS.showToast('CSV exportado de forma segura.', 'success');
  });

  // ================= GENERADOR Y VERIFICADOR HMAC (NUBE + RESPALDO LOCAL) =================
  function updateGenModeBadge() {
    const badge = document.getElementById('genModeBadge');
    if (!badge) return;
    if (getSbJwt() && getSbAnonKey()) {
      badge.textContent = '🟢 Modo nube seguro: firma en servidor (Edge Function manage-licenses)';
      badge.style.color = '#10b981';
    } else {
      badge.textContent = '⚪ Modo local: inicia sesión en Supabase Cloud para firmar sin secreto local';
      badge.style.color = '#64748b';
    }
  }

  document.getElementById('generateSerialBtn').addEventListener('click', async () => {
    const custom = parseInt(document.getElementById('genCustomDays').value, 10);
    const days = custom >= 1 && custom <= 365 ? custom : parseInt(document.getElementById('genDays').value, 10) || 30;
    const bizName = document.getElementById('genBizName').value.trim().slice(0, 120) || 'Tu Negocio';
    const clientEmail = (document.getElementById('genClientEmail')?.value || '').trim().slice(0, 160);
    const kindInput = document.querySelector('input[name="genKind"]:checked');
    const isRenew = kindInput && kindInput.value === 'renovacion';

    let serial = '';
    let issuedFromCloud = false;

    if (getSbJwt() && getSbAnonKey()) {
      try {
        const res = await callManageLicenses({ action: 'generate_serial', days });
        serial = res.serial || '';
        issuedFromCloud = true;
      } catch (err) {
        SaaS.showToast(`Error en servidor: ${err.message}`, 'danger');
        return;
      }
    } else {
      const secret = requireLicenseSecret();
      if (!secret) return;
      serial = Lic.generateSerial(days, secret);
    }

    const lines = [
      `🛒 *Tu Cajita Facturadora — ${isRenew ? 'Renovación' : 'Activación'}*`,
      `🏪 Negocio: ${bizName}`,
      `⏳ Vigencia: ${days} días`,
      `🔑 Serial: \`${serial}\``,
    ];
    if (clientEmail) lines.push(`📧 Correo: \`${clientEmail}\``);
    lines.push('');
    lines.push(
      isRenew
        ? `Ingresa este serial en la app para renovar tus ${days} días (se sincroniza en Supabase).`
        : 'Ingresa este serial al crear tu tienda en la app (tú eliges tu usuario y contraseña).'
    );

    document.getElementById('generatedSerialText').textContent = serial;
    document.getElementById('generatedWaMsg').value = lines.join('\n');
    document.getElementById('generatedSerialWrap').style.display = 'block';
    copyText(serial);
    SaaS.showToast(
      issuedFromCloud
        ? `☁️ Serial (${days}d) generado en Supabase y copiado.`
        : `Serial HMAC-SHA256 (${days}d) generado y copiado.`,
      'success'
    );
  });

  document.getElementById('copySerialBtn').addEventListener('click', () => {
    copyText(document.getElementById('generatedSerialText').textContent);
    SaaS.showToast('Serial copiado.', 'info');
  });
  document.getElementById('copyWaMsgBtn').addEventListener('click', () => {
    copyText(document.getElementById('generatedWaMsg').value);
    SaaS.showToast('Mensaje para WhatsApp copiado.', 'success');
  });

  document.getElementById('verifySerialBtn').addEventListener('click', async () => {
    const raw = document.getElementById('verifyInput').value;
    const el = document.getElementById('verifyResult');
    let res = null;

    if (getSbJwt() && getSbAnonKey()) {
      try {
        res = await callManageLicenses({ action: 'verify_serial', serial: raw });
        if (res.ok && res.yymmdd) {
          res.issuedDate = `20${res.yymmdd.slice(0, 2)}-${res.yymmdd.slice(2, 4)}-${res.yymmdd.slice(4, 6)}`;
          res.nonce = (res.serial_id || '').split('-')[1] || '';
        }
      } catch (err) {
        el.innerHTML = `<div class="badge badge-danger" style="display:block;padding:12px;border-radius:12px;">❌ ${SaaS.escapeHtml(err.message)}</div>`;
        return;
      }
    } else {
      const secret = requireLicenseSecret();
      if (!secret) return;
      res = Lic.verifySerial(raw, secret);
    }

    if (res && res.ok) {
      el.innerHTML = `<div class="badge badge-success" style="display:block;padding:12px;border-radius:12px;">
        ✅ Serial VÁLIDO<br/>
        <span class="tiny">Duración: <strong>${SaaS.escapeHtml(String(res.days))} días</strong> · Emitido: <strong>${SaaS.escapeHtml(res.issuedDate || '')}</strong> · Nonce: <code>${SaaS.escapeHtml(res.nonce || '')}</code></span>
      </div>`;
    } else {
      el.innerHTML = `<div class="badge badge-danger" style="display:block;padding:12px;border-radius:12px;">
        ❌ ${SaaS.escapeHtml((res && res.error) || 'Serial inválido')}
      </div>`;
    }
  });

  // ================= SUPABASE CLOUD (EDGE FUNCTION SEGURA: manage-licenses) =================
  function getSbUrl() {
    return (document.getElementById('sbUrl')?.value || state.settings.supabaseUrl || DEFAULT_SB_URL).trim().replace(/\/+$/, '');
  }

  function getSbAnonKey() {
    return (
      document.getElementById('sbAnonKey')?.value ||
      localStorage.getItem(SB_ANON_KEY_STORAGE) ||
      SaaS.SUPABASE_PUBLISHABLE_KEY ||
      ''
    ).trim();
  }

  async function sbRestRequest(path, options = {}) {
    const url = getSbUrl();
    const apiKey = getSbAnonKey();
    const jwt = getSbJwt();
    if (!url || !SaaS.isSafeHttpsUrl(url)) {
      throw new Error('SUPABASE_URL debe comenzar con https://');
    }
    if (!jwt) {
      throw new Error('Inicia sesión primero en Supabase Cloud.');
    }
    const resp = await fetch(`${url}/rest/v1/${path}`, {
      method: options.method || 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        Prefer: options.prefer || 'return=minimal',
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (resp.status === 204) return null;
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      throw new Error(data?.message || data?.error || `Error HTTP ${resp.status}`);
    }
    return data;
  }

  async function fetchSupabaseRequests() {
    const tbody = document.getElementById('requestsTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">Consultando solicitudes en Supabase...</td></tr>';
    try {
      const rows = await sbRestRequest('license_requests?select=*&order=created_at.desc');
      sbRequests = (Array.isArray(rows) ? rows : []).map((r) => ({
        id: r.id,
        businessName: r.business_name,
        ownerName: r.owner_name,
        nit: r.nit || 'No registrado',
        email: r.email,
        whatsapp: r.whatsapp,
        planId: r.plan_id,
        days: r.days,
        price: r.price_cop,
        status: r.status,
        createdAt: r.created_at,
        source: 'supabase',
      }));
      renderRequests();
      renderDashboard();
    } catch (err) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-danger table-empty">Error: ${SaaS.escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function fetchSupabaseFeedback() {
    const tbody = document.getElementById('feedbackTableBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">Consultando feedback en Supabase...</td></tr>';
    try {
      const rows = await sbRestRequest('web_feedback?select=*&order=created_at.desc');
      sbFeedback = Array.isArray(rows) ? rows : [];
      renderFeedback();
    } catch (err) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-danger table-empty">Error: ${SaaS.escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function deleteSupabaseFeedback(id) {
    if (!confirm('¿Eliminar este feedback de Supabase?')) return;
    try {
      await sbRestRequest(`web_feedback?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      sbFeedback = sbFeedback.filter((f) => f.id !== id);
      renderFeedback();
      SaaS.showToast('Feedback eliminado.', 'info');
    } catch (err) {
      SaaS.showToast(`Error eliminando: ${err.message}`, 'danger');
    }
  }

  document.getElementById('refreshRequestsBtn')?.addEventListener('click', () => {
    if (!getSbJwt()) {
      SaaS.showToast('Inicia sesión primero en Supabase Cloud.', 'warning');
      switchView('supabase');
      return;
    }
    fetchSupabaseRequests();
  });

  document.getElementById('refreshFeedbackBtn')?.addEventListener('click', () => {
    if (!getSbJwt()) {
      SaaS.showToast('Inicia sesión primero en Supabase Cloud.', 'warning');
      switchView('supabase');
      return;
    }
    fetchSupabaseFeedback();
  });

  function getSbJwt() {
    return (sessionStorage.getItem(SB_JWT_SESSION_KEY) || '').trim();
  }

  function updateSbAuthUI() {
    const jwt = getSbJwt();
    const email = sessionStorage.getItem(SB_EMAIL_SESSION_KEY) || '';
    const statusEl = document.getElementById('sbAuthStatus');
    const signOutBtn = document.getElementById('sbSignOutBtn');
    const signInBtn = document.getElementById('sbSignInBtn');
    const fieldsEl = document.getElementById('sbAuthFields');
    if (statusEl) {
      statusEl.textContent = jwt
        ? `🟢 Conectado a Supabase como ${email || 'administrador'} (vía Edge Function manage-licenses)`
        : '⚪ Sin sesión de Supabase activa. Inicia sesión con tu correo autorizado.';
    }
    if (signOutBtn) signOutBtn.style.display = jwt ? 'inline-flex' : 'none';
    if (signInBtn) signInBtn.style.display = jwt ? 'none' : 'inline-flex';
    if (fieldsEl) fieldsEl.style.display = jwt ? 'none' : 'grid';
    if (typeof updateGenModeBadge === 'function') updateGenModeBadge();
  }

  async function callManageLicenses(payload) {
    const url = getSbUrl();
    const anonKey = getSbAnonKey();
    const jwt = getSbJwt();
    if (!url || !SaaS.isSafeHttpsUrl(url)) {
      throw new Error('SUPABASE_URL debe comenzar con https://');
    }
    if (!anonKey) {
      throw new Error('Ingresa tu SUPABASE_ANON_KEY pública (Settings → API en Supabase).');
    }
    if (!jwt) {
      throw new Error('Inicia sesión primero con tu correo administrador de Supabase.');
    }
    const resp = await fetch(`${url}/functions/v1/manage-licenses`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data?.error) {
      throw new Error(data?.error || `Error HTTP ${resp.status}`);
    }
    return data;
  }

  document.getElementById('saveSbBtn').addEventListener('click', () => {
    const rawUrl = getSbUrl();
    const anonKey = (document.getElementById('sbAnonKey')?.value || '').trim();
    if (rawUrl && !SaaS.isSafeHttpsUrl(rawUrl)) {
      SaaS.showToast('SUPABASE_URL debe comenzar con https://', 'danger');
      return;
    }
    state.settings.supabaseUrl = rawUrl;
    SaaS.saveState(state);
    if (anonKey) localStorage.setItem(SB_ANON_KEY_STORAGE, anonKey);
    SaaS.showToast('URL y Anon Key guardadas.', 'success');
  });

  document.getElementById('sbSignInBtn')?.addEventListener('click', async () => {
    const url = getSbUrl();
    const anonKey = getSbAnonKey();
    const email = (document.getElementById('sbAuthEmail')?.value || '').trim();
    const password = document.getElementById('sbAuthPassword')?.value || '';
    if (!url || !SaaS.isSafeHttpsUrl(url)) {
      SaaS.showToast('SUPABASE_URL inválida.', 'danger');
      return;
    }
    if (!anonKey) {
      SaaS.showToast('Pega tu SUPABASE_ANON_KEY pública primero.', 'warning');
      return;
    }
    if (!email || !password) {
      SaaS.showToast('Ingresa correo y contraseña de Supabase.', 'warning');
      return;
    }
    try {
      const resp = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.access_token) {
        throw new Error(data.error_description || data.msg || `Error HTTP ${resp.status}`);
      }
      state.settings.supabaseUrl = url;
      SaaS.saveState(state);
      localStorage.setItem(SB_ANON_KEY_STORAGE, anonKey);
      sessionStorage.setItem(SB_JWT_SESSION_KEY, data.access_token);
      sessionStorage.setItem(SB_EMAIL_SESSION_KEY, email);
      document.getElementById('sbAuthPassword').value = '';
      updateSbAuthUI();
      await Promise.allSettled([
        fetchSupabaseBusinesses(),
        fetchSupabaseRequests(),
        fetchSupabaseFeedback(),
      ]);
    } catch (err) {
      SaaS.showToast(`Error al iniciar sesión en Supabase: ${err.message}`, 'danger');
    }
  });

  document.getElementById('sbSignOutBtn')?.addEventListener('click', () => {
    sessionStorage.removeItem(SB_JWT_SESSION_KEY);
    sessionStorage.removeItem(SB_EMAIL_SESSION_KEY);
    sbRequests = [];
    sbFeedback = [];
    updateSbAuthUI();
    renderDashboard();
    renderRequests();
    renderFeedback();
    SaaS.showToast('Sesión de Supabase cerrada.', 'info');
  });

  document.getElementById('fetchSbBtn').addEventListener('click', fetchSupabaseBusinesses);

  document.getElementById('sbRenewExpiredBtn')?.addEventListener('click', async () => {
    const days = parseInt(document.getElementById('sbRenewDays')?.value || '30', 10) || 30;
    if (!confirm(`¿Renovar TODOS los negocios vencidos o sin licencia (+${days} días) en Supabase?`)) return;
    try {
      const res = await callManageLicenses({ action: 'renew_expired', days });
      const count = Array.isArray(res.updated) ? res.updated.length : 0;
      SaaS.showToast(count ? `☁️ ${count} negocio(s) renovados (+${days}d).` : 'Todos los negocios tienen licencia vigente.', 'success');
      fetchSupabaseBusinesses();
    } catch (err) {
      SaaS.showToast(`Error: ${err.message}`, 'danger');
    }
  });

  async function fetchSupabaseBusinesses() {
    const tbody = document.getElementById('supabaseTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">Consultando Supabase (manage-licenses)...</td></tr>';
    try {
      const res = await callManageLicenses({ action: 'list_businesses' });
      const rows = Array.isArray(res.businesses) ? res.businesses : [];
      if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="muted table-empty">No hay negocios en la tabla businesses.</td></tr>';
        return;
      }

      tbody.innerHTML = rows
        .map((b) => {
          const data = b.data && typeof b.data === 'object' ? b.data : {};
          const lic = data.license && typeof data.license === 'object' ? data.license : null;
          const safeId = SaaS.escapeHtml(String(b.id));
          const expMs = lic?.expiresAt ? Date.parse(String(lic.expiresAt)) : 0;
          let badge = '<span class="badge badge-danger">Sin licencia</span>';
          if (expMs > 0) {
            const daysLeft = Math.ceil((expMs - Date.now()) / (24 * 60 * 60 * 1000));
            if (daysLeft <= 0) badge = '<span class="badge badge-danger">🔴 Vencida</span>';
            else if (daysLeft <= 5) badge = `<span class="badge badge-warning">🟡 ${daysLeft}d rest.</span>`;
            else badge = `<span class="badge badge-success">🟢 Vigente (${daysLeft}d)</span>`;
          }
          return `
          <tr>
            <td><strong>${SaaS.escapeHtml(b.name || data.businessName || 'Sin nombre')}</strong></td>
            <td class="tiny">${SaaS.escapeHtml(b.phone || data.phone || '—')}</td>
            <td class="mono tiny">${lic ? SaaS.escapeHtml(lic.serial) : '<span class="muted">—</span>'}</td>
            <td class="tiny">${lic ? SaaS.escapeHtml(SaaS.formatDate(lic.expiresAt)) : '—'}</td>
            <td>${badge}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-primary btn-xs" data-sb-renew="${safeId}">⚡ Renovar</button>
                <button type="button" class="btn btn-danger btn-xs" data-sb-revoke="${safeId}">🚫 Quitar</button>
              </div>
            </td>
          </tr>`;
        })
        .join('');

      tbody.querySelectorAll('[data-sb-renew]').forEach((btn) => {
        btn.addEventListener('click', () => updateSupabaseLicense(btn.dataset.sbRenew, 'renew'));
      });
      tbody.querySelectorAll('[data-sb-revoke]').forEach((btn) => {
        btn.addEventListener('click', () => updateSupabaseLicense(btn.dataset.sbRevoke, 'revoke'));
      });
      SaaS.showToast(`Se cargaron ${rows.length} negocio(s) desde Supabase.`, 'success');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-danger table-empty">Error conectando con Supabase: ${SaaS.escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function updateSupabaseLicense(bizId, mode) {
    if (!bizId) return;
    try {
      if (mode === 'renew') {
        const days = parseInt(document.getElementById('sbRenewDays')?.value || '30', 10) || 30;
        const res = await callManageLicenses({ action: 'renew_businesses', businessIds: [bizId], days });
        const lic = res.updated?.[0]?.license;
        if (lic?.serial) copyText(lic.serial);
        SaaS.showToast(`☁️ Licencia +${days}d aplicada en Supabase. Serial copiado.`, 'success');
      } else {
        if (!confirm('¿Quitar la licencia en Supabase? Sus ventas y productos NO se borran.')) return;
        await callManageLicenses({ action: 'revoke_businesses', businessIds: [bizId] });
        SaaS.showToast('☁️ Licencia revocada en Supabase.', 'warning');
      }
      fetchSupabaseBusinesses();
    } catch (err) {
      SaaS.showToast(`Error actualizando Supabase: ${err.message}`, 'danger');
    }
  }

  // ================= CONFIGURACIÓN =================
  function loadSettingsForm() {
    document.getElementById('setWhatsapp').value = state.settings.whatsapp || '';
    document.getElementById('setEmail').value = state.settings.supportEmail || '';
    document.getElementById('setAppUrl').value = state.settings.appUrl || SaaS.APP_URL;
    document.getElementById('setSecret').value = state.settings.licenseSecret || '';
    document.getElementById('setAdminEmail').value = state.settings.adminEmail || '';
    const sbUrlEl = document.getElementById('sbUrl');
    if (sbUrlEl) sbUrlEl.value = state.settings.supabaseUrl || DEFAULT_SB_URL;
    const sbAnonEl = document.getElementById('sbAnonKey');
    if (sbAnonEl) sbAnonEl.value = localStorage.getItem(SB_ANON_KEY_STORAGE) || '';
    updateSbAuthUI();
  }

  document.getElementById('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const appUrl = document.getElementById('setAppUrl').value.trim();
    if (appUrl && !SaaS.isSafeHttpsUrl(appUrl)) {
      SaaS.showToast('La URL de la App POS debe comenzar con https://', 'danger');
      return;
    }

    const newPass = document.getElementById('setAdminPass').value;
    if (newPass.trim() && newPass.trim().length < 8) {
      SaaS.showToast('La nueva contraseña debe tener al menos 8 caracteres.', 'warning');
      return;
    }

    state.settings.whatsapp = document.getElementById('setWhatsapp').value.trim().slice(0, 24);
    state.settings.supportEmail = document.getElementById('setEmail').value.trim().slice(0, 160);
    state.settings.appUrl = appUrl || SaaS.APP_URL;
    state.settings.licenseSecret = document.getElementById('setSecret').value.trim();
    state.settings.adminEmail = document.getElementById('setAdminEmail').value.trim().toLowerCase();

    if (newPass.trim()) {
      const salt = Lic.secureRandomHex(16);
      state.settings.adminSalt = salt;
      state.settings.adminPasswordHash = Lic.hashPassword(newPass.trim(), salt);
      document.getElementById('setAdminPass').value = '';
    }

    SaaS.saveState(state);
    SaaS.showToast('Configuración guardada de forma segura.', 'success');
  });

  document.getElementById('backupJsonBtn').addEventListener('click', () => {
    const safeBackup = SaaS.createSafeBackup(state);
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    downloadFile(`respaldo_cajita_saas_${localDate}.json`, JSON.stringify(safeBackup, null, 2), 'application/json');
    SaaS.showToast('Respaldo JSON descargado (sin credenciales sensibles).', 'success');
  });

  document.getElementById('resetDemoDataBtn').addEventListener('click', () => {
    if (!confirm('¿Restaurar los datos de ejemplo del panel SaaS? Se conservarán tus credenciales de acceso.')) return;
    const prevAdminEmail = state.settings.adminEmail;
    const prevSalt = state.settings.adminSalt;
    const prevHash = state.settings.adminPasswordHash;
    const prevSecret = state.settings.licenseSecret;

    state = SaaS.createSeedState();
    state.settings.adminEmail = prevAdminEmail;
    state.settings.adminSalt = prevSalt;
    state.settings.adminPasswordHash = prevHash;
    state.settings.licenseSecret = prevSecret;
    SaaS.saveState(state);
    renderAll();
    SaaS.showToast('Datos de ejemplo restaurados.', 'info');
  });

  // Helpers
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Iniciar sesión automáticamente solo después de inicializar constantes y listeners
  if (sessionStorage.getItem(SESSION_KEY) === '1' && !isSetupMode()) {
    showApp();
  }
})();
