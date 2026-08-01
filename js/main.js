/* ==========================================================================
   Di Napoli Sabores — main.js
   Módulos independentes, sem dependências externas.
   Cada init() é isolado: se um elemento não existir, o módulo apenas não roda.
   ========================================================================== */
(function () {
  'use strict';

  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const prefersReducedMotion =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Header: estado "grudado" ao rolar -------------------- */
  function initHeader() {
    const header = $('#header');
    if (!header) return;

    let ticking = false;
    const update = () => {
      header.classList.toggle('is-stuck', window.scrollY > 8);
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });

    update();
  }

  /* ---------- 2. Drawer mobile (com foco preso e Esc) ----------------- */
  function initDrawer() {
    const drawer = $('#drawer');
    const scrim  = $('#drawerScrim');
    const toggle = $('#navToggle');
    const close  = $('#drawerClose');
    if (!drawer || !scrim || !toggle) return;

    const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';
    let lastFocused = null;

    function open() {
      lastFocused = document.activeElement;
      scrim.hidden = false;
      // força reflow para a transição do scrim rodar
      void scrim.offsetWidth;

      drawer.classList.add('is-open');
      scrim.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      document.body.classList.add('is-locked');

      const first = $(FOCUSABLE, drawer);
      if (first) first.focus();
      document.addEventListener('keydown', onKeydown);
    }

    function shut() {
      drawer.classList.remove('is-open');
      scrim.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-locked');
      document.removeEventListener('keydown', onKeydown);

      // esconde o scrim só depois da transição terminar
      window.setTimeout(() => { scrim.hidden = true; }, 400);
      if (lastFocused) lastFocused.focus();
    }

    function onKeydown(e) {
      if (e.key === 'Escape') { shut(); return; }
      if (e.key !== 'Tab') return;

      // mantém o foco dentro do drawer enquanto ele está aberto
      const items = $$(FOCUSABLE, drawer).filter(el => el.offsetParent !== null);
      if (!items.length) return;

      const first = items[0];
      const last  = items[items.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }

    toggle.addEventListener('click', open);
    scrim.addEventListener('click', shut);
    if (close) close.addEventListener('click', shut);
    $$('a', drawer).forEach(link => link.addEventListener('click', shut));
  }

  /* ---------- 3. Reveal ao entrar na viewport ------------------------- */
  function initReveal() {
    const items = $$('[data-reveal]');
    if (!items.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    items.forEach(el => io.observe(el));
  }

  /* ---------- 4. Filtro de categorias do cardápio --------------------- */
  function initMenuFilter() {
    const toolbar = $('.menu__toolbar');
    const grid    = $('#menuGrid');
    if (!toolbar || !grid) return;

    const chips = $$('.chip', toolbar);
    const cards = $$('.card', grid);

    toolbar.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;

      const filter = chip.dataset.filter;

      chips.forEach(c => c.setAttribute('aria-selected', String(c === chip)));
      cards.forEach(card => {
        const match = filter === 'todos' || card.dataset.cat === filter;
        card.classList.toggle('is-hidden', !match);
      });
    });

    // Navegação por setas entre as abas (padrão ARIA de tablist)
    toolbar.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = chips.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      const next = e.key === 'ArrowRight'
        ? (i + 1) % chips.length
        : (i - 1 + chips.length) % chips.length;
      chips[next].focus();
      chips[next].click();
    });
  }

  /* ---------- 5. Contadores animados --------------------------------- */
  function initCounters() {
    const nums = $$('[data-count]');
    if (!nums.length) return;

    const render = (el, value) => {
      const dec = el.dataset.decimal;
      const suf = el.dataset.suffix || '';
      el.textContent = dec
        ? `${value},${dec}`
        : `${value}${suf}`;
    };

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      nums.forEach(el => render(el, Number(el.dataset.count)));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        io.unobserve(el);

        const target = Number(el.dataset.count);
        const DURATION = 1400;
        const start = performance.now();

        const tick = (now) => {
          const p = Math.min((now - start) / DURATION, 1);
          // easeOutExpo
          const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
          render(el, Math.round(target * eased));
          if (p < 1) requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
      });
    }, { threshold: 0.5 });

    nums.forEach(el => io.observe(el));
  }

  /* ---------- 6. Marquee: duplica o conteúdo para loop contínuo ------- */
  function initMarquee() {
    const track = $('#marqueeTrack');
    if (!track || prefersReducedMotion) return;
    track.innerHTML += track.innerHTML;
  }

  /* ---------- 7. Barra de pedido no mobile --------------------------- */
  function initOrderBar() {
    const bar = $('#orderBar');
    const hero = $('.hero');
    if (!bar || !hero || !('IntersectionObserver' in window)) return;

    // aparece assim que o hero sai de vista
    const io = new IntersectionObserver(([entry]) => {
      bar.classList.toggle('is-visible', !entry.isIntersecting);
    }, { threshold: 0, rootMargin: '-40% 0px 0px 0px' });

    io.observe(hero);
  }

  /* ---------- 8. Ano corrente no rodapé ------------------------------ */
  function initYear() {
    const el = $('#year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  /* ---------- Bootstrap ---------------------------------------------- */
  function init() {
    initHeader();
    initDrawer();
    initReveal();
    initMenuFilter();
    initCounters();
    initMarquee();
    initOrderBar();
    initYear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
