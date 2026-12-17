/* =========================================================
     SECTION 1: HERO AREA
  ========================================================= */

  /* ====== SECTION 1: HERO AREA - background animation ========================================================= */
  (() => {
  'use strict';

  function initHeroBackground() {
    const hero = document.getElementById('hero');
    const canvas = document.getElementById('demo-canvas');
    if (!hero || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let points = [];
    let rafId = null;
    let activeAnim = true;
    const target = { x: 0, y: 0 };

    function distSq(p1, p2) {
      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      return dx * dx + dy * dy;
    }

    function createPoints() {
      points = [];
      const stepX = Math.max(55, width / 20);
      const stepY = Math.max(55, height / 20);

      for (let x = 0; x < width + stepX; x += stepX) {
        for (let y = 0; y < height + stepY; y += stepY) {
          const px = x + Math.random() * stepX;
          const py = y + Math.random() * stepY;
          points.push({
            x: px,
            y: py,
            originX: px,
            originY: py,
            phaseX: Math.random() * Math.PI * 2,
            phaseY: Math.random() * Math.PI * 2,
            speedX: 0.0008 + Math.random() * 0.001,
            speedY: 0.0008 + Math.random() * 0.001,
            ampX: 20 + Math.random() * 30,
            ampY: 20 + Math.random() * 30,
            radius: 2 + Math.random() * 2,
            active: 0,
            closest: []
          });
        }
      }

      for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const near = [];
        for (let j = 0; j < points.length; j++) {
          if (i === j) continue;
          near.push({ pt: points[j], d: distSq(p1, points[j]) });
        }
        near.sort((a, b) => a.d - b.d);
        p1.closest = near.slice(0, 5).map((item) => item.pt);
      }
    }

    function resize() {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!target.x && !target.y) {
        target.x = width / 2;
        target.y = height / 2;
      }
      createPoints();
    }

    function onMove(e) {
      const rect = hero.getBoundingClientRect();
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
    }

    function onScroll() {
      const rect = hero.getBoundingClientRect();
      activeAnim = rect.bottom > 0 && rect.top < window.innerHeight;
    }

    function draw(now = 0) {
      if (activeAnim) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < points.length; i++) {
          const p = points[i];
          p.x = p.originX + Math.sin(now * p.speedX + p.phaseX) * p.ampX;
          p.y = p.originY + Math.cos(now * p.speedY + p.phaseY) * p.ampY;

          const d = Math.abs(distSq(target, p));
          if (d < 4000) {
            p.active = 0.35;
          } else if (d < 20000) {
            p.active = 0.14;
          } else if (d < 40000) {
            p.active = 0.05;
          } else {
            p.active = 0.015;
          }

          if (p.active > 0) {
            for (let k = 0; k < p.closest.length; k++) {
              const cPt = p.closest[k];
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(cPt.x, cPt.y);
              ctx.strokeStyle = `rgba(156, 217, 249, ${p.active})`;
              ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2, false);
            ctx.fillStyle = `rgba(156, 217, 249, ${Math.min(0.7, p.active * 1.8)})`;
            ctx.fill();
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    hero.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    resize();
    onScroll();
    rafId = requestAnimationFrame(draw);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeroBackground, { once: true });
  } else {
    initHeroBackground();
  }
})();

/* ====== SECTION 1: HERO AREA - hover vertex image ========================================================= */
const revealWrap = document.getElementById('heroRevealup');
const topImg = document.getElementById('heroRevealImg-up');
const bottomImg = document.getElementById('heroRevealImg');
const brushRadius = 85;

revealWrap?.addEventListener('pointermove', (e) => {
  const rect = revealWrap.getBoundingClientRect();
  const x = `${e.clientX - rect.left}px`;
  const y = `${e.clientY - rect.top}px`;

  topImg?.style.setProperty('--mx', x);
  topImg?.style.setProperty('--my', y);
  topImg?.style.setProperty('--r', `${brushRadius}px`);

  bottomImg?.style.setProperty('--rx', x);
  bottomImg?.style.setProperty('--ry', y);
  bottomImg?.style.setProperty('--r', `${brushRadius}px`);
});

revealWrap?.addEventListener('pointerleave', () => {
  topImg?.style.setProperty('--r', '0px');
  bottomImg?.style.setProperty('--r', '0px');
});