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
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_MS = 60 * 1000;

  let failedAttempts = 0;
  let lockoutUntil = 0;
  let state = SaaS.loadState();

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
  if (sessionStorage.getItem(SESSION_KEY) === '1' && !isSetupMode()) {
    showApp();
  }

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
    clients: ['Clientes y Licencias', 'Control de suscripciones, renovaciones y estados'],
    serials: ['Generador y Verificador HMAC', 'Emisión criptográfica compatible 100% con la App POS'],
    supabase: ['Supabase Cloud', 'Gestión directa de negocios en producción (tabla businesses)'],
    settings: ['Configuración SaaS', 'Marca, WhatsApp, clave HMAC y respaldos'],
  };

  const sidebar = document.getElementById('adminSidebar');
  const menuToggle = document.getElementById('adminMenuToggle');
  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      const isOpen = sidebar.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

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
    if (sidebar) sidebar.classList.remove('open');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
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
    renderClients();
    loadSettingsForm();
  }

  function renderDashboard() {
    const clients = state.clients || [];
    const requests = (state.requests || []).filter((r) => r.status === 'pending');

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
  function renderRequests() {
    const tbody = document.getElementById('requestsTableBody');
    const requests = state.requests || [];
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
          <td class="tiny muted">${SaaS.escapeHtml(SaaS.formatDate(r.createdAt))}</td>
          <td><strong>${SaaS.escapeHtml(r.businessName)}</strong><div class="tiny muted">${SaaS.escapeHtml(r.ownerName)} · NIT: ${SaaS.escapeHtml(r.nit)}</div></td>
          <td class="tiny">${SaaS.escapeHtml(r.email)}<br/>📱 ${SaaS.escapeHtml(r.whatsapp)}</td>
          <td><strong>${SaaS.escapeHtml(String(Number(r.days) || 0))} días</strong><div class="tiny muted">${SaaS.escapeHtml(SaaS.formatCOP(r.price))}</div></td>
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

  function approveRequest(reqId) {
    const secret = requireLicenseSecret();
    if (!secret) return;
    const req = state.requests.find((r) => r.id === reqId);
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
    state.clients.unshift(client);
    SaaS.saveState(state);
    renderAll();
    copyText(serial);
    SaaS.showToast(`✅ Licencia emitida para ${client.businessName}. Serial copiado.`, 'success');
  }

  function rejectRequest(reqId) {
    const req = state.requests.find((r) => r.id === reqId);
    if (!req) return;
    req.status = 'rejected';
    SaaS.saveState(state);
    renderAll();
    SaaS.showToast('Solicitud marcada como rechazada.', 'warning');
  }

  // ================= CLIENTES =================
  const clientSearch = document.getElementById('clientSearch');
  const clientFilter = document.getElementById('clientFilter');
  clientSearch.addEventListener('input', renderClients);
  clientFilter.addEventListener('change', renderClients);

  function renderClients() {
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
          <td class="tiny"><strong>${SaaS.escapeHtml(String(Number(c.days) || 0))}d</strong><br/>${SaaS.escapeHtml(SaaS.formatCOP(c.pricePaid))}</td>
          <td class="mono tiny">${safeSerial}</td>
          <td class="tiny">${SaaS.escapeHtml(SaaS.formatDate(c.expiresAt))}</td>
          <td><span class="badge ${SaaS.escapeHtml(st.badge)}">${SaaS.escapeHtml(st.label)}</span></td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-primary btn-xs" data-act-renew="${safeId}" title="Renovar licencia">⚡</button>
              <button type="button" class="btn btn-secondary btn-xs" data-act-copy="${safeSerial}" title="Copiar serial">📋</button>
              <a class="btn btn-success btn-xs" href="${SaaS.escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" title="Enviar por WhatsApp">💬</a>
              <button type="button" class="btn btn-secondary btn-xs" data-act-toggle="${safeId}" title="Suspender / Activar">${c.status === 'suspended' ? '▶️' : '🚫'}</button>
              <button type="button" class="btn btn-danger btn-xs" data-act-del="${safeId}" title="Eliminar">🗑️</button>
            </div>
          </td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('[data-act-renew]').forEach((b) => b.addEventListener('click', () => renewClient(b.dataset.actRenew)));
    tbody.querySelectorAll('[data-act-copy]').forEach((b) => b.addEventListener('click', () => {
      copyText(b.dataset.actCopy);
      SaaS.showToast('Serial copiado al portapapeles.', 'info');
    }));
    tbody.querySelectorAll('[data-act-toggle]').forEach((b) => b.addEventListener('click', () => toggleSuspendClient(b.dataset.actToggle)));
    tbody.querySelectorAll('[data-act-del]').forEach((b) => b.addEventListener('click', () => deleteClient(b.dataset.actDel)));
  }

  function renewClient(clientId) {
    const secret = requireLicenseSecret();
    if (!secret) return;
    const c = state.clients.find((x) => x.id === clientId);
    if (!c) return;
    const daysStr = prompt(`¿Cuántos días deseas renovar para "${c.businessName}"? (Ej: 30, 90, 365)`, String(c.days || 30));
    if (!daysStr) return;
    const days = Math.max(1, Math.min(365, parseInt(daysStr, 10) || 30));
    const newSerial = Lic.generateSerial(days, secret);
    const baseTime = Math.max(Date.now(), new Date(c.expiresAt).getTime());
    c.serial = newSerial;
    c.days = days;
    c.status = 'active';
    c.expiresAt = new Date(baseTime + days * 24 * 60 * 60 * 1000).toISOString();
    SaaS.saveState(state);
    renderAll();
    copyText(newSerial);
    SaaS.showToast(`⚡ Renovada +${days} días. Nuevo serial copiado.`, 'success');
  }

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

  // ================= GENERADOR Y VERIFICADOR HMAC =================
  document.getElementById('generateSerialBtn').addEventListener('click', () => {
    const secret = requireLicenseSecret();
    if (!secret) return;
    const custom = parseInt(document.getElementById('genCustomDays').value, 10);
    const days = custom >= 1 && custom <= 365 ? custom : parseInt(document.getElementById('genDays').value, 10) || 30;
    const bizName = document.getElementById('genBizName').value.trim().slice(0, 120) || 'Tu Negocio';
    const serial = Lic.generateSerial(days, secret);

    document.getElementById('generatedSerialText').textContent = serial;
    document.getElementById('generatedWaMsg').value = SaaS.buildWhatsAppMessage(
      { businessName: bizName, ownerName: 'emprendedor', days, serial },
      state.settings.appUrl
    );
    document.getElementById('generatedSerialWrap').style.display = 'block';
    SaaS.showToast('Serial HMAC-SHA256 generado.', 'success');
  });

  document.getElementById('copySerialBtn').addEventListener('click', () => {
    copyText(document.getElementById('generatedSerialText').textContent);
    SaaS.showToast('Serial copiado.', 'info');
  });
  document.getElementById('copyWaMsgBtn').addEventListener('click', () => {
    copyText(document.getElementById('generatedWaMsg').value);
    SaaS.showToast('Mensaje para WhatsApp copiado.', 'success');
  });

  document.getElementById('verifySerialBtn').addEventListener('click', () => {
    const secret = requireLicenseSecret();
    if (!secret) return;
    const raw = document.getElementById('verifyInput').value;
    const res = Lic.verifySerial(raw, secret);
    const el = document.getElementById('verifyResult');
    if (res.ok) {
      el.innerHTML = `<div class="badge badge-success" style="display:block;padding:12px;border-radius:12px;">
        ✅ Serial VÁLIDO<br/>
        <span class="tiny">Duración: <strong>${SaaS.escapeHtml(String(res.days))} días</strong> · Emitido: <strong>${SaaS.escapeHtml(res.issuedDate)}</strong> · Nonce: <code>${SaaS.escapeHtml(res.nonce)}</code></span>
      </div>`;
    } else {
      el.innerHTML = `<div class="badge badge-danger" style="display:block;padding:12px;border-radius:12px;">
        ❌ ${SaaS.escapeHtml(res.error)}
      </div>`;
    }
  });

  // ================= SUPABASE CLOUD REST =================
  document.getElementById('saveSbBtn').addEventListener('click', () => {
    const rawUrl = document.getElementById('sbUrl').value.trim().replace(/\/+$/, '');
    const key = document.getElementById('sbKey').value.trim();

    if (rawUrl && !SaaS.isSafeHttpsUrl(rawUrl)) {
      SaaS.showToast('SUPABASE_URL debe comenzar con https://', 'danger');
      return;
    }

    state.settings.supabaseUrl = rawUrl;
    SaaS.saveState(state);
    if (key) {
      sessionStorage.setItem(SB_SESSION_KEY, key);
    } else {
      sessionStorage.removeItem(SB_SESSION_KEY);
    }
    SaaS.showToast('URL guardada y clave almacenada solo para esta sesión.', 'success');
  });

  document.getElementById('fetchSbBtn').addEventListener('click', fetchSupabaseBusinesses);

  async function fetchSupabaseBusinesses() {
    const url = (document.getElementById('sbUrl').value || state.settings.supabaseUrl || '').trim().replace(/\/+$/, '');
    const key = (document.getElementById('sbKey').value || sessionStorage.getItem(SB_SESSION_KEY) || '').trim();
    const tbody = document.getElementById('supabaseTableBody');

    if (!url || !key) {
      SaaS.showToast('Ingresa SUPABASE_URL y SERVICE_ROLE_KEY primero.', 'warning');
      return;
    }
    if (!SaaS.isSafeHttpsUrl(url)) {
      SaaS.showToast('Por seguridad, SUPABASE_URL debe usar protocolo HTTPS.', 'danger');
      return;
    }

    tbody.innerHTML = '<tr><td colspan="5" class="muted table-empty">Consultando Supabase...</td></tr>';
    try {
      const resp = await fetch(`${url}/rest/v1/businesses?select=id,name,data&order=created_at.desc`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const rows = await resp.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="muted table-empty">No hay negocios en la tabla businesses.</td></tr>';
        return;
      }

      tbody.innerHTML = rows
        .map((b) => {
          const lic = b.data && b.data.license ? b.data.license : null;
          const safeId = SaaS.escapeHtml(String(b.id));
          return `
          <tr>
            <td><strong>${SaaS.escapeHtml(b.name || 'Sin nombre')}</strong></td>
            <td class="mono tiny muted">${SaaS.escapeHtml(String(b.id).slice(0, 12))}…</td>
            <td class="mono tiny">${lic ? SaaS.escapeHtml(lic.serial) : '<span class="muted">Sin licencia</span>'}</td>
            <td class="tiny">${lic ? SaaS.escapeHtml(SaaS.formatDate(lic.expiresAt)) : '—'}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-primary btn-xs" data-sb-renew="${safeId}">⚡ +30d Nube</button>
                <button type="button" class="btn btn-danger btn-xs" data-sb-revoke="${safeId}">🚫 Quitar</button>
              </div>
            </td>
          </tr>`;
        })
        .join('');

      tbody.querySelectorAll('[data-sb-renew]').forEach((btn) => {
        btn.addEventListener('click', () => updateSupabaseLicense(url, key, rows.find((x) => String(x.id) === btn.dataset.sbRenew), 30));
      });
      tbody.querySelectorAll('[data-sb-revoke]').forEach((btn) => {
        btn.addEventListener('click', () => updateSupabaseLicense(url, key, rows.find((x) => String(x.id) === btn.dataset.sbRevoke), 0));
      });
      SaaS.showToast(`Se cargaron ${rows.length} negocio(s) desde Supabase.`, 'success');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-danger table-empty">Error conectando con Supabase: ${SaaS.escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function updateSupabaseLicense(url, key, biz, days) {
    if (!biz) return;
    let secret = null;
    if (days > 0) {
      secret = requireLicenseSecret();
      if (!secret) return;
    }

    const newData = { ...(biz.data || {}) };
    if (days > 0) {
      const serial = Lic.generateSerial(days, secret);
      const prevUsed = newData.license && Array.isArray(newData.license.usedSerials) ? newData.license.usedSerials : [];
      newData.license = Lic.buildLicenseRecord(serial, days, secret, prevUsed);
    } else {
      newData.license = null;
    }

    try {
      const resp = await fetch(`${url}/rest/v1/businesses?id=eq.${encodeURIComponent(biz.id)}`, {
        method: 'PATCH',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ data: newData }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      SaaS.showToast(days > 0 ? `☁️ Licencia +${days}d aplicada en Supabase.` : '☁️ Licencia revocada en Supabase.', 'success');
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
    document.getElementById('sbUrl').value = state.settings.supabaseUrl || '';
    document.getElementById('sbKey').value = sessionStorage.getItem(SB_SESSION_KEY) || '';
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
})();
