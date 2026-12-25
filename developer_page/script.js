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

/* ====== SECTION 1: HERO AREA - scroll with drawing signature ========================================================= */(() => {
  const track = document.getElementById('heroScrollTrack');
  const heroCard = document.getElementById('hero');
  const marqueeWrap = document.querySelector('.hero-bg-marquee');
  const marqueeTop = document.getElementById('marqueeTop');
  const marqueeBottom = document.getElementById('marqueeBottom');
  const signature = document.getElementById('heroSignature');

  if (!track || !heroCard) return;

  let ticking = false;

  function updateScrollAnimation() {
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    const progress = scrollable > 0
      ? Math.min(Math.max(-rect.top / scrollable, 0), 1)
      : 0;

    // 1. Hero section -> Card scale down (0 -> 0.55 progress)
    const cardP = Math.min(progress / 0.55, 1);
    const easedCard = 1 - Math.pow(1 - cardP, 3);
    const scale = 1 - easedCard * 0.42; // 1.0 -> 0.58
    const radius = easedCard * 28;      // 0px -> 28px

    heroCard.style.transform = `scale(${scale})`;
    heroCard.style.borderRadius = `${radius}px`;
    heroCard.style.borderColor = `rgba(56, 232, 255, ${easedCard * 0.28})`;
    heroCard.style.boxShadow = easedCard > 0.02
      ? `0 25px 70px rgba(0, 0, 0, 0.7), 0 0 40px rgba(29, 140, 248, ${easedCard * 0.22})`
      : 'none';

    // 2. Background text fade & move opposite ways
    if (marqueeWrap && marqueeTop && marqueeBottom) {
      marqueeWrap.style.opacity = Math.min(progress * 2.5, 1);
      const shift = progress * 35; // percentage move
      marqueeTop.style.transform = `translateX(${-10 + shift}%)`;
      marqueeBottom.style.transform = `translateX(${10 - shift}%)`;
    }

    // 3. Signature PNG left-to-right reveal (0.3 -> 0.9 progress)
    if (signature) {
      const sigP = Math.min(Math.max((progress - 0.3) / 0.6, 0), 1);
      const hideRight = (1 - sigP) * 100;
      signature.style.clipPath = `inset(0 ${hideRight}% 0 0)`;
      signature.style.opacity = sigP > 0 ? 1 : 0;
      signature.style.transform = `translateY(${(1 - sigP) * 16}px)`;
    }

    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateScrollAnimation);
      ticking = true;
    }
  }, { passive: true });

  window.addEventListener('resize', updateScrollAnimation, { passive: true });
  updateScrollAnimation();
})();

/* ====== SECTION 3: HIGHLIGHT AREA & GOOGLE SHEET LINK ========================================================= */
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycby4XF8EHG1mSqJlVKS_SC6xeKSC_24E8UIJjh4maiTC5fM-8HmuYDHbl0Soq9Ky7L0S/exec";
const INITIAL_LIMIT = 8;

let allItems = [];
let showingAll = false;
let selectedIndex = null;

const container = document.getElementById("cardsContainer");
const seeMoreBtn = document.getElementById("seeMoreBtn");

function createCard(item, index) {
  const card = document.createElement("article");
  card.className = "model-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-pressed", String(selectedIndex === index));

  if (selectedIndex === index) {
    card.classList.add("is-selected");
  }

  const content = document.createElement("div");
  content.className = "card-content";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = item.title || "Untitled";

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = item.description || "";

  const date = document.createElement("span");
  date.className = "card-date";
  date.textContent = item.date || "";

  content.append(title, desc, date);

  const imgWrap = document.createElement("div");
  imgWrap.className = "card-image-wrap";

  const img = document.createElement("img");
  img.src = item.image || "";
  img.alt = item.title || "3D Model";
  img.loading = "lazy";

  imgWrap.appendChild(img);
  card.append(content, imgWrap);

  const selectCard = () => {
    selectedIndex = selectedIndex === index ? null : index;
    renderCards();
  };

  card.addEventListener("click", selectCard);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectCard();
    }
  });

  return card;
}

function renderCards() {
  if (!container) return;
  container.innerHTML = "";

  if (!allItems.length) {
    container.innerHTML = `<p class="status-text">තවම models නැහැ.</p>`;
    if (seeMoreBtn) seeMoreBtn.style.display = "none";
    return;
  }

  const list = showingAll ? allItems : allItems.slice(0, INITIAL_LIMIT);
  list.forEach((item, index) => container.appendChild(createCard(item, index)));

  if (seeMoreBtn) {
    seeMoreBtn.style.display = allItems.length > INITIAL_LIMIT ? "inline-block" : "none";
    seeMoreBtn.textContent = showingAll ? "Show Less" : "See More";
  }
}

seeMoreBtn?.addEventListener("click", () => {
  showingAll = !showingAll;
  renderCards();
});

async function loadModelsFromSheet() {
  if (!container) return;

  try {
    const res = await fetch(WEB_APP_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    allItems = Array.isArray(data) ? data : [];
    selectedIndex = null;
    renderCards();
  } catch (err) {
    container.innerHTML = `<p class="status-text">Data load කරන්න බැරි වුණා.</p>`;
    console.error(err);
  }
}

loadModelsFromSheet();

