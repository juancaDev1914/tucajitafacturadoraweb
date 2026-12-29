/**
 * Capa de Estado y Utilidades Compartidas — Tu Cajita Facturadora SaaS
 * Conecta la Landing Page (solicitudes de plan) con el Panel Admin SaaS
 * aplicando buenas prácticas de seguridad (sin credenciales hardcodeadas).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'cajita_saas_portal_v2';
  const LEGACY_STORAGE_KEY = 'cajita_saas_portal_v1';
  const THEME_KEY = 'cajita_saas_theme';
  const COOKIE_KEY = 'cajita_saas_cookie_consent_v1';
  const APP_URL = 'https://tu-cajita-facturadora.vercel.app';

  const DEFAULT_WHATSAPP = '573214197589';
  const DEFAULT_SUPPORT_EMAIL = 'juanvalencia191410@gmail.com';
  const SUPABASE_URL = 'https://buakvkujydoztdttdjtp.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_pgp804HbwCxHfKgXvLMsrg_h3uCQPQU';

  async function supabaseInsert(table, payload) {
    try {
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(payload),
      });
      return resp.ok;
    } catch (e) {
      console.warn(`Supabase insert (${table}) omitted:`, e);
      return false;
    }
  }

  const DEFAULT_PLANS = [
    { id: 'mensual', name: 'Plan Mensual', days: 30, price: 24900, badge: '30 días' },
    { id: 'trimestral', name: 'Plan Trimestral', days: 90, price: 59900, badge: 'Más popular · Ahorra 20%' },
    { id: 'anual', name: 'Plan Anual', days: 365, price: 199000, badge: 'Mejor valor · Ahorra 33%' },
  ];

  function createSeedState() {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    return {
      settings: {
        brandName: 'Tu Cajita Facturadora',
        appUrl: APP_URL,
        whatsapp: DEFAULT_WHATSAPP,
        supportEmail: DEFAULT_SUPPORT_EMAIL,
        licenseSecret: '',
        adminEmail: '',
        adminSalt: '',
        adminPasswordHash: '',
        supabaseUrl: '',
      },
      clients: [
        {
          id: 'cli-01',
          businessName: 'Minimercado La Esquina',
          ownerName: 'Carlos Ramírez',
          nit: '901.452.118-3',
          email: 'carlos@laesquina.co',
          whatsapp: '3104558899',
          planId: 'trimestral',
          days: 90,
          pricePaid: 59900,
          serial: 'CAJITA-90D-261119-DEMO01-000000000001',
          status: 'active',
          createdAt: new Date(now - 22 * day).toISOString(),
          expiresAt: new Date(now + 68 * day).toISOString(),
          notes: 'Pago vía Nequi verificado (ejemplo)',
        },
        {
          id: 'cli-02',
          businessName: 'Panadería El Trigo Dorado',
          ownerName: 'María Fernanda Gómez',
          nit: '52.884.120-1',
          email: 'trigo.dorado@gmail.com',
          whatsapp: '3157723411',
          planId: 'mensual',
          days: 30,
          pricePaid: 24900,
          serial: 'CAJITA-30D-261115-DEMO02-000000000002',
          status: 'active',
          createdAt: new Date(now - 26 * day).toISOString(),
          expiresAt: new Date(now + 4 * day).toISOString(),
          notes: 'Próxima a renovar (ejemplo)',
        },
        {
          id: 'cli-03',
          businessName: 'Ferretería Central del Valle',
          ownerName: 'Jorge Luis Castro',
          nit: '900.812.664-7',
          email: 'ventas@ferrecentral.co',
          whatsapp: '3009912345',
          planId: 'anual',
          days: 365,
          pricePaid: 199000,
          serial: 'CAJITA-365D-261027-DEMO03-000000000003',
          status: 'active',
          createdAt: new Date(now - 45 * day).toISOString(),
          expiresAt: new Date(now + 320 * day).toISOString(),
          notes: 'Plan anual con capacitación inicial (ejemplo)',
        },
        {
          id: 'cli-04',
          businessName: 'Cafetería Aroma Paisa',
          ownerName: 'Laura Valentina Ruiz',
          nit: '1.037.654.221',
          email: 'aromapaisa@hotmail.com',
          whatsapp: '3206612233',
          planId: 'mensual',
          days: 30,
          pricePaid: 24900,
          serial: 'CAJITA-30D-261106-DEMO04-000000000004',
          status: 'active',
          createdAt: new Date(now - 35 * day).toISOString(),
          expiresAt: new Date(now - 5 * day).toISOString(),
          notes: 'Licencia vencida, recordatorio enviado (ejemplo)',
        },
      ],
      requests: [
        {
          id: 'req-01',
          businessName: 'Droguería Salud Total',
          ownerName: 'Andrés Felipe Mejía',
          nit: '901.778.321-0',
          email: 'andres.mejia@saludtotal.co',
          whatsapp: '3112233445',
          planId: 'trimestral',
          days: 90,
          price: 59900,
          status: 'pending',
          createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
    };
  }

  function normalizeWhatsappNumber(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (!digits || digits === '573001234567') return DEFAULT_WHATSAPP;
    if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
    return digits;
  }

  function sanitizeStoredState(parsed) {
    // Limpiar cualquier clave sensible heredada de versiones anteriores
    if (parsed && parsed.settings) {
      delete parsed.settings.adminPassword;
      delete parsed.settings.supabaseServiceKey;
      // Reemplazar número de ejemplo legado por el WhatsApp real configurado
      parsed.settings.whatsapp = normalizeWhatsappNumber(parsed.settings.whatsapp);
      if (!parsed.settings.supportEmail || parsed.settings.supportEmail === 'soporte@tucajitafacturadora.com') {
        parsed.settings.supportEmail = DEFAULT_SUPPORT_EMAIL;
      }
    }
    return parsed;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = sanitizeStoredState(JSON.parse(raw));
        if (parsed && parsed.settings && Array.isArray(parsed.clients)) {
          return parsed;
        }
      }
      // Limpiar estado legado inseguro si existía
      if (localStorage.getItem(LEGACY_STORAGE_KEY)) {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    } catch (e) {
      console.warn('Error leyendo estado SaaS:', e);
    }
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(state) {
    try {
      const clone = JSON.parse(JSON.stringify(state));
      sanitizeStoredState(clone);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
    } catch (e) {
      console.warn('Error guardando estado SaaS:', e);
    }
  }

  function createSafeBackup(state) {
    const clone = JSON.parse(JSON.stringify(state));
    if (clone.settings) {
      delete clone.settings.adminPassword;
      delete clone.settings.adminPasswordHash;
      delete clone.settings.adminSalt;
      delete clone.settings.licenseSecret;
      delete clone.settings.supabaseServiceKey;
    }
    return clone;
  }

  function isSafeHttpsUrl(rawUrl) {
    try {
      const u = new URL(String(rawUrl || '').trim());
      return u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function sanitizeCsvCell(value) {
    let str = String(value == null ? '' : value);
    // Prevenir CSV Formula Injection (Excel / LibreOffice DDE)
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  function formatCOP(amount) {
    const n = Number(amount) || 0;
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(n);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function getClientStatus(client) {
    if (client.status === 'suspended') {
      return { code: 'suspended', label: 'Suspendida', badge: 'badge-neutral', daysLeft: 0 };
    }
    const now = Date.now();
    const exp = new Date(client.expiresAt).getTime();
    const diffDays = Math.ceil((exp - now) / (24 * 60 * 60 * 1000));
    if (diffDays <= 0) {
      return { code: 'expired', label: 'Vencida', badge: 'badge-danger', daysLeft: diffDays };
    }
    if (diffDays <= 7) {
      return { code: 'expiring', label: `Vence en ${diffDays}d`, badge: 'badge-warning', daysLeft: diffDays };
    }
    return { code: 'active', label: `Vigente (${diffDays}d)`, badge: 'badge-success', daysLeft: diffDays };
  }

  function buildWhatsAppMessage(client, appUrl) {
    const url = isSafeHttpsUrl(appUrl) ? appUrl : APP_URL;
    return [
      `🛒 *¡Hola ${client.ownerName || 'emprendedor'}!*`,
      `Tu licencia de *Tu Cajita Facturadora* para *${client.businessName}* está lista.`,
      ``,
      `🔑 *Serial de activación (${client.days} días):*`,
      `${client.serial}`,
      ``,
      `📌 *Pasos para activar:*`,
      `1. Entra a ${url}/registro (o si ya tienes cuenta, entra a Configuración → Licencia).`,
      `2. Pega tu serial y crea tu usuario y contraseña.`,
      `3. ¡Listo! Puedes instalarla como app en tu celular, tablet o PC y vender incluso sin internet.`,
      ``,
      `Cualquier duda, respóndenos por aquí. 🙌`,
    ].join('\n');
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const theme = saved === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeButtons(theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
    updateThemeButtons(next);
  }

  function updateThemeButtons(theme) {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.title = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    });
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  global.CajitaSaaS = {
    APP_URL,
    COOKIE_KEY,
    DEFAULT_WHATSAPP,
    DEFAULT_SUPPORT_EMAIL,
    DEFAULT_PLANS,
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    supabaseInsert,
    normalizeWhatsappNumber,
    loadState,
    saveState,
    createSeedState,
    createSafeBackup,
    isSafeHttpsUrl,
    sanitizeCsvCell,
    formatCOP,
    formatDate,
    getClientStatus,
    buildWhatsAppMessage,
    initTheme,
    toggleTheme,
    showToast,
    escapeHtml,
  };
})(window);
