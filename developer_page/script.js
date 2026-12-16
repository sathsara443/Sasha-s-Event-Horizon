/* =========================================================
   app.js — vanilla JS port of the compiled HomePage tree
   Sections: LoaderHelmetFill, HeroPortraitHelmetZoom,
   MetricsTrackDraw, ProductCarAeroScroll, GalleryScatterRun,
   SocialProofBrushMarquee, SocialFeedFan
   ========================================================= */
(function () {
  'use strict';

  var CDN = 'https://storage.googleapis.com/webild/default/templates/racing-driver/';
  var reduce = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function raf(fn) { return window.requestAnimationFrame(fn); }

  /* ---------------------------------------------------------
     DATA — every prop of the original components
     --------------------------------------------------------- */

  /* SocialProofBrushMarquee → items */
  var PARTNERS = [
    { name: 'IWC',       note: 'Schaffhausen', style: 'spaced'    },
    { name: 'Dior',                            style: 'serif'     },
    { name: 'lululemon',                       style: 'soft'      },
    { name: 'Monster',   note: 'Energy',       style: 'condensed' },
    { name: 'Bell',                            style: 'pill'      },
    { name: '+44',                             style: 'wide'      },
    { name: 'Almave',                          style: 'serif-caps'},
    { name: 'Mission',   note: '44',           style: 'caps'      }
  ];

  /* SocialFeedFan → items */
  var FEED = [
    { imageSrc: CDN + 'varsity-jacket-street-1600.webp', imageAlt: 'Street style in a varsity jacket',       href: 'https://instagram.com' },
    { imageSrc: CDN + 'neon-night-portrait-1600.webp',   imageAlt: 'Night portrait under neon lights',      href: 'https://instagram.com' },
    { imageSrc: CDN + 'paddock-smile-1600.webp',         imageAlt: 'Smiling in the paddock',                href: 'https://instagram.com' },
    { imageSrc: CDN + 'cockpit-seat-1600.webp',          imageAlt: 'In the cockpit of the Ferrari',          href: 'https://instagram.com' },
    { imageSrc: CDN + 'bulldog-at-home-1600.webp',       imageAlt: 'At home with his bulldog',              href: 'https://instagram.com' },
    { imageSrc: CDN + 'podium-celebration-1600.webp',    imageAlt: 'Celebrating on the podium',             href: 'https://instagram.com' },
    { imageSrc: CDN + 'grid-walk-1600.webp',             imageAlt: 'Walking onto the grid',                 href: 'https://instagram.com' }
  ];

  var FEED_ROT  = [-6, 3, -2, 1, -3, 4, -5];
  var FEED_LIFT = [20, 8, 0, 6, 12, 4, 18];

  /* ---------------------------------------------------------
     SocialProofBrushMarquee — render + clone for seamless loop
     --------------------------------------------------------- */
  function partnerNode(p) {
    var el = document.createElement('div');
    el.className = 'partner partner--' + p.style;

    var name = document.createElement('span');
    name.className = 'partner__name';
    name.textContent = p.name;
    el.appendChild(name);

    if (p.note) {
      var note = document.createElement('span');
      note.className = 'partner__note';
      note.textContent = p.note;
      el.appendChild(note);
    }
    return el;
  }

  function initMarquee() {
    var track = $('#marqueeTrack');
    if (!track) return;

    var frag = document.createDocumentFragment();
    PARTNERS.forEach(function (p) { frag.appendChild(partnerNode(p)); });
    track.appendChild(frag);

    /* second copy: identical width → translateX(-50%) loops perfectly */
    var clone = document.createDocumentFragment();
    PARTNERS.forEach(function (p) { clone.appendChild(partnerNode(p)); });
    track.appendChild(clone);
  }

  /* ---------------------------------------------------------
     SocialFeedFan — render the fanned feed cards
     --------------------------------------------------------- */
  function initFeed() {
    var fan = $('#socialFan');
    if (!fan) return;

    FEED.forEach(function (item, i) {
      var a = document.createElement('a');
      a.className = 'feed';
      a.href = item.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', item.imageAlt);
      a.style.setProperty('--rot', FEED_ROT[i % FEED_ROT.length] + 'deg');
      a.style.setProperty('--lift', FEED_LIFT[i % FEED_LIFT.length] + 'px');
      a.style.setProperty('--d', (i * 90) + 'ms');

      var img = document.createElement('img');
      img.src = item.imageSrc;
      img.alt = item.imageAlt;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 800;
      img.height = 1000;

      a.appendChild(img);
      fan.appendChild(a);
    });
  }

  /* ---------------------------------------------------------
     LoaderHelmetFill
     --------------------------------------------------------- */
  function initLoader() {
    var loader = $('#loader');
    var fill   = $('#loaderFill');
    var bar    = $('#loaderBar');
    var pct    = $('#loaderPct');
    var brand  = $('#loaderBrand');

    function finish() {
      if (!loader) return;
      if (brand) brand.classList.add('in');
      window.setTimeout(function () {
        loader.classList.add('done');
        document.body.classList.remove('is-loading');
        document.dispatchEvent(new CustomEvent('app:ready'));
        window.setTimeout(function () {
          if (loader.parentNode) loader.parentNode.removeChild(loader);
        }, 1000);
      }, reduce ? 120 : 520);
    }

    if (!loader) { finish(); return; }

    var duration = reduce ? 320 : 2200;
    var start = (window.performance && performance.now) ? performance.now() : Date.now();

    function tick(now) {
      var p = Math.min(1, (now - start) / duration);
      /* easeInOutCubic */
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      var v = Math.round(e * 100);

      if (fill) fill.style.height = v + '%';
      if (bar)  bar.style.width  = v + '%';
      if (pct)  pct.textContent  = String(v);

      if (p < 1) raf(tick);
      else finish();
    }
    raf(tick);
  }

  /* ---------------------------------------------------------
     Counters (MetricsTrackDraw + product stats)
     --------------------------------------------------------- */
  function animateCount(el) {
    if (el.getAttribute('data-counted') === '1') return;
    el.setAttribute('data-counted', '1');

    var to  = parseFloat(el.getAttribute('data-to') || '0');
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var out = el.querySelector('b');
    if (!out) return;

    if (reduce) { out.textContent = to.toFixed(dec); return; }

    var dur = 1600;
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();

    function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);          /* easeOutCubic */
      out.textContent = (to * e).toFixed(dec);
      if (p < 1) raf(tick);
      else out.textContent = to.toFixed(dec);
    }
    raf(tick);
  }

  /* ---------------------------------------------------------
     MetricsTrackDraw — stroke draw + travelling dot
     --------------------------------------------------------- */
  function drawTrack(fig) {
    var svgRoot = fig.querySelector('.track');
    var dot = fig.querySelector('.track__dot');
    if (!svgRoot) return;

    svgRoot.classList.add('drawn');
    fig.classList.add('drawn');

    if (dot && !reduce) {
      window.setTimeout(function () { dot.classList.add('run'); }, 1100);
    }
  }

  /* ---------------------------------------------------------
     Reveal / IntersectionObserver
     --------------------------------------------------------- */
  function initReveals() {
    var targets = $$('.reveal, .feed, .hero__card');

    function show(el) {
      var parent = el.parentElement;
      if (parent && el.classList.contains('reveal')) {
        var sibs = Array.prototype.filter.call(parent.children, function (c) {
          return c.classList.contains('reveal');
        });
        var i = sibs.indexOf(el);
        if (i > 0) el.style.setProperty('--d', (Math.min(i, 6) * 90) + 'ms');
      }

      el.classList.add('in');

      if (el.hasAttribute('data-counter')) animateCount(el);
      if (el.id === 'trackFig') drawTrack(el);
    }

    if (!('IntersectionObserver' in window)) {
      targets.forEach(show);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        show(entry.target);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });

    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     HeroPortraitHelmetZoom — pointer parallax + scroll zoom
     --------------------------------------------------------- */
  function initHero() {
    var hero     = $('#hero');
    var parallax = $('#heroParallax');
    var portrait = $('#heroPortrait');
    var helmet   = $('#heroHelmet');
    if (!hero || reduce) return;

    var mx = 0, my = 0, cx = 0, cy = 0;

    hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect();
      if (!r.width || !r.height) return;
      mx = (e.clientX - r.left) / r.width - 0.5;
      my = (e.clientY - r.top) / r.height - 0.5;
    });
    hero.addEventListener('mouseleave', function () { mx = 0; my = 0; });

    function loop() {
      cx += (mx - cx) * 0.075;
      cy += (my - cy) * 0.075;

      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var vh = window.innerHeight || 1;
      var ratio = Math.min(1, y / vh);

      if (parallax) {
        parallax.style.transform =
          'translate3d(' + (-cx * 26).toFixed(2) + 'px,' +
          (-cy * 18).toFixed(2) + 'px,0) scale(' + (1 + ratio * 0.06).toFixed(4) + ')';
      }
      if (portrait) {
        portrait.style.transform =
          'scale(' + (1.04 + ratio * 0.22).toFixed(4) + ') translate3d(' +
          (cx * 12).toFixed(2) + 'px,' + (cy * 8).toFixed(2) + 'px,0)';
      }
      if (helmet) {
        helmet.style.transform =
          'translate3d(' + (cx * 34).toFixed(2) + 'px,' +
          (cy * 22 - ratio * 60).toFixed(2) + 'px,0) scale(' +
          (1 + ratio * 0.55).toFixed(4) + ')';
      }

      raf(loop);
    }
    raf(loop);
  }

  /* ---------------------------------------------------------
     GalleryScatterRun — per-tile scroll scatter
     --------------------------------------------------------- */
  function initScatter() {
    var tiles = $$('[data-scatter]');
    if (!tiles.length || reduce) return;

    var vh = window.innerHeight || 1;

    tiles.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
      el.setAttribute('data-base', String(r.top + scrollY));
      el.setAttribute('data-h', String(el.offsetHeight));
    });

    var ticking = false;

    function apply() {
      ticking = false;
      vh = window.innerHeight || 1;
      var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;

      tiles.forEach(function (el) {
        var base  = parseFloat(el.getAttribute('data-base')) || 0;
        var h     = parseFloat(el.getAttribute('data-h')) || 0;
        var speed = parseFloat(el.getAttribute('data-speed')) || 0.15;

        var mid = base - scrollY + h / 2 - vh / 2;
        if (Math.abs(mid) > vh * 1.4) return;

        el.style.setProperty('--py', (-mid * speed).toFixed(1) + 'px');
      });
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      raf(apply);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    apply();
  }

  /* ---------------------------------------------------------
     ProductCarAeroScroll — 3D tilt on the model stage
     --------------------------------------------------------- */
  function initTilt() {
    var stage = $('#productStage');
    var tilt  = $('#productTilt');
    if (!stage || !tilt || reduce) return;

    stage.addEventListener('mousemove', function (e) {
      var r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform =
        'rotateY(' + (px * 10).toFixed(2) + 'deg) rotateX(' +
        (-py * 7).toFixed(2) + 'deg)';
    });

    stage.addEventListener('mouseleave', function () {
      tilt.style.transform = 'rotateY(0deg) rotateX(0deg)';
    });
  }

  /* ---------------------------------------------------------
     Hero caption — small “message” interaction
     --------------------------------------------------------- */
  function initCaption() {
    var btn = $('#heroCaption');
    if (!btn) return;

    var lines = [
      'Still I rise.',
      'Seven titles, one more chapter in red.',
      'Spa. Round 13. Full throttle.'
    ];
    var idx = 0;

    btn.addEventListener('click', function () {
      idx = (idx + 1) % lines.length;
      btn.querySelector('.hero__caption-dot').style.background =
        idx === 0 ? 'var(--red)' : 'var(--gold)';
      btn.lastChild.nodeValue = lines[idx];
    });
  }

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  function boot() {
    initMarquee();
    initFeed();
    initHero();
    initScatter();
    initTilt();
    initCaption();

    /* reveals start once the loader is gone (or immediately if absent) */
    var started = false;
    function startReveals() {
      if (started) return;
      started = true;
      initReveals();
    }

    document.addEventListener('app:ready', startReveals);

    /* safety net: never leave the page hidden */
    window.setTimeout(startReveals, 4000);

    initLoader();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
