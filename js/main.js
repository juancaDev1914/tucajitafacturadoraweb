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

      // Guardar en Supabase (no bloquea la apertura de WhatsApp si el usuario está sin red)
      SaaS.supabaseInsert('license_requests', {
        business_name: request.businessName,
        owner_name: request.ownerName,
        email: request.email,
        whatsapp: request.whatsapp,
        nit: request.nit,
        plan_id: request.planId,
        days: request.days,
        price_cop: request.price,
        status: 'pending',
        consent_accepted: Boolean(document.getElementById('reqConsent')?.checked),
      });

      const waNumber = SaaS.normalizeWhatsappNumber(state.settings.whatsapp);
      const waText = encodeURIComponent(
        `🛒 *Nueva solicitud de licencia — Tu Cajita Facturadora*\n` +
          `• Negocio: ${request.businessName}\n` +
          `• Titular: ${request.ownerName}\n` +
          `• Plan: ${plan.name} (${plan.days} días - ${SaaS.formatCOP(plan.price)})\n` +
          `• WhatsApp cliente: ${request.whatsapp}\n` +
          `• Correo: ${request.email}\n` +
          `• NIT / Cédula: ${request.nit}\n\n` +
          `Quedo atento para realizar el pago y recibir mi serial de activación. 🙌`
      );
      const waUrl = `https://wa.me/${encodeURIComponent(waNumber)}?text=${waText}`;
      const waBtn = document.getElementById('whatsappOrderBtn');
      if (waBtn) waBtn.href = waUrl;

      form.style.display = 'none';
      if (successBox) successBox.style.display = 'block';

      // Abrir WhatsApp directamente al enviar (sin API) y mantener el botón por si el navegador bloquea ventanas emergentes
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      SaaS.showToast('Abriendo WhatsApp para enviar tu solicitud de licencia.', 'success');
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

  // ================= FEEDBACK =================
  const fbForm = document.getElementById('feedbackForm');
  const fbSuccess = document.getElementById('feedbackSuccess');
  const fbResetBtn = document.getElementById('fbResetBtn');
  const fbMailBtn = document.getElementById('fbMailBtn');
  const fbWaBtn = document.getElementById('fbWaBtn');
  let fbCategory = 'sugerencia';
  let fbRating = 5;

  const FB_LABELS = {
    sugerencia: 'Sugerencia',
    problema: 'Reportar problema',
    diseno: 'Diseño / Visual',
    otro: 'Otro',
  };

  document.querySelectorAll('[data-fb-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbCategory = btn.dataset.fbCat || 'sugerencia';
      document.querySelectorAll('[data-fb-cat]').forEach((el) => {
        const active = el === btn;
        el.classList.toggle('active', active);
        el.setAttribute('aria-checked', String(active));
      });
    });
  });

  document.querySelectorAll('[data-fb-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbRating = Math.min(5, Math.max(1, Number(btn.dataset.fbStar) || 5));
      document.querySelectorAll('[data-fb-star]').forEach((el) => {
        const val = Number(el.dataset.fbStar) || 0;
        el.classList.toggle('active', val <= fbRating);
        el.setAttribute('aria-checked', String(val === fbRating));
      });
    });
  });

  if (fbForm) {
    fbForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const message = (document.getElementById('fbMessage')?.value || '').trim();
      if (message.length < 5) {
        SaaS.showToast('Cuéntanos un poco más (mínimo 5 caracteres).', 'warning');
        return;
      }
      const name = (document.getElementById('fbName')?.value || '').trim();
      const email = (document.getElementById('fbEmail')?.value || '').trim();
      const entry = {
        id: 'fb-' + Date.now(),
        category: fbCategory,
        rating: fbRating,
        name: name || 'Visitante',
        email,
        message,
        createdAt: new Date().toISOString(),
      };

      const state = SaaS.loadState();
      state.feedback = Array.isArray(state.feedback) ? state.feedback : [];
      state.feedback.unshift(entry);
      if (state.feedback.length > 100) state.feedback = state.feedback.slice(0, 100);
      SaaS.saveState(state);

      // Guardar en Supabase (sin bloquear al usuario si falla la red)
      SaaS.supabaseInsert('web_feedback', {
        category: entry.category,
        rating: entry.rating,
        name: entry.name,
        email: entry.email,
        message: entry.message,
        source: 'web',
      });

      const label = FB_LABELS[fbCategory] || 'Feedback';
      const supportEmail = state.settings?.supportEmail || 'juanvalencia191410@gmail.com';
      const waNumber = SaaS.normalizeWhatsappNumber(state.settings?.whatsapp);
      const bodyText =
        `Categoría: ${label}\n` +
        `Calificación: ${fbRating}/5\n` +
        (name ? `Nombre/Negocio: ${name}\n` : '') +
        (email ? `Correo: ${email}\n` : '') +
        `\nMensaje:\n${message}`;

      if (fbMailBtn) {
        fbMailBtn.href =
          `mailto:${supportEmail}?subject=${encodeURIComponent(`[Feedback Web] ${label} (${fbRating}/5)`)}` +
          `&body=${encodeURIComponent(bodyText)}`;
      }
      if (fbWaBtn) {
        fbWaBtn.href = `https://wa.me/${encodeURIComponent(waNumber)}?text=${encodeURIComponent(bodyText)}`;
      }

      fbForm.style.display = 'none';
      if (fbSuccess) fbSuccess.style.display = 'flex';
      SaaS.showToast('¡Gracias por tu feedback!', 'success');
    });
  }

  if (fbResetBtn && fbForm && fbSuccess) {
    fbResetBtn.addEventListener('click', () => {
      fbForm.reset();
      fbRating = 5;
      fbCategory = 'sugerencia';
      document.querySelectorAll('[data-fb-cat]').forEach((el) => {
        const active = el.dataset.fbCat === 'sugerencia';
        el.classList.toggle('active', active);
        el.setAttribute('aria-checked', String(active));
      });
      document.querySelectorAll('[data-fb-star]').forEach((el) => {
        el.classList.add('active');
        el.setAttribute('aria-checked', String(el.dataset.fbStar === '5'));
      });
      fbSuccess.style.display = 'none';
      fbForm.style.display = 'flex';
    });
  }
})();
