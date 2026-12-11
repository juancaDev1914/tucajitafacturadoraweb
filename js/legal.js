/**
 * Lógica del Centro Legal — Tu Cajita Facturadora SaaS
 * Extraída de legal.html para cumplir con Content-Security-Policy (sin inline scripts).
 */
(function () {
  'use strict';

  const SaaS = window.CajitaSaaS;
  if (SaaS) {
    SaaS.initTheme();
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => SaaS.toggleTheme());
    });
  }

  const printBtn = document.getElementById('printLegalBtn');
  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  const validTabs = ['privacidad', 'terminos', 'dian', 'cookies', 'reembolsos'];

  function activateTab(tabId) {
    const target = validTabs.includes(tabId) ? tabId : 'privacidad';
    document.querySelectorAll('.legal-tab-btn').forEach((btn) => {
      const isActive = btn.dataset.legalTab === target;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    document.querySelectorAll('.legal-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'panel-' + target);
    });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', target);
      window.history.replaceState({}, '', url);
    } catch {
      // Ignorar en entornos file:// restringidos
    }
  }

  document.querySelectorAll('.legal-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.legalTab));
  });

  const params = new URLSearchParams(window.location.search);
  const hashTab = window.location.hash.replace('#', '');
  activateTab(params.get('tab') || hashTab || 'privacidad');
})();
