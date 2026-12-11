/**
 * Interactividad de la Landing Page SaaS — Tu Cajita Facturadora
 */
(function () {
  'use strict';

  const SaaS = window.CajitaSaaS;
  if (!SaaS) return;

  SaaS.initTheme();

  // Tema claro / oscuro
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => SaaS.toggleTheme());
  });

  // Menú móvil
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  if (mobileMenuBtn && navLinks) {
    mobileMenuBtn.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    });
    navLinks.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        navLinks.classList.remove('open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ================= PREVIEW POS INTERACTIVO =================
  const MOCK_PRODUCTS = [
    { id: 'p1', emoji: '🍚', name: 'Arroz Diana 1kg', price: 4200, stock: 90 },
    { id: 'p2', emoji: '🥛', name: 'Leche Entera 1L', price: 4600, stock: 24 },
    { id: 'p3', emoji: '🍞', name: 'Pan Tajado', price: 6500, stock: 12 },
    { id: 'p4', emoji: '☕', name: 'Café Molido 250g', price: 11800, stock: 18 },
  ];

  let mockCart = [
    { ...MOCK_PRODUCTS[0], qty: 2 },
    { ...MOCK_PRODUCTS[3], qty: 1 },
  ];

  function renderMockPOS() {
    const catalogEl = document.getElementById('mockCatalog');
    const cartEl = document.getElementById('mockCartItems');
    const totalEl = document.getElementById('mockCartTotal');
    if (!catalogEl || !cartEl || !totalEl) return;

    catalogEl.innerHTML = MOCK_PRODUCTS.map(
      (p) => `
      <button type="button" class="pos-prod-card" data-add-mock="${SaaS.escapeHtml(p.id)}">
        <div class="pos-prod-top">
          <span class="pos-prod-emoji">${SaaS.escapeHtml(p.emoji)}</span>
          <span class="pos-prod-stock">Stock ${SaaS.escapeHtml(String(p.stock))}</span>
        </div>
        <div class="pos-prod-name">${SaaS.escapeHtml(p.name)}</div>
        <div class="pos-prod-price">${SaaS.escapeHtml(SaaS.formatCOP(p.price))}</div>
      </button>`
    ).join('');

    catalogEl.querySelectorAll('[data-add-mock]').forEach((card) => {
      card.addEventListener('click', () => {
        const prod = MOCK_PRODUCTS.find((x) => x.id === card.dataset.addMock);
        if (!prod) return;
        const found = mockCart.find((i) => i.id === prod.id);
        if (found) found.qty += 1;
        else mockCart.push({ ...prod, qty: 1 });
        renderMockPOS();
      });
    });

    if (mockCart.length === 0) {
      cartEl.innerHTML = '<div class="pos-cart-empty">Toca un producto para agregar</div>';
    } else {
      cartEl.innerHTML = mockCart
        .map(
          (item) => `
        <div class="pos-cart-row">
          <span class="pos-cart-item-label">${SaaS.escapeHtml(item.emoji)} ${SaaS.escapeHtml(item.name)} <strong>×${SaaS.escapeHtml(String(item.qty))}</strong></span>
          <strong class="pos-cart-item-price">${SaaS.escapeHtml(SaaS.formatCOP(item.price * item.qty))}</strong>
        </div>`
        )
        .join('');
    }

    const total = mockCart.reduce((acc, i) => acc + i.price * i.qty, 0);
    totalEl.textContent = SaaS.formatCOP(total);
  }

  renderMockPOS();

  const mockClearBtn = document.getElementById('mockClearBtn');
  if (mockClearBtn) {
    mockClearBtn.addEventListener('click', () => {
      mockCart = [];
      renderMockPOS();
    });
  }

  const mockPayBtn = document.getElementById('mockPayBtn');
  if (mockPayBtn) {
    mockPayBtn.addEventListener('click', () => {
      const total = mockCart.reduce((acc, i) => acc + i.price * i.qty, 0);
      if (total <= 0) {
        SaaS.showToast('Agrega al menos un producto en el simulador.', 'warning');
        return;
      }
      SaaS.showToast(`✅ Venta simulada por ${SaaS.formatCOP(total)} · Ticket listo`, 'success');
      mockCart = [];
      renderMockPOS();
    });
  }

  // ================= FAQ ACORDEÓN =================
  document.querySelectorAll('.faq-q').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  // ================= MODAL SOLICITUD DE LICENCIA =================
  const modal = document.getElementById('checkoutModal');
  const form = document.getElementById('checkoutForm');
  const successBox = document.getElementById('checkoutSuccess');
  const reqPlan = document.getElementById('reqPlan');

  function openCheckout(planId) {
    if (!modal) return;
    if (form) {
      form.style.display = 'block';
      form.reset();
      if (planId && reqPlan) reqPlan.value = planId;
    }
    if (successBox) successBox.style.display = 'none';
    modal.classList.add('open');
    const firstInput = document.getElementById('reqBusiness');
    if (firstInput) setTimeout(() => firstInput.focus(), 60);
  }

  function closeCheckout() {
    if (modal) modal.classList.remove('open');
  }

  document.querySelectorAll('[data-select-plan]').forEach((btn) => {
    btn.addEventListener('click', () => openCheckout(btn.dataset.selectPlan));
  });

  const closeBtn = document.getElementById('closeCheckoutModal');
  const cancelBtn = document.getElementById('cancelCheckoutBtn');
  if (closeBtn) closeBtn.addEventListener('click', closeCheckout);
  if (cancelBtn) cancelBtn.addEventListener('click', closeCheckout);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeCheckout();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('open')) {
      closeCheckout();
    }
  });

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const businessName = document.getElementById('reqBusiness').value.trim().slice(0, 120);
      const ownerName = document.getElementById('reqOwner').value.trim().slice(0, 120);
      const email = document.getElementById('reqEmail').value.trim().slice(0, 160);
      const whatsappRaw = document.getElementById('reqWhatsapp').value.trim();
      const whatsappDigits = whatsappRaw.replace(/\D/g, '');
      const nit = document.getElementById('reqNit').value.trim().slice(0, 32) || 'No registrado';

      if (businessName.length < 2 || ownerName.length < 2) {
        SaaS.showToast('Ingresa un nombre de negocio y titular válidos.', 'warning');
        return;
      }
      if (whatsappDigits.length < 7 || whatsappDigits.length > 15) {
        SaaS.showToast('Ingresa un número de WhatsApp válido (7 a 15 dígitos).', 'warning');
        return;
      }

      const state = SaaS.loadState();
      const planId = reqPlan.value;
      const plan = SaaS.DEFAULT_PLANS.find((p) => p.id === planId) || SaaS.DEFAULT_PLANS[1];

      const request = {
        id: 'req-' + Date.now(),
        businessName,
        ownerName,
        email,
        whatsapp: whatsappDigits,
        nit,
        planId: plan.id,
        days: plan.days,
        price: plan.price,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      state.requests = state.requests || [];
      state.requests.unshift(request);
      SaaS.saveState(state);

      const waNumber = (state.settings.whatsapp || '573001234567').replace(/\D/g, '');
      const waText = encodeURIComponent(
        `Hola, quiero activar *Tu Cajita Facturadora*:\n` +
          `• Negocio: ${request.businessName}\n` +
          `• Titular: ${request.ownerName}\n` +
          `• Plan: ${plan.name} (${plan.days} días - ${SaaS.formatCOP(plan.price)})\n` +
          `• Correo: ${request.email}`
      );
      const waBtn = document.getElementById('whatsappOrderBtn');
      if (waBtn) waBtn.href = `https://wa.me/${encodeURIComponent(waNumber)}?text=${waText}`;

      form.style.display = 'none';
      if (successBox) successBox.style.display = 'block';
      SaaS.showToast('Solicitud guardada y enviada al Panel Admin SaaS.', 'success');
    });
  }

  // ================= BANNER DE COOKIES =================
  const cookieBanner = document.getElementById('cookieBanner');
  if (cookieBanner && !localStorage.getItem(SaaS.COOKIE_KEY)) {
    cookieBanner.classList.add('show');
  }

  function saveCookieChoice(choice) {
    localStorage.setItem(SaaS.COOKIE_KEY, JSON.stringify({ choice, date: new Date().toISOString() }));
    if (cookieBanner) cookieBanner.classList.remove('show');
    SaaS.showToast('Preferencia de cookies guardada.', 'info');
  }

  const acceptBtn = document.getElementById('cookieAcceptBtn');
  const essentialBtn = document.getElementById('cookieEssentialBtn');
  if (acceptBtn) acceptBtn.addEventListener('click', () => saveCookieChoice('all'));
  if (essentialBtn) essentialBtn.addEventListener('click', () => saveCookieChoice('essential'));
})();
