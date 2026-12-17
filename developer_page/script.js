(() => {
  'use strict';

  const reduceMotion = !!(
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  /* =========================================================
     1. RED TOPOGRAPHIC BACKGROUND (#topo)
     ========================================================= */
  function initTopo() {
    const canvas = document.getElementById('topo');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const CONFIG = {
      lineColor: [225, 10, 10],
      lineAlpha: 0.32,
      lineWidth: 1.1,
      levels: 9,
      cell: 14,
      scale: 0.0016,
      speed: 0.00006
    };

    let W = 0;
    let H = 0;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / CONFIG.cell) + 2;
      rows = Math.ceil(H / CONFIG.cell) + 2;
      field = new Float32Array(cols * rows);
    }

    function noise(x, y, t) {
      return (
        Math.sin(x * 1.00 + t * 1.3 + Math.sin(y * 0.7 + t)) * 0.55 +
        Math.sin(y * 1.20 - t * 1.1 + Math.cos(x * 0.8 - t * 0.7)) * 0.45 +
        Math.sin((x + y) * 0.65 + t * 0.9) * 0.35 +
        Math.cos((x - y) * 0.45 - t * 0.6 + Math.sin(x * 0.3)) * 0.30
      );
    }

    function buildField(t) {
      const s = CONFIG.scale * CONFIG.cell * 6;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          field[j * cols + i] = noise(i * s, j * s, t);
        }
      }
    }

    function drawLevel(level) {
      const c = CONFIG.cell;
      const lerp = (a, b) => (level - a) / (b - a);
      ctx.beginPath();

      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = field[j * cols + i];
          const b = field[j * cols + i + 1];
          const d = field[(j + 1) * cols + i];
          const e = field[(j + 1) * cols + i + 1];

          let idx = 0;
          if (a > level) idx |= 8;
          if (b > level) idx |= 4;
          if (e > level) idx |= 2;
          if (d > level) idx |= 1;
          if (idx === 0 || idx === 15) continue;

          const x = i * c;
          const y = j * c;
          const top = [x + lerp(a, b) * c, y];
          const right = [x + c, y + lerp(b, e) * c];
          const bottom = [x + lerp(d, e) * c, y + c];
          const left = [x, y + lerp(a, d) * c];

          const seg = (p, q) => {
            ctx.moveTo(p[0], p[1]);
            ctx.lineTo(q[0], q[1]);
          };

          switch (idx) {
            case 1: case 14: seg(left, bottom); break;
            case 2: case 13: seg(bottom, right); break;
            case 3: case 12: seg(left, right); break;
            case 4: case 11: seg(top, right); break;
            case 5: seg(top, left); seg(bottom, right); break;
            case 6: case 9: seg(top, bottom); break;
            case 7: case 8: seg(top, left); break;
            case 10: seg(top, right); seg(left, bottom); break;
          }
        }
      }
      ctx.stroke();
    }

    function frame(now = 0) {
      const t = now * CONFIG.speed * 60;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#040404';
      ctx.fillRect(0, 0, W, H);

      buildField(t);

      const [r, g, b] = CONFIG.lineColor;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${CONFIG.lineAlpha})`;
      ctx.lineWidth = CONFIG.lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (let k = 0; k < CONFIG.levels; k++) {
        const level = -1.1 + (2.2 * (k + 0.5)) / CONFIG.levels;
        drawLevel(level);
      }

      if (!reduceMotion) {
        requestAnimationFrame(frame);
      }
    }

    window.addEventListener('resize', resize, { passive: true });
    resize();
    requestAnimationFrame(frame);
  }

  /* =========================================================
     2. HERO DUAL-IMAGE REVEAL (portrait-2.png -> 3D_hero.png)
     ========================================================= */
  function initHeroReveal() {
    const stage = document.getElementById('revealStage');
    const canvas = document.getElementById('revealCanvas');
    const bottomImg = document.getElementById('bottomImg');
    if (!stage || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SETTINGS = {
      topImageSrc: 'portrait-2.png',
      alignX: 0,
      alignY: 0,
      alignScale: 1,
      cropX: 0.5,
      cropY: 0.15,
      brushRadius: 68,
      recoverySpeed: 0.16,
      strokeStep: 8
    };

    const topImg = new Image();
    topImg.src = SETTINGS.topImageSrc;

    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d');

    let boxW = 0;
    let boxH = 0;
    let lastX = null;
    let lastY = null;

    function applyBottomAlignment() {
      if (!bottomImg) return;
      bottomImg.style.setProperty('--vx', `${SETTINGS.alignX}px`);
      bottomImg.style.setProperty('--vy', `${SETTINGS.alignY}px`);
      bottomImg.style.setProperty('--vs', `${SETTINGS.alignScale}`);
    }

    function resizeStage() {
      applyBottomAlignment();
      const rect = stage.getBoundingClientRect();
      boxW = Math.max(1, rect.width);
      boxH = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(boxW * dpr);
      canvas.height = Math.round(boxH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      maskCanvas.width = Math.round(boxW * dpr);
      maskCanvas.height = Math.round(boxH * dpr);
      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawCoverImage(targetCtx, img, w, h) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (!iw || !ih) return;

      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (w - dw) * SETTINGS.cropX;
      const dy = (h - dh) * SETTINGS.cropY;
      targetCtx.drawImage(img, dx, dy, dw, dh);
    }

    function stamp(x, y) {
      const r = SETTINGS.brushRadius;
      const grad = maskCtx.createRadialGradient(x, y, r * 0.15, x, y, r);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      maskCtx.save();
      maskCtx.fillStyle = grad;
      maskCtx.beginPath();
      maskCtx.arc(x, y, r, 0, Math.PI * 2);
      maskCtx.fill();
      maskCtx.restore();
    }

    function strokeTo(x, y) {
      if (lastX !== null && lastY !== null) {
        const dist = Math.hypot(x - lastX, y - lastY);
        const steps = Math.max(1, Math.ceil(dist / SETTINGS.strokeStep));
        for (let i = 1; i <= steps; i++) {
          const ix = lastX + ((x - lastX) * i) / steps;
          const iy = lastY + ((y - lastY) * i) / steps;
          stamp(ix, iy);
        }
      } else {
        stamp(x, y);
      }
      lastX = x;
      lastY = y;
    }

    function updatePointer(clientX, clientY) {
      const r = stage.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      strokeTo(x, y);

      if (!reduceMotion) {
        const nx = (x / Math.max(1, r.width)) - 0.5;
        const ny = (y / Math.max(1, r.height)) - 0.5;
        stage.style.setProperty('--px', `${(nx * 10).toFixed(1)}px`);
        stage.style.setProperty('--py', `${(ny * 10).toFixed(1)}px`);
      }
    }

    function render() {
      ctx.clearRect(0, 0, boxW, boxH);

      if (topImg.complete && topImg.naturalWidth > 0) {
        drawCoverImage(ctx, topImg, boxW, boxH);

        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(maskCanvas, 0, 0, boxW, boxH);
        ctx.restore();
      }

      maskCtx.save();
      maskCtx.globalCompositeOperation = 'destination-out';
      maskCtx.fillStyle = `rgba(0, 0, 0, ${SETTINGS.recoverySpeed})`;
      maskCtx.fillRect(0, 0, boxW, boxH);
      maskCtx.restore();

      requestAnimationFrame(render);
    }

    stage.addEventListener('pointerenter', (e) => {
      const r = stage.getBoundingClientRect();
      lastX = e.clientX - r.left;
      lastY = e.clientY - r.top;
      updatePointer(e.clientX, e.clientY);
    });

    stage.addEventListener('pointermove', (e) => {
      updatePointer(e.clientX, e.clientY);
    });

    stage.addEventListener('pointerleave', () => {
      lastX = null;
      lastY = null;
      stage.style.setProperty('--px', '0px');
      stage.style.setProperty('--py', '0px');
    });

    window.addEventListener('resize', resizeStage, { passive: true });
    topImg.addEventListener('load', resizeStage);

    resizeStage();
    requestAnimationFrame(render);
  }

  /* =========================================================
     3. HIGHLIGHTS: FILTER TABS + RELIABLE SCROLL REVEAL
     ========================================================= */
  function initHighlights() {
    const buttons = document.querySelectorAll('.filter-btn');
    const cards = document.querySelectorAll('.work-card');

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;

        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        cards.forEach((card) => {
          const match = filter === 'all' || card.dataset.category === filter;
          card.classList.toggle('is-hidden', !match);
          if (match) {
            card.classList.add('is-visible');
          }
        });
      });
    });

    const revealItems = Array.from(document.querySelectorAll('.reveal-up'));

    function revealInView() {
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      revealItems.forEach((el) => {
        if (el.classList.contains('is-visible')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96 && rect.bottom > 0) {
          el.classList.add('is-visible');
        }
      });
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.02, rootMargin: '0px 0px -20px 0px' }
      );
      revealItems.forEach((el) => observer.observe(el));
    }

    window.addEventListener('scroll', revealInView, { passive: true });
    window.addEventListener('resize', revealInView, { passive: true });
    revealInView();
  }

  /* =========================================================
     4. FEEDBACK: LOAD SAVED & APPEND NEW SUBMISSIONS
     ========================================================= */
  function initFeedback() {
    const grid = document.getElementById('feedbackGrid');
    const form = document.getElementById('feedbackForm');
    const status = document.getElementById('fbStatus');
    if (!grid || !form) return;

    const STORAGE_KEY = 'site_feedback_items_v1';

    function makeStars(count) {
      const n = Math.max(1, Math.min(5, Number(count) || 5));
      return '★'.repeat(n) + '☆'.repeat(5 - n);
    }

    function createCard(item) {
      const card = document.createElement('article');
      card.className = 'fb-card reveal-up is-visible';

      const stars = document.createElement('div');
      stars.className = 'fb-card__stars';
      stars.setAttribute('aria-label', `${item.rating} out of 5 stars`);
      stars.textContent = makeStars(item.rating);

      const quote = document.createElement('p');
      quote.className = 'fb-card__quote';
      quote.textContent = `"${item.message}"`;

      const author = document.createElement('div');
      author.className = 'fb-card__author';

      const name = document.createElement('strong');
      name.className = 'fb-card__name';
      name.textContent = item.name;

      const role = document.createElement('span');
      role.className = 'fb-card__role';
      role.textContent = item.role || 'Client';

      author.append(name, role);
      card.append(stars, quote, author);
      return card;
    }

    function loadSaved() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      } catch {
        return [];
      }
    }

    function saveItems(items) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Ignore storage quota errors
      }
    }

    const saved = loadSaved();
    saved.forEach((item) => {
      grid.prepend(createCard(item));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const name = form.name.value.trim();
      const role = form.role.value.trim();
      const rating = Number(form.rating.value) || 5;
      const message = form.message.value.trim();
      if (!name || !message) return;

      const entry = { name, role, rating, message };
      const updated = [...loadSaved(), entry];
      saveItems(updated);

      grid.prepend(createCard(entry));
      form.reset();

      if (status) {
        status.textContent = 'Thank you! Your feedback has been added.';
        window.setTimeout(() => {
          status.textContent = '';
        }, 4000);
      }
    });
  }

  /* =========================================================
     5. SINGLE CLEAN BOOT
     ========================================================= */
  function bootAll() {
    initTopo();
    initHeroReveal();
    initHighlights();
    initFeedback();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAll, { once: true });
  } else {
    bootAll();
  }
})();