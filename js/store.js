/**
 * Capa de Estado y Utilidades Compartidas — Tu Cajita Facturadora SaaS
 * Conecta la Landing Page (solicitudes de plan) con el Panel Admin SaaS
 * y ofrece integración REST opcional con Supabase.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'cajita_saas_portal_v1';
  const THEME_KEY = 'cajita_saas_theme';
  const COOKIE_KEY = 'cajita_saas_cookie_consent_v1';
  const APP_URL = 'https://tu-cajita-facturadora.vercel.app';

  const DEFAULT_PLANS = [
    { id: 'mensual', name: 'Plan Mensual', days: 30, price: 39900, badge: '30 días' },
    { id: 'trimestral', name: 'Plan Trimestral', days: 90, price: 99900, badge: 'Más popular · Ahorra 17%' },
    { id: 'anual', name: 'Plan Anual', days: 365, price: 349000, badge: 'Mejor valor · Ahorra 27%' },
  ];

  function createSeedState() {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const secret = global.CajitaLicense ? global.CajitaLicense.DEFAULT_LICENSE_SECRET : 'CAJITA-POS-2026-LIC-KEY-9F4A7C2E';
    const gen = (d) => (global.CajitaLicense ? global.CajitaLicense.generateSerial(d, secret) : `CAJITA-${d}D-261211-DEMO01-AABBCCDDEEFF`);

    return {
      settings: {
        brandName: 'Tu Cajita Facturadora',
        appUrl: APP_URL,
        whatsapp: '573001234567',
        supportEmail: 'soporte@tucajitafacturadora.com',
        licenseSecret: secret,
        adminEmail: 'admin@tucajitafacturadora.com',
        adminPassword: 'AdminCajita2026!',
        supabaseUrl: '',
        supabaseServiceKey: '',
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
          pricePaid: 99900,
          serial: gen(90),
          status: 'active',
          createdAt: new Date(now - 22 * day).toISOString(),
          expiresAt: new Date(now + 68 * day).toISOString(),
          notes: 'Pago vía Nequi verificado',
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
          pricePaid: 39900,
          serial: gen(30),
          status: 'active',
          createdAt: new Date(now - 26 * day).toISOString(),
          expiresAt: new Date(now + 4 * day).toISOString(),
          notes: 'Próxima a renovar',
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
          pricePaid: 349000,
          serial: gen(365),
          status: 'active',
          createdAt: new Date(now - 45 * day).toISOString(),
          expiresAt: new Date(now + 320 * day).toISOString(),
          notes: 'Plan anual con capacitación inicial',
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
          pricePaid: 39900,
          serial: gen(30),
          status: 'active',
          createdAt: new Date(now - 35 * day).toISOString(),
          expiresAt: new Date(now - 5 * day).toISOString(),
          notes: 'Licencia vencida, recordatorio enviado',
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
          price: 99900,
          status: 'pending',
          createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings && Array.isArray(parsed.clients)) {
          return parsed;
        }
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Error guardando estado SaaS:', e);
    }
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
    const url = appUrl || APP_URL;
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
    const theme = saved || 'light';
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
    DEFAULT_PLANS,
    loadState,
    saveState,
    createSeedState,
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
