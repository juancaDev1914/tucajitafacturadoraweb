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
    mobileMenuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
    navLinks.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => navLinks.classList.remove('open'));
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
      <div class="pos-prod-card" data-add-mock="${p.id}">
        <div class="pos-prod-top">
          <span style="font-size:20px;">${p.emoji}</span>
          <span class="tiny muted">Stock ${p.stock}</span>
        </div>
        <div class="pos-prod-name">${p.name}</div>
        <div class="pos-prod-price">${SaaS.formatCOP(p.price)}</div>
      </div>`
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
      cartEl.innerHTML = '<div class="muted tiny" style="padding:12px 0;text-align:center;">Toca un producto para agregar</div>';
    } else {
      cartEl.innerHTML = mockCart
        .map(
          (item) => `
        <div class="pos-cart-row">
          <span>${item.emoji} ${item.name} <strong>×${item.qty}</strong></span>
          <strong>${SaaS.formatCOP(item.price * item.qty)}</strong>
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
      if (item) item.classList.toggle('open');
    });
  });

  // ================= MODAL SOLICITUD DE LICENCIA =================
  const modal = document.getElementById('checkoutModal');
  const form = document.getElementById('checkoutForm');
  const successBox = document.getElementById('checkoutSuccess');
  const reqPlan = document.getElementById('reqPlan');

  function openCheckout(planId) {
    if (!modal) return;
    if (planId && reqPlan) reqPlan.value = planId;
    if (form) {
      form.style.display = 'block';
      form.reset();
      if (planId && reqPlan) reqPlan.value = planId;
    }
    if (successBox) successBox.style.display = 'none';
    modal.classList.add('open');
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

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const state = SaaS.loadState();
      const planId = reqPlan.value;
      const plan = SaaS.DEFAULT_PLANS.find((p) => p.id === planId) || SaaS.DEFAULT_PLANS[1];

      const request = {
        id: 'req-' + Date.now(),
        businessName: document.getElementById('reqBusiness').value.trim(),
        ownerName: document.getElementById('reqOwner').value.trim(),
        email: document.getElementById('reqEmail').value.trim(),
        whatsapp: document.getElementById('reqWhatsapp').value.trim(),
        nit: document.getElementById('reqNit').value.trim() || 'No registrado',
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
      if (waBtn) waBtn.href = `https://wa.me/${waNumber}?text=${waText}`;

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
