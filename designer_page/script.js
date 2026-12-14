/* ==========================================================
   1. Background Marquee & Pebbled Leather Texture
   ========================================================== */
(function () {
  "use strict";

  const root = document.getElementById("bgMarquee");
  if (!root) return;

  const word = root.getAttribute("data-text") || "DESIGNER";
  const rows = root.querySelectorAll(".bg-marquee__row");

  function fillRow(row) {
    row.innerHTML = "";

    const probe = document.createElement("span");
    probe.textContent = word;
    row.appendChild(probe);
    const wordW = probe.getBoundingClientRect().width || 1;

    const perGroup = Math.max(2, Math.ceil(window.innerWidth / wordW) + 1);
    let html = "";
    for (let i = 0; i < perGroup * 2; i++) {
      html += "<span>" + word + "</span>";
    }
    row.innerHTML = html;

    const groupW = wordW * perGroup;
    const speed = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--speed")) || 20;
    row.style.setProperty("--dur", (groupW / speed).toFixed(2) + "s");
  }

  function build() {
    for (let i = 0; i < rows.length; i++) {
      fillRow(rows[i]);
    }
  }

  function makeLeatherTile() {
    const size = 512;
    const cells = 36;
    const cell = size / cells;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(size, size);
    const d = img.data;

    let seed = 1337;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    const px = [];
    const py = [];
    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        px[gy * cells + gx] = (gx + 0.12 + rnd() * 0.76) * cell;
        py[gy * cells + gx] = (gy + 0.12 + rnd() * 0.76) * cell;
      }
    }

    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / cell);
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        let d1 = 1e9;
        let d2 = 1e9;
        let ox = 0;
        let oy = 0;

        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            let nx = cx + i;
            let ny = cy + j;
            let wx = 0;
            let wy = 0;
            if (nx < 0) { nx += cells; wx = -size; }
            else if (nx >= cells) { nx -= cells; wx = size; }
            if (ny < 0) { ny += cells; wy = -size; }
            else if (ny >= cells) { ny -= cells; wy = size; }

            const k = ny * cells + nx;
            const dx = x - (px[k] + wx);
            const dy = y - (py[k] + wy);
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
              ox = dx;
              oy = dy;
            } else if (dist < d2) {
              d2 = dist;
            }
          }
        }

        const edge = d2 - d1;
        let h = Math.min(1, edge / (cell * 0.22));
        h = h * h * (3 - 2 * h);

        const seam = (1 - h) * 0.38;
        const light = -(ox + oy) / (cell * 1.1);
        const shade = light * 0.10 * h;

        const o = (y * size + x) * 4;
        if (shade > 0 && seam < 0.1) {
          d[o] = 255;
          d[o + 1] = 252;
          d[o + 2] = 245;
          d[o + 3] = Math.min(255, shade * 255 * 1.1);
        } else {
          const a = seam + Math.max(0, -shade);
          d[o] = 92;
          d[o + 1] = 72;
          d[o + 2] = 44;
          d[o + 3] = Math.min(255, a * 255 * 0.55);
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL("image/png");
  }

  root.style.setProperty("--tex", "url(" + makeLeatherTile() + ")");

  let resizeTimer = null;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(build);
  } else {
    build();
  }

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 200);
  });
})();

/* ==========================================================
   2. Hero Portrait Glitch Effect
   ========================================================== */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }

  function Glitch(el, uid) {
    this.el = el;
    this.imgs = Array.from(el.querySelectorAll(".glitch__img"));
    if (this.imgs.length < 2) return;

    this.idx = 0;
    this.busy = false;
    this.frames = 9;
    this.stepMs = 55;
    this.sliceCount = 9;
    this.interval = parseInt(el.getAttribute("data-interval"), 10) || 0;
    this.autoTimer = null;

    this.buildFilter(uid);
    this.buildFx();
    this.bind();
    if (this.interval) this.auto();
  }

  Glitch.prototype.buildFilter = function (uid) {
    const id = "glitch-rgb-" + uid;
    this.filterId = id;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      '<filter id="' + id + '" x="-10%" y="0" width="120%" height="100%" color-interpolation-filters="sRGB">' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>' +
      '<feOffset in="r" dx="0" dy="0" result="ro"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>' +
      '<feOffset in="b" dx="0" dy="0" result="bo"/>' +
      '<feBlend in="ro" in2="g" mode="screen" result="rg"/>' +
      '<feBlend in="rg" in2="bo" mode="screen"/>' +
      "</filter>";
    this.el.appendChild(svg);
    const offs = svg.querySelectorAll("feOffset");
    this.offR = offs[0];
    this.offB = offs[1];
  };

  Glitch.prototype.buildFx = function () {
    this.fx = document.createElement("div");
    this.fx.className = "glitch__fx";
    this.fx.style.filter = "url(#" + this.filterId + ")";
    this.slices = [];
    for (let i = 0; i < this.sliceCount; i++) {
      const box = document.createElement("div");
      box.className = "glitch__slice";
      const img = document.createElement("img");
      img.alt = "";
      box.appendChild(img);
      this.fx.appendChild(box);
      this.slices.push({ box, img });
    }
    this.el.appendChild(this.fx);
  };

  Glitch.prototype.frame = function (p, from, to) {
    const W = this.el.clientWidth;
    const H = this.el.clientHeight;
    const n = this.slices.length;

    const weights = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      weights[i] = rnd(0.4, 1.6);
      sum += weights[i];
    }

    let y = 0;
    const power = Math.sin(p * Math.PI);
    const shift = W * 0.12 * power + 2;

    for (let i = 0; i < n; i++) {
      const h = (weights[i] / sum) * H;
      const s = this.slices[i];
      const useNext = Math.random() < p;
      const srcEl = useNext ? to : from;
      s.img.src = srcEl.currentSrc || srcEl.src;
      s.box.style.top = y + "px";
      s.box.style.height = Math.ceil(h) + 1 + "px";
      s.img.style.top = -y + "px";
      s.img.style.width = W + "px";
      s.img.style.height = H + "px";
      const moving = Math.random() < 0.55;
      s.box.style.transform = "translateX(" + (moving ? rnd(-shift, shift) : 0).toFixed(1) + "px)";
      y += h;
    }

    const split = rnd(3, 14) * power + 1;
    this.offR.setAttribute("dx", (-split).toFixed(1));
    this.offB.setAttribute("dx", split.toFixed(1));
    this.fx.style.filter =
      "url(#" + this.filterId + ") brightness(" + rnd(0.85, 1.35).toFixed(2) +
      ") contrast(" + rnd(1, 1.4).toFixed(2) + ")";
  };

  Glitch.prototype.run = function (onDone) {
    if (this.busy) {
      if (typeof onDone === "function") onDone();
      return;
    }

    const self = this;
    const from = this.imgs[this.idx];
    const nextIdx = (this.idx + 1) % this.imgs.length;
    const to = this.imgs[nextIdx];
    const frames = parseInt(from.getAttribute("data-frames"), 10) || this.frames;
    const stepMs = parseInt(from.getAttribute("data-step-ms"), 10) || this.stepMs;

    if (reduce) {
      this.swap(from, to, nextIdx);
      if (typeof onDone === "function") onDone();
      return;
    }

    this.busy = true;
    this.el.classList.add("is-glitching");
    let k = 0;

    (function step() {
      if (k >= frames) {
        self.swap(from, to, nextIdx);
        self.el.classList.remove("is-glitching");
        self.offR.setAttribute("dx", "0");
        self.offB.setAttribute("dx", "0");
        self.busy = false;
        if (typeof onDone === "function") onDone();
        return;
      }
      self.frame(k / (frames - 1), from, to);
      k++;
      setTimeout(step, stepMs + rnd(-15, 25));
    })();
  };

  Glitch.prototype.swap = function (from, to, nextIdx) {
    from.classList.remove("is-active");
    to.classList.add("is-active");
    this.idx = nextIdx;
  };

  Glitch.prototype.bind = function () {
    const self = this;
    const triggerManual = () => {
      if (self.busy) return;
      clearTimeout(self.autoTimer);
      self.run(() => {
        if (self.interval) self.scheduleNext();
      });
    };

    this.el.addEventListener("click", triggerManual);
    if (window.matchMedia("(hover: hover)").matches) {
      this.el.addEventListener("mouseenter", triggerManual);
    }
  };

  Glitch.prototype.scheduleNext = function () {
    const self = this;
    clearTimeout(self.autoTimer);
    const activeImg = self.imgs[self.idx];
    const stayMs = Math.max(400, (activeImg && parseInt(activeImg.getAttribute("data-stay-ms"), 10)) || self.interval);

    self.autoTimer = setTimeout(() => {
      if (document.hidden) {
        self.scheduleNext();
        return;
      }
      self.run(() => self.scheduleNext());
    }, stayMs);
  };

  Glitch.prototype.auto = function () {
    const self = this;
    let readyCount = 0;
    let started = false;

    const start = () => {
      if (started) return;
      started = true;
      self.scheduleNext();
    };

    this.imgs.forEach((img) => {
      if (img.complete) {
        readyCount++;
      } else {
        const onReady = () => {
          readyCount++;
          if (readyCount >= self.imgs.length) start();
        };
        img.addEventListener("load", onReady, { once: true });
        img.addEventListener("error", onReady, { once: true });
      }
    });

    if (readyCount >= this.imgs.length) {
      start();
    } else {
      setTimeout(start, 2500);
    }
  };

  document.querySelectorAll(".glitch").forEach((el, i) => new Glitch(el, i));
})();

/* ==========================================================
   3. Responsive Helpers & GSAP Scroll Animations
   ========================================================== */
function checkSizeLock() {
  document.body.classList.toggle("is-mobile-locked", window.innerWidth <= 600);
}

window.addEventListener("resize", checkSizeLock);
checkSizeLock();

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (!prefersReducedMotion) {
    const heroGlitch = document.querySelector(".hero .glitch");
    const heroSides = document.querySelectorAll(".hero__l, .hero__r");
    if (heroGlitch) {
      gsap.from(heroGlitch, { opacity: 0, duration: 0.9, ease: "power2.out", clearProps: "opacity" });
    }
    if (heroSides.length) {
      gsap.from(heroSides, {
        opacity: 0,
        y: 24,
        duration: 0.85,
        stagger: 0.14,
        delay: 0.15,
        ease: "power3.out",
        clearProps: "opacity,transform"
      });
    }
  }
}

const eras = document.querySelector(".Highlight");
const wipe = { p: 0 };
const FALLBACK_CREATIVE_TILTS = [-2.5, 2.2, -1.4, 2.6, -2.0];
window.mobileCreativeTlRef = { tl: null, st: null };

function getCreativeCardTilt(card, index) {
  const inlineTilt = card.style.getPropertyValue("--tilt");
  const computedTilt = inlineTilt || getComputedStyle(card).getPropertyValue("--tilt");
  const parsed = parseFloat(computedTilt);
  return Number.isFinite(parsed) ? parsed : FALLBACK_CREATIVE_TILTS[index % FALLBACK_CREATIVE_TILTS.length];
}

function addSequentialCardStack(tl, cards, startAt, cardDuration, cardGap) {
  let cursor = startAt;
  cards.forEach((card, idx) => {
    const tilt = getCreativeCardTilt(card, idx);
    gsap.set(card, { zIndex: idx + 1 });

    tl.fromTo(
      card,
      {
        y: () => Math.max(window.innerHeight * 0.95, 720),
        x: 0,
        rotation: tilt * 2.2,
        scale: 0.96
      },
      {
        y: 0,
        x: 0,
        rotation: tilt,
        scale: 1,
        duration: cardDuration,
        ease: "power2.out"
      },
      cursor
    );

    cursor += cardDuration + cardGap;
  });

  tl.to({}, { duration: 0.32 }, cursor);
  return cursor + 0.32;
}

function setWipeClip() {
  if (!eras) return;
  const p = wipe.p;
  const yRight = 100 - p * 120;
  const yLeft = yRight + (1 - p) * 14;
  eras.style.clipPath = `polygon(0 ${yLeft}%, 100% ${yRight}%, 100% 100%, 0 100%)`;
}

if (eras && window.gsap && window.ScrollTrigger) {
  let activeMatchMedia = null;
  let rebuildRaf = null;

  const setupScrollAnimations = () => {
    if (activeMatchMedia) {
      activeMatchMedia.revert();
      activeMatchMedia = null;
    }

    const mm = gsap.matchMedia();
    activeMatchMedia = mm;

    // Desktop (> 1024px): pinned #stack -> #categorySection -> #feedbacksSection
    mm.add("(min-width: 1025px)", () => {
      wipe.p = 0;
      setWipeClip();

      const heroCard = document.querySelector(".hero .card");
      const track = document.getElementById("highlightsTrack");
      const highlightBgWord = document.querySelector(".highlight-bg-word");
      const highlightYears = document.querySelector(".Highlight .years");
      const yearSpans = highlightYears ? Array.from(highlightYears.querySelectorAll("span")) : [];
      const creativeSection = document.querySelector(".Creative");
      const creativeInner = creativeSection ? creativeSection.querySelector(".creative__inner") : null;
      const creativeLines = creativeSection ? Array.from(creativeSection.querySelectorAll(".creative__line")) : [];
      const creativeCards = creativeSection ? Array.from(creativeSection.querySelectorAll(".creative-card")) : [];

      const getEras = () => (track ? Array.from(track.querySelectorAll(".era")) : []);
      const getTargetCard = () => document.querySelector(".highlight-card-1");
      const getCardCenterOffset = (el) => (el ? el.offsetLeft + el.offsetWidth / 2 : 0);

      const getStartTrackX = () => {
        const list = getEras();
        return list.length ? window.innerWidth / 2 - getCardCenterOffset(list[0]) : 0;
      };

      const getEndTrackX = () => {
        const list = getEras();
        return list.length ? window.innerWidth / 2 - getCardCenterOffset(list[list.length - 1]) : 0;
      };

      const setActiveCardByCenter = () => {
        const list = getEras();
        if (!list.length) return;
        const mid = window.innerWidth / 2;
        let closest = list[0];
        let minDist = Infinity;

        list.forEach((era) => {
          const rect = era.getBoundingClientRect();
          const dist = Math.abs(mid - (rect.left + rect.width / 2));
          if (dist < minDist) {
            minDist = dist;
            closest = era;
          }
        });

        const activeYear = closest.getAttribute("data-year") || "";
        list.forEach((era) => era.classList.toggle("is-active", era === closest));
        yearSpans.forEach((sp) => sp.classList.toggle("is-active", sp.textContent.trim() === activeYear));
      };

      if (track) {
        gsap.set(track, { x: getStartTrackX, opacity: 1, y: 0 });
        setActiveCardByCenter();
      }
      if (highlightBgWord) gsap.set(highlightBgWord, { opacity: 0.2, y: 36 });
      if (highlightYears) gsap.set(highlightYears, { opacity: 0, y: 12 });

      if (creativeSection && creativeInner) {
        gsap.set(creativeSection, { opacity: 0, pointerEvents: "none" });
        gsap.set(creativeInner, { scale: 1.32, y: 28, opacity: 0, transformOrigin: "center center" });
        creativeLines.forEach((line) => gsap.set(line, { "--dot-mix": 1 }));
      }

      let flyingCard = null;
      if (heroCard && getTargetCard()) {
        flyingCard = heroCard.cloneNode(true);
        flyingCard.classList.add("flying-highlight-card");
        document.body.appendChild(flyingCard);
        gsap.set(flyingCard, {
          position: "fixed",
          top: 0,
          left: 0,
          margin: 0,
          zIndex: 40,
          pointerEvents: "none",
          transformPerspective: 1200,
          transformOrigin: "center center",
          opacity: 0
        });
      }

      const syncTargetCardOpacity = (time) => {
        const target = getTargetCard();
        if (!track || !flyingCard) return;
        track.querySelectorAll(".era .card").forEach((card) => {
          card.style.opacity = card === target && time < 0.90 ? "0" : "1";
        });
      };

      syncTargetCardOpacity(0);

      const eraCount = getEras().length;
      const trackDuration = Math.max(1, eraCount - 1) * 0.78;
      const trackStart = 1.22;
      const trackEnd = trackStart + trackDuration;
      const creativeStart = trackEnd + 0.34;
      const cardsStart = creativeStart + 0.92;

      const tl = gsap.timeline({
        onUpdate() {
          syncTargetCardOpacity(this.time());
        },
        scrollTrigger: {
          trigger: "#stack",
          start: "top top",
          end: () => "+=" + Math.round(window.innerHeight * Math.max(3.2, tl.duration() * 0.85)),
          pin: true,
          scrub: 0.4,
          invalidateOnRefresh: true,
          onRefresh: () => {
            if (track) {
              gsap.set(track, { x: getStartTrackX });
              setActiveCardByCenter();
            }
            syncTargetCardOpacity(tl.time());
          }
        }
      });
      window.desktopStackTl = tl;

      tl.to(wipe, { p: 1, ease: "none", duration: 0.95, onUpdate: setWipeClip }, 0);

      if (highlightBgWord) {
        tl.to(highlightBgWord, { opacity: 1, y: 0, duration: 0.65, ease: "power2.out" }, 0.25);
      }
      if (highlightYears) {
        tl.to(highlightYears, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 0.48);
      }

      if (heroCard && flyingCard) {
        tl.fromTo(flyingCard, { opacity: 0 }, { opacity: 1, duration: 0.03, ease: "none" }, 0.02);
        tl.fromTo(
          flyingCard,
          {
            x: () => heroCard.getBoundingClientRect().left,
            y: () => heroCard.getBoundingClientRect().top,
            width: () => heroCard.getBoundingClientRect().width,
            height: () => heroCard.getBoundingClientRect().height,
            rotateY: 0,
            rotate: 0,
            scale: 1
          },
          {
            x: () => {
              const t = getTargetCard();
              return t ? window.innerWidth / 2 - t.getBoundingClientRect().width / 2 : 0;
            },
            y: () => {
              const t = getTargetCard();
              return t ? t.getBoundingClientRect().top : 0;
            },
            width: () => {
              const t = getTargetCard();
              return t ? t.getBoundingClientRect().width : 200;
            },
            height: () => {
              const t = getTargetCard();
              return t ? t.getBoundingClientRect().height : 260;
            },
            rotateY: 360,
            rotate: 0,
            scale: 1,
            ease: "power2.inOut",
            duration: 0.86
          },
          0.04
        );
        tl.fromTo(
          flyingCard,
          { opacity: 1 },
          { opacity: 0, duration: 0.04, ease: "none", immediateRender: false },
          0.90
        );
      }

      if (track && eraCount > 1) {
        tl.to(track, {
          x: getEndTrackX,
          ease: "none",
          duration: trackDuration,
          onUpdate: setActiveCardByCenter
        }, trackStart);
      }

      if (creativeSection && creativeInner) {
        if (track) {
          tl.to(track, { opacity: 0, y: -26, duration: 0.28, ease: "power2.in" }, creativeStart);
        }
        if (highlightBgWord) {
          tl.to(highlightBgWord, { opacity: 0, y: -20, duration: 0.26, ease: "power2.in" }, creativeStart);
        }
        if (highlightYears) {
          tl.to(highlightYears, { opacity: 0, y: 12, duration: 0.24, ease: "power2.in" }, creativeStart);
        }

        tl.fromTo(
          creativeSection,
          { opacity: 0, pointerEvents: "none" },
          { opacity: 1, pointerEvents: "auto", duration: 0.14, ease: "none" },
          creativeStart + 0.08
        );

        tl.fromTo(
          creativeInner,
          { scale: 1.32, y: 28, opacity: 0, transformOrigin: "center center" },
          { scale: 1, y: 0, opacity: 1, duration: 0.52, ease: "power3.out" },
          creativeStart + 0.10
        );

        if (creativeLines.length) {
          tl.to(creativeLines, {
            "--dot-mix": 0.14,
            duration: 0.48,
            stagger: 0.08,
            ease: "power2.out"
          }, creativeStart + 0.16);
        }

        if (creativeCards.length) {
          addSequentialCardStack(tl, creativeCards, cardsStart, 0.56, 0.14);
        } else {
          tl.to({}, { duration: 0.35 }, cardsStart);
        }
      }

      window.syncDesktopHighlightFlyer = () => {
        if (flyingCard && heroCard) {
          const heroImg = heroCard.querySelector("img");
          const flyImg = flyingCard.querySelector("img");
          if (heroImg && flyImg) {
            flyImg.src = heroImg.src;
            flyImg.alt = heroImg.alt || "";
          }
        }
        if (track) {
          gsap.set(track, { x: getStartTrackX });
          setActiveCardByCenter();
        }
        syncTargetCardOpacity(tl.time());
      };

      const cleanupStack = () => {
        if (flyingCard && flyingCard.parentNode) flyingCard.parentNode.removeChild(flyingCard);
        if (track) {
          track.querySelectorAll(".era .card").forEach((card) => { card.style.opacity = ""; });
          gsap.set(track, { clearProps: "opacity,y,x" });
        }
        if (highlightBgWord) gsap.set(highlightBgWord, { clearProps: "all" });
        if (highlightYears) gsap.set(highlightYears, { clearProps: "all" });
        if (creativeSection) gsap.set(creativeSection, { clearProps: "all" });
        if (creativeInner) gsap.set(creativeInner, { clearProps: "all" });
        if (creativeLines.length) gsap.set(creativeLines, { clearProps: "all" });
        if (creativeCards.length) gsap.set(creativeCards, { clearProps: "all" });
        delete window.syncDesktopHighlightFlyer;
        window.desktopStackTl = null;
      };

      // #categorySection pinned set-by-set scroll animation
      const categorySection = document.getElementById("categorySection");
      const bgWord = categorySection ? categorySection.querySelector(".category-bg-word") : null;
      const items = categorySection ? Array.from(categorySection.querySelectorAll(".category-item")) : [];
      const progressFill = document.querySelector("#categoryProgress .category-progress__bar i");
      const ticks = Array.from(document.querySelectorAll("#categoryProgress .category-progress__ticks span"));

      let cleanupCategory = () => {};
      if (categorySection && items.length) {
        gsap.set(items, { autoAlpha: 0, y: 55 });

        const setActiveTick = (activeIndex) => {
          ticks.forEach((tick, idx) => tick.classList.toggle("is-active", idx === activeIndex));
        };

        const segmentStep = 1.34;
        const enterDur = 0.42;
        const holdDur = 0.64;
        const exitDur = 0.36;
        const startOffset = 0.05;
        const totalCatDur = startOffset + (items.length - 1) * segmentStep + enterDur + holdDur + 0.35;

        const catTl = gsap.timeline({
          onUpdate() {
            const t = this.time();
            const activeIdx = Math.min(
              items.length - 1,
              Math.max(0, Math.floor((t - startOffset + 0.18) / segmentStep))
            );
            setActiveTick(activeIdx);
          },
          scrollTrigger: {
            trigger: categorySection,
            start: "top top",
            end: () => "+=" + Math.round(window.innerHeight * (items.length * 1.15 + 0.6)),
            pin: true,
            pinSpacing: true,
            scrub: 0.6,
            invalidateOnRefresh: true
          }
        });

        if (bgWord) {
          catTl.from(bgWord, { opacity: 0, scale: 0.92, duration: 0.35, ease: "power2.out" }, 0);
        }

        if (progressFill) {
          catTl.to(progressFill, {
            scaleY: 1,
            duration: totalCatDur - startOffset,
            ease: "none"
          }, startOffset);
        }

        items.forEach((item, idx) => {
          const startPos = startOffset + idx * segmentStep;
          const cards = Array.from(item.querySelectorAll(".cat-card"));

          catTl.fromTo(
            item,
            { autoAlpha: 0, y: 55 },
            { autoAlpha: 1, y: 0, duration: enterDur, ease: "power2.out" },
            startPos
          );

          if (cards.length) {
            catTl.fromTo(
              cards,
              { y: 28, scale: 0.96 },
              { y: 0, scale: 1, stagger: 0.045, duration: enterDur, ease: "power2.out" },
              startPos
            );
          }

          if (idx < items.length - 1) {
            catTl.to(
              item,
              { autoAlpha: 0, y: -55, duration: exitDur, ease: "power2.in" },
              startPos + enterDur + holdDur
            );
          } else {
            catTl.to({}, { duration: 0.35 }, startPos + enterDur + holdDur);
          }
        });

        cleanupCategory = () => {
          if (bgWord) gsap.set(bgWord, { clearProps: "all" });
          if (progressFill) gsap.set(progressFill, { clearProps: "all" });
          gsap.set(items, { clearProps: "all" });
          items.forEach((item) => gsap.set(item.querySelectorAll(".cat-card"), { clearProps: "y,scale" }));
        };
      }

      // #feedbacksSection scroll reveal
      let cleanupFeedbacks = () => {};
      const fbSection = document.getElementById("feedbacksSection");
      if (fbSection && !prefersReducedMotion) {
        const fbHeader = fbSection.querySelector(".feedbacks__header");
        const fbList = document.getElementById("feedbacksList");
        const fbEmpty = document.getElementById("feedbacksEmpty");
        const fbMore = document.getElementById("feedbacksSeeMore");
        const fbForm = document.getElementById("feedbacksForm");
        const topTargets = [fbHeader, fbList, fbEmpty, fbMore].filter(Boolean);

        if (topTargets.length) {
          gsap.set(topTargets, { y: 28, opacity: 0 });
          gsap.to(topTargets, {
            y: 0,
            opacity: 1,
            stagger: 0.09,
            duration: 0.65,
            ease: "power2.out",
            scrollTrigger: {
              trigger: fbSection,
              start: "top 86%",
              end: "top 38%",
              scrub: 0.7,
              invalidateOnRefresh: true
            }
          });
        }

        if (fbForm) {
          gsap.set(fbForm, { y: 30, opacity: 0 });
          gsap.to(fbForm, {
            y: 0,
            opacity: 1,
            duration: 0.7,
            ease: "power2.out",
            scrollTrigger: {
              trigger: fbForm,
              start: "top 92%",
              end: "top 64%",
              scrub: 0.7,
              invalidateOnRefresh: true
            }
          });
        }

        const allFbTargets = topTargets.concat(fbForm ? [fbForm] : []);
        cleanupFeedbacks = () => gsap.set(allFbTargets, { clearProps: "y,opacity" });
      }

      return () => {
        cleanupStack();
        cleanupCategory();
        cleanupFeedbacks();
      };
    });

    // Tablet & Mobile (<= 1024px): snap slider + dots + conditional Creative card stack
    mm.add("(max-width: 1024px)", () => {
      eras.style.clipPath = "none";

      const track = document.getElementById("highlightsTrack");
      const dotsWrap = document.getElementById("highlightDots");
      const creativeSection = document.querySelector(".Creative");
      const creativeInner = creativeSection ? creativeSection.querySelector(".creative__inner") : null;
      const creativeLines = creativeSection ? Array.from(creativeSection.querySelectorAll(".creative__line")) : [];
      const creativeCards = creativeSection ? Array.from(creativeSection.querySelectorAll(".creative-card")) : [];

      if (creativeSection) {
        if (creativeInner) {
          gsap.fromTo(
            creativeInner,
            { scale: 1.18, y: 24, opacity: 0.25, transformOrigin: "center center" },
            {
              scale: 1,
              y: 0,
              opacity: 1,
              ease: "power2.out",
              scrollTrigger: {
                trigger: creativeSection,
                start: "top 85%",
                end: "top 20%",
                scrub: 0.8,
                invalidateOnRefresh: true
              }
            }
          );
        }

        if (creativeLines.length) {
          gsap.fromTo(
            creativeLines,
            { "--dot-mix": 0.85 },
            {
              "--dot-mix": 0.14,
              stagger: 0.08,
              ease: "power2.out",
              scrollTrigger: {
                trigger: creativeSection,
                start: "top 80%",
                end: "top 15%",
                scrub: 0.8,
                invalidateOnRefresh: true
              }
            }
          );
        }

        if (creativeCards.length) {
          creativeSection.classList.add("has-card-stack");
          const mobileCreativeTl = gsap.timeline({
            scrollTrigger: {
              trigger: creativeSection,
              start: "top top",
              end: () => "+=" + Math.round(window.innerHeight * (0.95 + creativeCards.length * 0.82)),
              pin: true,
              pinSpacing: true,
              anticipatePin: 1,
              scrub: 0.4,
              invalidateOnRefresh: true
            }
          });

          window.mobileCreativeTlRef.tl = mobileCreativeTl;
          window.mobileCreativeTlRef.st = mobileCreativeTl.scrollTrigger;

          addSequentialCardStack(mobileCreativeTl, creativeCards, 0.14, 0.62, 0.12);
        } else {
          creativeSection.classList.remove("has-card-stack");
        }
      }

      if (!track || !dotsWrap) {
        return () => {
          if (creativeSection) creativeSection.classList.remove("has-card-stack");
          if (creativeInner) gsap.set(creativeInner, { clearProps: "all" });
          if (creativeLines.length) gsap.set(creativeLines, { clearProps: "all" });
          if (creativeCards.length) gsap.set(creativeCards, { clearProps: "all" });
          window.mobileCreativeTlRef.tl = null;
          window.mobileCreativeTlRef.st = null;
        };
      }

      gsap.set(track, { clearProps: "transform" });

      let isProgrammaticScroll = false;
      const getCards = () => Array.from(track.querySelectorAll(".era"));

      const updateActiveSlide = (activeIndex) => {
        const cards = getCards();
        const dots = Array.from(dotsWrap.querySelectorAll(".highlight-dot"));
        cards.forEach((card, idx) => card.classList.toggle("is-active", idx === activeIndex));
        dots.forEach((dot, idx) => {
          dot.classList.toggle("is-active", idx === activeIndex);
          dot.setAttribute("aria-selected", idx === activeIndex ? "true" : "false");
        });
      };

      const buildDots = () => {
        const cards = getCards();
        dotsWrap.innerHTML = "";
        cards.forEach((_, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "highlight-dot" + (idx === 0 ? " is-active" : "");
          btn.setAttribute("aria-label", `Highlight ${idx + 1}`);
          btn.setAttribute("aria-selected", idx === 0 ? "true" : "false");

          btn.addEventListener("click", () => {
            const targetCard = getCards()[idx];
            if (!targetCard) return;
            isProgrammaticScroll = true;
            updateActiveSlide(idx);
            targetCard.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
            setTimeout(() => { isProgrammaticScroll = false; }, 450);
          });

          dotsWrap.appendChild(btn);
        });
        updateActiveSlide(0);
      };

      const detectClosestCard = () => {
        if (isProgrammaticScroll) return;
        const cards = getCards();
        if (!cards.length) return;
        const trackRect = track.getBoundingClientRect();
        const trackCenter = trackRect.left + trackRect.width / 2;

        let closestIdx = 0;
        let minDist = Infinity;
        cards.forEach((card, idx) => {
          const r = card.getBoundingClientRect();
          const dist = Math.abs(trackCenter - (r.left + r.width / 2));
          if (dist < minDist) {
            minDist = dist;
            closestIdx = idx;
          }
        });
        updateActiveSlide(closestIdx);
      };

      let scrollRaf = null;
      const onTrackScroll = () => {
        if (scrollRaf) cancelAnimationFrame(scrollRaf);
        scrollRaf = requestAnimationFrame(detectClosestCard);
      };

      track.addEventListener("scroll", onTrackScroll, { passive: true });
      window.addEventListener("resize", detectClosestCard);

      window.syncMobileHighlightSlider = () => {
        buildDots();
        track.scrollTo({ left: 0, behavior: "instant" });
      };

      buildDots();

      return () => {
        track.removeEventListener("scroll", onTrackScroll);
        window.removeEventListener("resize", detectClosestCard);
        if (scrollRaf) cancelAnimationFrame(scrollRaf);
        delete window.syncMobileHighlightSlider;
        if (creativeSection) creativeSection.classList.remove("has-card-stack");
        if (creativeInner) gsap.set(creativeInner, { clearProps: "all" });
        if (creativeLines.length) gsap.set(creativeLines, { clearProps: "all" });
        if (creativeCards.length) gsap.set(creativeCards, { clearProps: "all" });
        window.mobileCreativeTlRef.tl = null;
        window.mobileCreativeTlRef.st = null;
      };
    });

    // Tablet & Mobile (<= 1024px): Category horizontal carousel + dots
    mm.add("(max-width: 1024px)", () => {
      const catTrack = document.getElementById("categoryTrack");
      const catDotsWrap = document.getElementById("categoryDots");
      const mobileViewBtn = document.getElementById("categoryMobileViewBtn");
      if (!catTrack || !catDotsWrap) return () => {};

      const catItems = Array.from(catTrack.querySelectorAll(".category-item"));
      if (!catItems.length) return () => {};

      let activeCatIdx = 0;
      let isProgScroll = false;

      const updateCategorySlide = (idx) => {
        activeCatIdx = Math.max(0, Math.min(catItems.length - 1, idx));
        const dots = Array.from(catDotsWrap.querySelectorAll(".category-dot"));
        catItems.forEach((item, i) => item.classList.toggle("is-active", i === activeCatIdx));
        dots.forEach((dot, i) => {
          dot.classList.toggle("is-active", i === activeCatIdx);
          dot.setAttribute("aria-selected", i === activeCatIdx ? "true" : "false");
        });
      };

      catDotsWrap.innerHTML = "";
      catItems.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "category-dot" + (idx === 0 ? " is-active" : "");
        const titleEl = item.querySelector("h3");
        btn.setAttribute("aria-label", titleEl ? titleEl.textContent : `Category ${idx + 1}`);
        btn.setAttribute("aria-selected", idx === 0 ? "true" : "false");

        btn.addEventListener("click", () => {
          isProgScroll = true;
          updateCategorySlide(idx);
          item.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          setTimeout(() => { isProgScroll = false; }, 450);
        });

        catDotsWrap.appendChild(btn);
      });

      const detectCategorySlide = () => {
        if (isProgScroll) return;
        const trackRect = catTrack.getBoundingClientRect();
        const center = trackRect.left + trackRect.width / 2;
        let bestIdx = 0;
        let bestDist = Infinity;

        catItems.forEach((item, idx) => {
          const r = item.getBoundingClientRect();
          const d = Math.abs(center - (r.left + r.width / 2));
          if (d < bestDist) {
            bestDist = d;
            bestIdx = idx;
          }
        });

        updateCategorySlide(bestIdx);
      };

      let catRaf = null;
      const onCatScroll = () => {
        if (catRaf) cancelAnimationFrame(catRaf);
        catRaf = requestAnimationFrame(detectCategorySlide);
      };

      const onMobileViewClick = () => {
        const activeItem = catItems[activeCatIdx];
        const key = activeItem && activeItem.getAttribute("data-category");
        if (key && typeof window.openCategoryModal === "function") {
          window.openCategoryModal(key);
        }
      };

      catTrack.addEventListener("scroll", onCatScroll, { passive: true });
      window.addEventListener("resize", detectCategorySlide);
      if (mobileViewBtn) mobileViewBtn.addEventListener("click", onMobileViewClick);
      updateCategorySlide(0);

      return () => {
        catTrack.removeEventListener("scroll", onCatScroll);
        window.removeEventListener("resize", detectCategorySlide);
        if (mobileViewBtn) mobileViewBtn.removeEventListener("click", onMobileViewClick);
        if (catRaf) cancelAnimationFrame(catRaf);
      };
    });

    // Lower sections (Contact, Workflow, Footer) subtle reveals & parallax via ScrollTrigger
    mm.add("all", () => {
      if (prefersReducedMotion) return () => {};

      const cleanups = [];
      const revealGroups = [
        { parent: ".contact-section", items: ".contact-header, .contact-card, .social-link" },
        { parent: ".workflow-section", items: ".wf-header, .wf-step-inner, .wf-create-grid" },
        { parent: ".site-footer", items: ".ft-signoff, .ft-horizon-wrap, .ft-nav, .ft-bottom-row, .ft-closing" }
      ];

      revealGroups.forEach((group) => {
        const container = document.querySelector(group.parent);
        if (!container) return;
        const els = Array.from(container.querySelectorAll(group.items));
        if (!els.length) return;

        els.forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 22, transition: "none" },
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: "power2.out",
              clearProps: "opacity,transform,transition",
              scrollTrigger: {
                trigger: el,
                start: "top 90%",
                once: true
              }
            }
          );
        });

        cleanups.push(() => gsap.set(els, { clearProps: "opacity,transform,transition" }));
      });

      return () => cleanups.forEach((fn) => fn());
    });
  };

  setupScrollAnimations();

  window.rebuildScrollAnimations = () => {
    if (rebuildRaf) cancelAnimationFrame(rebuildRaf);
    rebuildRaf = requestAnimationFrame(() => {
      rebuildRaf = null;
      setupScrollAnimations();
      ScrollTrigger.refresh();
    });
  };
}

/* ==========================================================
   4. Google Sheets / Apps Script Backends
   ========================================================== */
const HIGHLIGHTS_API_URL = "https://script.google.com/macros/s/AKfycbxjTIQX0gAjgkjNpCfe6X-X6JCK5WhGFpP3eI3HJ11OCiPrTD-8Gzy2J_2SxbUcdgmB1g/exec";
const CREATIVE_CARDS_API_URL = "https://script.google.com/macros/s/AKfycbzIOvm2_T_XlgUg62JW--ubiYQ7nU9Se3RW0YdPqpzM3jcnLHKCxHgtFXu0l0yxUVtH/exec";
const CATEGORY_API_URL = "https://script.google.com/macros/s/AKfycbyRjNs8oJ_GC2vhvxJu7P_5v792LvksxQDf3hy2hBxVKhPryvGjxEympTKe0C5rAwsv/exec";
const FEEDBACKS_API_URL = "https://script.google.com/macros/s/AKfycbwEZ-blpIvwYIgci5MYs4RbUDRK0Z2gXHjt1XUqfVYtVS9fLlRDwS7Fpn1WQPM6vwPH/exec";

function extractDriveFileId(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  const byPath = trimmed.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  if (byPath) return byPath[1];
  const byQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (byQuery) return byQuery[1];
  if (/^[a-zA-Z0-9_-]{25,}$/.test(trimmed)) return trimmed;
  return "";
}

function resolveDriveImageUrl(rawUrl, size = "w1200") {
  const fileId = extractDriveFileId(rawUrl);
  if (fileId) {
    return {
      primary: `https://drive.google.com/thumbnail?id=${fileId}&sz=${size}`,
      fallback: `https://lh3.googleusercontent.com/d/${fileId}=${size}`
    };
  }
  return { primary: rawUrl || "", fallback: "" };
}

function attachImageWithDriveFallback(img, rawUrl, altText) {
  const resolved = resolveDriveImageUrl(rawUrl);
  img.src = resolved.primary;
  img.alt = altText || "";
  img.loading = "lazy";
  if (resolved.fallback) {
    img.addEventListener("error", () => {
      if (img.dataset.fallbackTried) return;
      img.dataset.fallbackTried = "1";
      img.src = resolved.fallback;
    });
  }
}

/* ---------- 4A. Live Highlights Loader ---------- */
function addHighlightCardToFront({ year, title, subtitle, description, imageUrl, updateHeroCard = true }) {
  const track = document.getElementById("highlightsTrack");
  if (!track) return;

  const safeYear = year || "2026";
  const safeTitle = title || `${safeYear} HIGHLIGHT`;
  const safeSubtitle = subtitle || `${safeYear} · NEW ENTRY`;
  const safeDesc = description || "Latest project highlight added to the timeline.";

  if (updateHeroCard && imageUrl) {
    const heroImg = document.querySelector(".hero__l .card img");
    if (heroImg) {
      heroImg.src = imageUrl;
      heroImg.alt = safeTitle;
    }
    const heroDesc = document.querySelector(".hero__l p");
    if (heroDesc && description) {
      heroDesc.textContent = description;
    }
  }

  track.querySelectorAll(".highlight-card-1").forEach((el) => el.classList.remove("highlight-card-1"));
  track.querySelectorAll(".highlight-era-1").forEach((el) => el.classList.remove("highlight-era-1"));
  track.querySelectorAll(".era.is-active").forEach((el) => el.classList.remove("is-active"));

  const article = document.createElement("article");
  article.className = "era is-active highlight-era-1";
  article.setAttribute("data-year", safeYear);

  const figure = document.createElement("figure");
  figure.className = "ph card highlight-card-1";
  figure.setAttribute("data-label", `${safeYear} HIGHLIGHT`);

  if (imageUrl) {
    const img = document.createElement("img");
    attachImageWithDriveFallback(img, imageUrl, safeTitle);
    figure.appendChild(img);
  }

  const h3 = document.createElement("h3");
  h3.textContent = safeTitle;

  const small = document.createElement("small");
  small.textContent = safeSubtitle;

  const p = document.createElement("p");
  p.className = "era-desc";
  p.textContent = safeDesc;

  article.append(figure, h3, small, p);
  track.prepend(article);
}

function syncHighlightsAfterLiveLoad(rebuildNeeded = false) {
  if (typeof window.syncMobileHighlightSlider === "function") {
    window.syncMobileHighlightSlider();
  }
  if (rebuildNeeded && typeof window.rebuildScrollAnimations === "function") {
    window.rebuildScrollAnimations();
    return;
  }
  if (typeof window.syncDesktopHighlightFlyer === "function") {
    window.syncDesktopHighlightFlyer();
  }
  if (window.ScrollTrigger) {
    ScrollTrigger.refresh();
  }
}

async function loadLiveHighlights() {
  if (!HIGHLIGHTS_API_URL || !HIGHLIGHTS_API_URL.startsWith("http")) return;

  try {
    const res = await fetch(HIGHLIGHTS_API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data && data.status === "ok" && Array.isArray(data.items) && data.items.length) {
      data.items.forEach((item, idx) => {
        addHighlightCardToFront({
          year: item.year,
          title: item.title,
          subtitle: item.subtitle,
          description: item.description,
          imageUrl: item.imageUrl,
          updateHeroCard: idx === data.items.length - 1
        });
      });
      syncHighlightsAfterLiveLoad(true);
    }
  } catch (err) {
    console.warn("Live highlights fetch failed:", err);
  }
}

loadLiveHighlights();

/* ---------- 4B. Live Creative Cards Loader (max 10) ---------- */
const MAX_CREATIVE_CARDS = 10;

function renderCreativeCards(items, options = {}) {
  const container = document.getElementById("creativeCardsStack");
  if (!container) return;

  container.innerHTML = "";

  const list = Array.isArray(items)
    ? items.filter((item) => item && (item.imageUrl || item.image || item.title))
    : [];

  if (!list.length) {
    window.syncDesktopHighlightFlyer?.();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
    return;
  }

  const ordered = options.order === "newest-first" ? list.slice() : list.slice().reverse();
  const latestTen = ordered.slice(0, MAX_CREATIVE_CARDS);

  latestTen.forEach((item, idx) => {
    const tilt = FALLBACK_CREATIVE_TILTS[idx % FALLBACK_CREATIVE_TILTS.length];
    const safeTitle = String(item.title || "UNTITLED WORK").trim();
    const safeDate = String(item.date || item.createdAt || "").trim();
    const safeDescription = String(item.description || "").trim();
    const imgSource = resolveDriveImageUrl(item.imageUrl || item.image || "");

    const article = document.createElement("article");
    article.className = "creative-card";
    article.style.setProperty("--tilt", `${tilt}deg`);

    const figure = document.createElement("figure");
    figure.className = "creative-card__frame" + (imgSource.primary ? "" : " ph");
    if (!imgSource.primary) {
      figure.setAttribute("data-label", safeTitle);
    } else {
      const img = document.createElement("img");
      attachImageWithDriveFallback(img, item.imageUrl || item.image || "", safeTitle);
      figure.appendChild(img);
    }

    const caption = document.createElement("div");
    caption.className = "creative-card__caption";

    const h4 = document.createElement("h4");
    h4.textContent = safeTitle;
    caption.appendChild(h4);

    if (safeDate) {
      const dateEl = document.createElement("p");
      dateEl.className = "creative-card__date";
      dateEl.textContent = safeDate;
      caption.appendChild(dateEl);
    }

    if (safeDescription) {
      const descEl = document.createElement("p");
      descEl.className = "creative-card__desc";
      descEl.textContent = safeDescription;
      caption.appendChild(descEl);
    }

    article.append(figure, caption);
    container.appendChild(article);
  });

  if (typeof window.rebuildScrollAnimations === "function") {
    window.rebuildScrollAnimations();
  } else {
    window.syncDesktopHighlightFlyer?.();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }
}

window.renderCreativeCards = renderCreativeCards;

async function loadCreativeCards() {
  if (!CREATIVE_CARDS_API_URL || !CREATIVE_CARDS_API_URL.startsWith("http")) return;

  try {
    const res = await fetch(CREATIVE_CARDS_API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data && data.status === "ok" && Array.isArray(data.items)) {
      renderCreativeCards(data.items, { order: data.order });
    }
  } catch (err) {
    console.warn("Live creative cards fetch failed:", err);
  }
}

loadCreativeCards();

/* ---------- 4C. Category Decks & Lightbox Modal ---------- */
const MAX_CARDS_PER_CATEGORY = 5;

const CATEGORY_META = {
  "post-design": { label: "POST DESIGN" },
  "logo-design": { label: "LOGO DESIGN" },
  "other-design": { label: "OTHER DESIGN" },
  "my-timeline-images": { label: "MY TIMELINE IMAGES" }
};

function createPlaceholderCategoryCards(key) {
  const label = (CATEGORY_META[key] && CATEGORY_META[key].label) || key.toUpperCase();
  return Array.from({ length: MAX_CARDS_PER_CATEGORY }, (_, i) => ({
    title: `${label} · 0${i + 1}`,
    date: "COMING SOON",
    imageUrl: "",
    isPlaceholder: true
  }));
}

const categoryStore = {
  "post-design": { cards: createPlaceholderCategoryCards("post-design"), activeIndex: 0 },
  "logo-design": { cards: createPlaceholderCategoryCards("logo-design"), activeIndex: 0 },
  "other-design": { cards: createPlaceholderCategoryCards("other-design"), activeIndex: 0 },
  "my-timeline-images": { cards: createPlaceholderCategoryCards("my-timeline-images"), activeIndex: 0 }
};

function normalizeCategoryKey(rawCategory) {
  const clean = String(rawCategory || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  if (!clean) return "";
  if (clean.includes("post")) return "post-design";
  if (clean.includes("logo")) return "logo-design";
  if (clean.includes("other")) return "other-design";
  if (clean.includes("timeline")) return "my-timeline-images";
  return "";
}

function syncCategoryDeckSlots(key) {
  const entry = categoryStore[key];
  const itemEl = document.querySelector(`.category-item[data-category="${key}"]`);
  if (!entry || !itemEl) return;

  const cards = Array.from(itemEl.querySelectorAll(".cat-card"));
  const total = cards.length;
  cards.forEach((cardEl, idx) => {
    const slot = (idx - entry.activeIndex + total) % total;
    cardEl.setAttribute("data-slot", String(slot));
  });

  const counterEl = itemEl.querySelector(".cat-step-count");
  if (counterEl) {
    counterEl.textContent = total ? `${entry.activeIndex + 1} / ${total}` : "0 / 0";
  }
}

function renderCategoryDeck(key) {
  const entry = categoryStore[key];
  const deck = document.querySelector(`.cat-deck[data-category="${key}"]`);
  if (!entry || !deck) return;

  deck.innerHTML = "";
  const cards = entry.cards.slice(0, MAX_CARDS_PER_CATEGORY);
  entry.activeIndex = Math.min(entry.activeIndex, Math.max(0, cards.length - 1));

  cards.forEach((card, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-card";
    btn.setAttribute("data-slot", String(idx));
    btn.setAttribute("aria-label", `View ${card.title || "card"}`);

    const frame = document.createElement("div");
    frame.className = "cat-card__frame ph";
    frame.setAttribute("data-label", card.title || `${CATEGORY_META[key].label} 0${idx + 1}`);

    if (card.imageUrl) {
      const img = document.createElement("img");
      attachImageWithDriveFallback(img, card.imageUrl, card.title);
      frame.appendChild(img);
    }

    const meta = document.createElement("div");
    meta.className = "cat-card__meta";

    const titleSpan = document.createElement("span");
    titleSpan.className = "cat-card__title";
    titleSpan.textContent = card.title || `CARD 0${idx + 1}`;
    meta.appendChild(titleSpan);

    if (card.date) {
      const dateSpan = document.createElement("span");
      dateSpan.className = "cat-card__date";
      dateSpan.textContent = card.date;
      meta.appendChild(dateSpan);
    }

    btn.append(frame, meta);
    btn.addEventListener("click", () => openCategoryModal(key, idx));
    deck.appendChild(btn);
  });

  syncCategoryDeckSlots(key);
}

function renderAllCategoryDecks() {
  Object.keys(categoryStore).forEach(renderCategoryDeck);
}

const catModalState = { key: "post-design", index: 0 };

function updateCategoryModalView() {
  const modal = document.getElementById("categoryModal");
  if (!modal || modal.hidden) return;

  const entry = categoryStore[catModalState.key];
  const cards = entry ? entry.cards : [];
  if (!cards.length) return;

  catModalState.index = (catModalState.index + cards.length) % cards.length;
  const card = cards[catModalState.index];
  const meta = CATEGORY_META[catModalState.key] || { label: catModalState.key.toUpperCase() };

  const badgeEl = document.getElementById("catModalBadge");
  const counterEl = document.getElementById("catModalCounter");
  const frameEl = document.getElementById("catModalFrame");
  const imgEl = document.getElementById("catModalImg");
  const titleEl = document.getElementById("catModalTitle");
  const dateEl = document.getElementById("catModalDate");
  const thumbsWrap = document.getElementById("catModalThumbs");

  if (badgeEl) badgeEl.textContent = meta.label;
  if (counterEl) counterEl.textContent = `${catModalState.index + 1} / ${cards.length}`;
  if (titleEl) titleEl.textContent = card.title || `${meta.label} 0${catModalState.index + 1}`;
  if (dateEl) dateEl.textContent = card.date || "";

  if (frameEl && imgEl) {
    frameEl.setAttribute("data-label", card.title || meta.label);
    delete imgEl.dataset.fallbackTried;
    if (card.imageUrl) {
      attachImageWithDriveFallback(imgEl, card.imageUrl, card.title);
    } else {
      imgEl.setAttribute("src", "");
      imgEl.alt = "";
    }
  }

  if (thumbsWrap) {
    thumbsWrap.innerHTML = "";
    cards.forEach((c, idx) => {
      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "cat-modal__thumb" + (idx === catModalState.index ? " is-active" : "");
      thumbBtn.setAttribute("aria-label", `Card ${idx + 1}: ${c.title || ""}`);

      if (c.imageUrl) {
        const tImg = document.createElement("img");
        attachImageWithDriveFallback(tImg, c.imageUrl, c.title);
        thumbBtn.appendChild(tImg);
      } else {
        const emptySpan = document.createElement("span");
        emptySpan.className = "cat-modal__thumb-empty";
        emptySpan.textContent = `0${idx + 1}`;
        thumbBtn.appendChild(emptySpan);
      }

      thumbBtn.addEventListener("click", () => {
        catModalState.index = idx;
        updateCategoryModalView();
      });

      thumbsWrap.appendChild(thumbBtn);
    });
  }
}

function openCategoryModal(key, startIndex) {
  const modal = document.getElementById("categoryModal");
  const entry = categoryStore[key];
  if (!modal || !entry || !entry.cards.length) return;

  catModalState.key = key;
  catModalState.index = typeof startIndex === "number" ? startIndex : entry.activeIndex;
  modal.hidden = false;
  document.documentElement.style.overflow = "hidden";
  updateCategoryModalView();
}

function closeCategoryModal() {
  const modal = document.getElementById("categoryModal");
  if (!modal) return;
  modal.hidden = true;
  document.documentElement.style.overflow = "";
}

window.openCategoryModal = openCategoryModal;

function bindCategoryInteractions() {
  document.querySelectorAll(".category-item").forEach((itemEl) => {
    const key = itemEl.getAttribute("data-category");
    if (!key || !categoryStore[key]) return;

    itemEl.querySelectorAll(".cat-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dir = parseInt(btn.getAttribute("data-dir"), 10) || 1;
        const entry = categoryStore[key];
        const total = entry.cards.length;
        if (!total) return;
        entry.activeIndex = (entry.activeIndex + dir + total) % total;
        syncCategoryDeckSlots(key);
      });
    });

    const viewBtn = itemEl.querySelector(".cat-view-btn");
    if (viewBtn) {
      viewBtn.addEventListener("click", () => openCategoryModal(key));
    }
  });

  const modal = document.getElementById("categoryModal");
  if (!modal) return;

  modal.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", closeCategoryModal);
  });

  const prevBtn = document.getElementById("catModalPrev");
  const nextBtn = document.getElementById("catModalNext");
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      catModalState.index -= 1;
      updateCategoryModalView();
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      catModalState.index += 1;
      updateCategoryModalView();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") closeCategoryModal();
    else if (e.key === "ArrowLeft") {
      catModalState.index -= 1;
      updateCategoryModalView();
    } else if (e.key === "ArrowRight") {
      catModalState.index += 1;
      updateCategoryModalView();
    }
  });
}

function applyCategoryData(payload) {
  if (!payload) return;

  const buckets = {
    "post-design": [],
    "logo-design": [],
    "other-design": [],
    "my-timeline-images": []
  };

  if (payload.categories && typeof payload.categories === "object") {
    Object.keys(payload.categories).forEach((rawKey) => {
      const key = normalizeCategoryKey(rawKey);
      if (key && Array.isArray(payload.categories[rawKey])) {
        buckets[key] = payload.categories[rawKey];
      }
    });
  } else if (Array.isArray(payload.items)) {
    const ordered = payload.order === "newest-first" ? payload.items.slice() : payload.items.slice().reverse();
    ordered.forEach((item) => {
      const key = normalizeCategoryKey(item && (item.category || item.type));
      if (key) buckets[key].push(item);
    });
  }

  Object.keys(buckets).forEach((key) => {
    const valid = buckets[key]
      .filter((item) => item && (item.imageUrl || item.image || item.title))
      .slice(0, MAX_CARDS_PER_CATEGORY)
      .map((item, idx) => ({
        title: String(item.title || `${CATEGORY_META[key].label} 0${idx + 1}`).trim(),
        date: String(item.date || item.createdAt || "").trim(),
        imageUrl: item.imageUrl || item.image || ""
      }));

    if (valid.length) {
      categoryStore[key].cards = valid;
      categoryStore[key].activeIndex = 0;
    }
  });

  renderAllCategoryDecks();
  window.syncDesktopHighlightFlyer?.();
  if (window.ScrollTrigger) ScrollTrigger.refresh();
}

window.applyCategoryData = applyCategoryData;

async function loadCategoryCards() {
  if (!CATEGORY_API_URL || !CATEGORY_API_URL.startsWith("http")) return;

  try {
    const res = await fetch(CATEGORY_API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.status === "ok") applyCategoryData(data);
  } catch (err) {
    console.warn("Live category cards fetch failed:", err);
  }
}

renderAllCategoryDecks();
bindCategoryInteractions();
loadCategoryCards();

/* ---------- 4D. Feedbacks Loader & Submission ---------- */
const MAX_FEEDBACKS_INITIAL = 15;

(function () {
  "use strict";

  const section = document.getElementById("feedbacksSection");
  const listEl = document.getElementById("feedbacksList");
  const seeMoreBtn = document.getElementById("feedbacksSeeMore");
  const formEl = document.getElementById("feedbacksForm");
  const msgEl = document.getElementById("feedbacksMsg");
  if (!section || !listEl || !formEl) return;

  let allItems = [];
  let expanded = false;

  function escapeHtml(text) {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
    return String(text == null ? "" : text).replace(/[&<>"']/g, (m) => map[m]);
  }

  function escapeAttr(text) {
    return escapeHtml(String(text == null ? "" : text)).replace(/'/g, "&#39;");
  }

  function initialsFrom(email) {
    const parts = String(email || "").split("@")[0].split(/[._-]/).filter(Boolean);
    let initials = "";
    if (parts.length >= 2) initials = parts[0][0] + parts[1][0];
    else if (parts[0]) initials = parts[0].slice(0, 2);
    return (initials || "?").toUpperCase();
  }

  function photoUrlFor(item) {
    const id = extractDriveFileId(item.photoUrl || "") || item.photoId || "";
    return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w160` : "";
  }

  function formatDate(raw) {
    if (!raw) return "";
    const d = new Date(raw);
    if (isNaN(d)) return String(raw);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function starsHtml(rating) {
    const r = Math.max(0, Math.min(5, Number(rating) || 0));
    let html = "";
    for (let i = 1; i <= 5; i++) {
      html += i <= r
        ? '<span class="feedbacks__star feedbacks__star--filled" aria-hidden="true">★</span>'
        : '<span class="feedbacks__star" aria-hidden="true">☆</span>';
    }
    return '<span class="feedbacks__rating" aria-label="Rating ' + r + ' of 5">' + html + "</span>";
  }

  function buildCard(item) {
    const article = document.createElement("article");
    article.className = "feedbacks__card";
    article.setAttribute("aria-label", "Feedback by " + escapeAttr(item.name));

    const avatarCell = document.createElement("div");
    avatarCell.className = "feedbacks__avatar-cell";

    const thumb = photoUrlFor(item);
    const avatar = document.createElement("img");
    avatar.className = "feedbacks__avatar";
    avatar.width = 58;
    avatar.height = 58;
    avatar.alt = "";
    avatar.loading = "lazy";

    const showFallback = () => {
      if (avatar.dataset.fallback) return;
      avatar.dataset.fallback = "1";
      avatar.style.display = "none";
      const text = document.createElement("span");
      text.className = "feedbacks__avatar-text";
      text.textContent = initialsFrom(item.email);
      avatarCell.appendChild(text);
    };

    avatarCell.appendChild(avatar);
    if (thumb) {
      avatar.src = thumb;
      avatar.onerror = showFallback;
    } else {
      showFallback();
    }

    const body = document.createElement("div");
    body.className = "feedbacks__body";

    const head = document.createElement("div");
    head.className = "feedbacks__head";

    const name = document.createElement("h4");
    name.className = "feedbacks__name";
    name.textContent = item.name || "Anonymous";

    const date = document.createElement("span");
    date.className = "feedbacks__date";
    date.textContent = formatDate(item.date);
    head.append(name, date);

    const email = document.createElement("p");
    email.className = "feedbacks__email";
    email.textContent = item.email || "";

    const stars = document.createElement("div");
    stars.className = "feedbacks__stars-wrap";
    stars.innerHTML = starsHtml(item.rating);

    const message = document.createElement("p");
    message.className = "feedbacks__message";
    message.textContent = item.message || "";

    body.append(head, email, stars, message);
    article.append(avatarCell, body);
    return article;
  }

  function render(items) {
    listEl.innerHTML = "";
    items.forEach((item) => listEl.appendChild(buildCard(item)));
    const emptyEl = document.getElementById("feedbacksEmpty");
    if (emptyEl) {
      const isEmpty = items.length === 0;
      emptyEl.hidden = !isEmpty;
      listEl.hidden = isEmpty;
    }
  }

  function show(limit) {
    const items = expanded ? allItems.slice() : allItems.slice(0, Math.min(limit, allItems.length));
    render(items);
    if (seeMoreBtn) {
      seeMoreBtn.hidden = allItems.length <= MAX_FEEDBACKS_INITIAL;
      seeMoreBtn.setAttribute("aria-expanded", String(expanded));
      seeMoreBtn.textContent = expanded ? "Show Less" : "See More";
    }
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }

  if (seeMoreBtn) {
    seeMoreBtn.addEventListener("click", () => {
      expanded = !expanded;
      show(MAX_FEEDBACKS_INITIAL);
    });
  }

  function showMsg(text, kind) {
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.className = "feedbacks__msg" + (kind === "error" ? " feedbacks__msg--error" : "");
  }

  function normalizeItem(raw) {
    if (!raw) return null;
    const dateRaw = raw.date || raw.createdAt || raw.timestamp || "";
    return {
      id: raw.id || String(Date.now()) + Math.random(),
      name: String(raw.name || "").trim() || "Anonymous",
      email: String(raw.email || "").trim(),
      photoUrl: String(raw.photoUrl || raw.photo || raw.imageUrl || "").trim(),
      date: dateRaw,
      rating: Number(raw.rating) || 0,
      message: String(raw.message || raw.review || raw.comment || "").trim()
    };
  }

  function jsonpFeedbacks(url, callback) {
    const cbName = "__fbJsonp" + Date.now();
    window[cbName] = (data) => {
      try { delete window[cbName]; } catch (e) {}
      const items = data && data.status === "ok" && Array.isArray(data.items)
        ? data.items.map(normalizeItem).filter(Boolean)
        : null;
      callback(items);
    };
    const sep = url.includes("?") ? "&" : "?";
    const script = document.createElement("script");
    script.src = url + sep + "callback=" + cbName;
    script.onerror = () => {
      try { delete window[cbName]; } catch (e) {}
      callback(null);
    };
    document.head.appendChild(script);
    setTimeout(() => {
      try { document.head.removeChild(script); } catch (e) {}
    }, 15000);
  }

  function fetchFeedbacks(url, callback) {
    fetch(url)
      .then((res) => {
        if (!res.ok) {
          const err = new Error("HTTP " + res.status);
          err.status = res.status;
          throw err;
        }
        return res.json();
      })
      .then((data) => {
        if (data && data.status === "ok" && Array.isArray(data.items)) {
          callback(data.items.map(normalizeItem).filter(Boolean), null);
        } else {
          callback(null, new Error((data && data.error) || "Invalid feedback response"));
        }
      })
      .catch((fetchErr) => {
        jsonpFeedbacks(url, (items) => {
          if (items) callback(items, null);
          else callback(null, fetchErr);
        });
      });
  }

  function loadFeedbacks() {
    if (!FEEDBACKS_API_URL) {
      allItems = [];
      show(MAX_FEEDBACKS_INITIAL);
      return;
    }
    fetchFeedbacks(FEEDBACKS_API_URL, (items, err) => {
      if (err) {
        console.warn("Live feedbacks fetch failed:", err);
        const emptyMsg = document.querySelector("#feedbacksEmpty .feedbacks__empty-msg");
        if (emptyMsg && err.status === 403) {
          emptyMsg.textContent = "Feedbacks backend needs public access (Apps Script deployment must allow 'Anyone').";
        }
      }
      allItems = (items || []).sort((a, b) => new Date(b.date) - new Date(a.date));
      show(MAX_FEEDBACKS_INITIAL);
    });
  }

  function submitFeedback(payload, callback) {
    if (!FEEDBACKS_API_URL) {
      callback(false, "Feedback backend is not configured. Submissions cannot be saved yet.");
      return;
    }

    const formData = new URLSearchParams();
    formData.append("name", payload.name);
    formData.append("email", payload.email);
    formData.append("rating", payload.rating);
    formData.append("message", payload.message);
    formData.append("photoUrl", payload.photoUrl || "");
    formData.append("date", new Date().toISOString());

    fetch(FEEDBACKS_API_URL, { method: "POST", body: formData })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json().catch(() => ({ status: "ok" }));
      })
      .then((data) => {
        if (data && data.status === "error") {
          throw new Error(data.error || "Backend returned error");
        }
        const item = normalizeItem({ ...payload, date: new Date().toISOString() });
        allItems.unshift(item);
        show(MAX_FEEDBACKS_INITIAL);
        callback(true, "Thank you! Your feedback has been submitted.");
      })
      .catch((err) => {
        console.warn("Feedback submit failed:", err);
        const msg = String(err && err.message).includes("403")
          ? "Backend access denied (403). Deploy Apps Script with 'Who has access: Anyone'."
          : "Could not submit. Please try again later.";
        callback(false, msg);
      });
  }

  const starInputs = Array.from(formEl.querySelectorAll('.feedbacks__stars input[name="rating"]'));
  const starLabels = Array.from(formEl.querySelectorAll(".feedbacks__stars .feedbacks__star"));
  const syncStarLights = (count) => {
    starLabels.forEach((lbl, idx) => lbl.classList.toggle("is-lit", idx < count));
  };
  const getCheckedRating = () => {
    const checked = starInputs.find((inp) => inp.checked);
    return checked ? Number(checked.value) : 0;
  };

  starLabels.forEach((lbl, idx) => {
    lbl.addEventListener("mouseenter", () => syncStarLights(idx + 1));
    lbl.addEventListener("mouseleave", () => syncStarLights(getCheckedRating()));
  });
  starInputs.forEach((inp) => {
    inp.addEventListener("change", () => syncStarLights(getCheckedRating()));
  });
  formEl.addEventListener("reset", () => setTimeout(() => syncStarLights(0), 0));

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const rating = form.rating ? form.rating.value : "0";
    const message = form.message.value.trim();
    const photoUrl = form.photoUrl ? form.photoUrl.value.trim() : "";

    if (!email || !email.includes("@")) {
      showMsg("Please enter a valid email address.", "error");
      form.email.focus();
      return;
    }
    if (!rating || Number(rating) < 1) {
      showMsg("Please select a star rating.", "error");
      return;
    }
    if (!message) {
      showMsg("Please write your review before submitting.", "error");
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalLabel = submitBtn ? submitBtn.textContent : "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending…";
    }

    submitFeedback({ name, email, rating, message, photoUrl }, (ok, text) => {
      showMsg(text, ok ? "success" : "error");
      if (ok) form.reset();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  });

  loadFeedbacks();
})();

/* ==========================================================
   5. Software & Tools Marquee Ribbon
   ========================================================== */
(function () {
  "use strict";

  const softwareList = [
    { name: "Adobe Photoshop", short: "Ps", iconSrc: "./icons/photoshop.png" },
    { name: "Adobe Illustrator", short: "Ai", iconSrc: "./icons/illustrator.png" },
    { name: "Adobe Premiere Pro", short: "Pr", iconSrc: "./icons/premierepro.png" },
    { name: "Adobe After Effects", short: "Ae", iconSrc: "./icons/aftereffects.png" },
    { name: "GIMP", short: "Gp", iconSrc: "./icons/gimp.png" },
    { name: "CorelDRAW", short: "Cd", iconSrc: "./icons/coreldraw.png" },
    { name: "Resolume Arena", short: "Ar", iconSrc: "./icons/resolume.png" },
    { name: "Figma", short: "Fg", iconSrc: "./icons/figma.png" },
    { name: "CLO 3D", short: "CLO", iconSrc: "./icons/clo3d.png" },
    { name: "Sketchfab", short: "Sf", iconSrc: "./icons/sketchfab.png" },
    { name: "Blender", short: "Bl", iconSrc: "./icons/blender.png" },
    { name: "Cinema 4D", short: "C4", iconSrc: "./icons/cinema4d.png" },
    { name: "Sketchup", short: "Su", iconSrc: "./icons/sketchup.png" }
  ];

  const SPEED = 60;
  const ribbon = document.querySelector(".ribbon");
  const view = ribbon ? ribbon.querySelector(".ribbon-view") : null;
  const track = ribbon ? ribbon.querySelector(".ribbon-track") : null;
  if (!ribbon || !view || !track) return;

  function placeholder(item) {
    const el = document.createElement("span");
    el.className = "placeholder";
    el.textContent = item.short;
    return el;
  }

  function makeSlot(item) {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.setAttribute("role", "img");
    slot.setAttribute("aria-label", item.name);

    if (item.svg) {
      slot.innerHTML = item.svg;
    } else if (item.iconSrc && item.color) {
      const el = document.createElement("span");
      el.className = item.bg ? "tint boxed" : "tint";
      el.style.setProperty("--url", `url("${item.iconSrc}")`);
      el.style.setProperty("--color", item.color);
      if (item.bg) el.style.background = item.bg;
      slot.append(el);
    } else if (item.iconSrc) {
      const img = new Image();
      img.alt = "";
      img.onerror = () => img.replaceWith(placeholder(item));
      img.src = item.iconSrc;
      slot.append(img);
    } else {
      slot.append(placeholder(item));
    }
    return slot;
  }

  function makeSet(repeats) {
    const set = document.createElement("div");
    set.className = "ribbon-set";
    for (let i = 0; i < repeats; i++) set.append(...softwareList.map(makeSlot));
    return set;
  }

  let builtWidth = -1;
  function build() {
    builtWidth = view.clientWidth;
    if (!builtWidth) return;

    const single = makeSet(1);
    track.replaceChildren(single);
    const width = single.getBoundingClientRect().width;
    if (!width) return;

    const repeats = Math.max(1, Math.ceil(builtWidth / width));
    const first = makeSet(repeats);
    const second = makeSet(repeats);
    second.setAttribute("aria-hidden", "true");
    track.replaceChildren(first, second);

    ribbon.style.setProperty("--duration", `${(width * repeats) / SPEED}s`);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (view.clientWidth !== builtWidth) build();
    }).observe(view);
  } else {
    window.addEventListener("resize", build);
  }

  build();
})();

/* ==========================================================
   6. Contact Clipboard Toast
   ========================================================== */
(function () {
  "use strict";

  const emailCard = document.querySelector('.contact-section a[href^="mailto:"]');
  if (!emailCard || !navigator.clipboard || !navigator.clipboard.writeText) return;

  function showToast(message) {
    const existing = document.querySelector(".contact-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.className = "contact-toast";
    toast.textContent = message;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "2rem",
      left: "50%",
      transform: "translateX(-50%) translateY(12px)",
      background: "#141210",
      color: "#f4efe6",
      padding: "0.75rem 1.5rem",
      borderRadius: "999px",
      fontSize: "0.85rem",
      fontWeight: "600",
      border: "1px solid rgba(201, 162, 74, 0.55)",
      boxShadow: "0 12px 30px -10px rgba(0, 0, 0, 0.78)",
      zIndex: "9999",
      opacity: "0",
      transition: "opacity 0.3s ease, transform 0.3s ease",
      pointerEvents: "none",
      maxWidth: "90vw",
      textAlign: "center"
    });

    document.body.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateX(-50%) translateY(0)";
    });

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(-50%) translateY(12px)";
      setTimeout(() => toast.remove(), 350);
    }, 2200);
  }

  emailCard.addEventListener("click", () => {
    navigator.clipboard.writeText("sathsaradimuth443@gmail.com").then(
      () => showToast("Email copied to clipboard"),
      () => {}
    );
  });
})();

/* ==========================================================
   7. Workflow Interactions & Subtle Desktop Parallax
   ========================================================== */
(function () {
  "use strict";

  const DESKTOP_MIN_WIDTH = 992;
  const BG_PARALLAX_FACTOR = 0.16;
  const STEP_PARALLAX_FACTOR = 0.04;
  const CARD_PARALLAX_FACTOR = 0.065;

  const steps = Array.from(document.querySelectorAll(".wf-step"));
  const cards = Array.from(document.querySelectorAll(".wf-card"));

  function clearActive(list) {
    list.forEach((el) => {
      el.classList.remove("is-active");
      el.setAttribute("aria-pressed", "false");
    });
  }

  function bindInteractive(items) {
    items.forEach((el) => {
      el.addEventListener("mouseenter", () => el.classList.add("is-active"));
      el.addEventListener("mouseleave", () => el.classList.remove("is-active"));
      el.addEventListener("click", () => {
        const alreadyActive = el.classList.contains("is-active");
        clearActive(items);
        if (!alreadyActive) el.classList.add("is-active");
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          el.click();
        }
      });
    });
  }

  bindInteractive(steps);
  bindInteractive(cards);

  const section = document.querySelector(".workflow-section");
  const bgLayer = document.querySelector(".wf-bg");
  if (!section || !bgLayer || prefersReducedMotion) return;

  let isDesktop = false;
  let ticking = false;
  let sectionTop = 0;
  let sectionHeight = 0;

  function measure() {
    const rect = section.getBoundingClientRect();
    sectionTop = rect.top + window.scrollY;
    sectionHeight = rect.height;
  }

  function updateParallax() {
    const scrollY = window.scrollY;
    const viewportH = window.innerHeight;
    const sectionCenter = sectionTop + sectionHeight / 2;
    const viewportCenter = scrollY + viewportH / 2;
    const raw = (viewportCenter - sectionCenter) / (sectionHeight / 2 + viewportH / 2);
    const progress = Math.max(-1, Math.min(1, raw));

    bgLayer.style.transform = `translate3d(0,${(progress * BG_PARALLAX_FACTOR * 100).toFixed(2)}px,0)`;

    steps.forEach((step, i) => {
      const shift = progress * STEP_PARALLAX_FACTOR * (1 + (i % 3) * 0.15) * 100;
      step.style.transform = `translate3d(0,${shift.toFixed(2)}px,0)`;
    });

    cards.forEach((card, i) => {
      const shift = progress * CARD_PARALLAX_FACTOR * (1 + (i % 2) * 0.2) * 100;
      card.style.transform = `translate3d(0,${shift.toFixed(2)}px,0)`;
    });
  }

  function onScroll() {
    if (!isDesktop || ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateParallax();
      ticking = false;
    });
  }

  function checkWidth() {
    isDesktop = window.innerWidth >= DESKTOP_MIN_WIDTH;
    if (isDesktop) {
      measure();
      updateParallax();
      window.addEventListener("scroll", onScroll, { passive: true });
    } else {
      bgLayer.style.transform = "";
      steps.forEach((s) => { s.style.transform = ""; });
      cards.forEach((c) => { c.style.transform = ""; });
      window.removeEventListener("scroll", onScroll);
    }
  }

  let resizeTimer = null;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(checkWidth, 120);
  };

  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
  window.addEventListener("load", checkWidth);
  if (window.ScrollTrigger) {
    ScrollTrigger.addEventListener("refresh", () => {
      if (isDesktop) {
        measure();
        updateParallax();
      }
    });
  }

  checkWidth();
})();

/* ==========================================================
   8. Footer Navigation & Back to Top
   ========================================================== */
(function () {
  "use strict";

  const backToTopBtn = document.getElementById("ftBackToTop");
  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });
  }

  document.querySelectorAll('.ft-nav-link[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetId = link.getAttribute("href");
      if (!targetId || targetId === "#") return;
      if (targetId === "#top") {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
        return;
      }
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      e.preventDefault();
      targetEl.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    });
  });
})();
