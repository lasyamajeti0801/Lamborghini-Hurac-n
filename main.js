/**
 * NOCTIS — Scrollytelling, Canvas Sequence Engine, Custom Cursor & Lineup
 * Plain vanilla JavaScript, zero dependencies.
 */
(function () {
  'use strict';

  const cfg = window.NOCTIS_CONFIG;
  if (!cfg) return;

  /* ------------------------------------------------------------------------
     Helpers & Media Queries
     ------------------------------------------------------------------------ */
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const padZero = (n, digits) => String(n).padStart(digits, '0');

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(pointer: fine)');

  let isReducedMotion = reducedMotionQuery.matches;
  let isMobileViewport = () => window.innerWidth < cfg.mobileBreakpoint;

  /* ------------------------------------------------------------------------
     Apply Section Heights from Config
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById('hero');
  const statementSection = document.getElementById('statement');
  const dismantleSection = document.getElementById('dismantle');
  const lineupSection = document.getElementById('lineup');
  const reserveSection = document.getElementById('reserve');

  if (heroSection) heroSection.style.height = `${cfg.sections.heroHeightVh}vh`;
  if (statementSection) statementSection.style.minHeight = `${cfg.sections.statementHeightVh}vh`;
  if (dismantleSection) dismantleSection.style.height = `${cfg.sections.dismantleHeightVh}vh`;
  if (lineupSection) lineupSection.style.minHeight = `${cfg.sections.lineupHeightVh}vh`;
  if (reserveSection) reserveSection.style.minHeight = `${cfg.sections.reserveHeightVh}vh`;

  /* ------------------------------------------------------------------------
     Sequence Loader & Canvas Renderer
     ------------------------------------------------------------------------ */
  class SequenceController {
    constructor(options) {
      this.canvas = options.canvas;
      this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: false }) : null;
      this.seqConfig = options.seqConfig;
      this.frameCount = this.seqConfig.frameCount;
      this.images = new Array(this.frameCount);
      this.loaded = new Array(this.frameCount).fill(false);
      this.started = new Array(this.frameCount).fill(false);
      this.mobileMode = isMobileViewport();

      this.targetIndex = 0;
      this.currentFloat = 0;
      this.lastDrawnIndex = -1;
      this.lastDrawRect = { x: 0, y: 0, w: 1, h: 1 };
      this.needsRedraw = true;
      this.loadingStarted = false;

      if (this.canvas) {
        this.resize();
      }
    }

    getFrameUrl(index) {
      const prefix = this.mobileMode ? this.seqConfig.mobilePath : this.seqConfig.desktopPath;
      const num = padZero(index + 1, this.seqConfig.padDigits);
      return `${prefix}${num}${this.seqConfig.extension}`;
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, cfg.motion.maxDpr);
      const cw = this.canvas.clientWidth || window.innerWidth;
      const ch = this.canvas.clientHeight || window.innerHeight;
      const targetW = Math.max(1, Math.round(cw * dpr));
      const targetH = Math.max(1, Math.round(ch * dpr));
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
      this.dpr = dpr;
      this.viewW = cw;
      this.viewH = ch;
      this.needsRedraw = true;
    }

    switchResolutionIfNeeded() {
      const nowMobile = isMobileViewport();
      if (nowMobile === this.mobileMode) return;
      this.mobileMode = nowMobile;
      this.loaded.fill(false);
      this.started.fill(false);
      this.images = new Array(this.frameCount);
      this.lastDrawnIndex = -1;
      this.needsRedraw = true;
      this.preloadRange(0, Math.min(40, this.frameCount), 6).then(() => {
        this.preloadRange(40, this.frameCount, 6);
      });
    }

    loadSingleFrame(index) {
      if (index < 0 || index >= this.frameCount) return Promise.resolve();
      if (this.loaded[index] || this.started[index]) return Promise.resolve();
      this.started[index] = true;

      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          const finalize = () => {
            this.images[index] = img;
            this.loaded[index] = true;
            if (Math.abs(index - Math.round(this.currentFloat)) <= 2 || this.lastDrawnIndex === -1) {
              this.needsRedraw = true;
            }
            resolve();
          };
          if (typeof img.decode === 'function') {
            img.decode().then(finalize).catch(finalize);
          } else {
            finalize();
          }
        };
        img.onerror = () => resolve();
        img.src = this.getFrameUrl(index);
      });
    }

    async preloadRange(startIdx, endIdx, concurrency = 6, onProgress = null) {
      const start = clamp(startIdx, 0, this.frameCount);
      const end = clamp(endIdx, 0, this.frameCount);
      const total = Math.max(1, end - start);
      let completed = 0;
      let cursor = start;

      const worker = async () => {
        while (cursor < end) {
          const idx = cursor++;
          await this.loadSingleFrame(idx);
          completed += 1;
          if (onProgress) onProgress(completed / total, completed, total);
        }
      };

      const workers = [];
      const count = Math.min(concurrency, total);
      for (let i = 0; i < count; i++) {
        workers.push(worker());
      }
      await Promise.all(workers);
    }

    findNearestLoaded(target) {
      if (this.loaded[target] && this.images[target]) return target;
      for (let offset = 1; offset < this.frameCount; offset++) {
        const back = target - offset;
        if (back >= 0 && this.loaded[back] && this.images[back]) return back;
        const forward = target + offset;
        if (forward < this.frameCount && this.loaded[forward] && this.images[forward]) return forward;
      }
      return -1;
    }

    setTargetProgress(progress) {
      const clamped = clamp(progress, 0, 1);
      this.targetIndex = Math.round(clamped * (this.frameCount - 1));
    }

    stepAndDraw(forceImmediate = false, lerpFactor = cfg.motion.scrollLerp) {
      if (!this.canvas || !this.ctx) return;

      if (forceImmediate) {
        this.currentFloat = this.targetIndex;
      } else {
        const diff = this.targetIndex - this.currentFloat;
        if (Math.abs(diff) < 0.01) {
          this.currentFloat = this.targetIndex;
        } else {
          this.currentFloat += diff * lerpFactor;
        }
      }

      const desiredIndex = Math.round(this.currentFloat);
      if (!this.needsRedraw && desiredIndex === this.lastDrawnIndex) {
        return;
      }

      const frameToDraw = this.findNearestLoaded(desiredIndex);
      if (frameToDraw === -1) return;

      const img = this.images[frameToDraw];
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      const ctx = this.ctx;

      ctx.fillStyle = '#07080A';
      ctx.fillRect(0, 0, cw, ch);

      const imgRatio = img.naturalWidth / img.naturalHeight;
      const viewRatio = cw / ch;
      const isPortrait = this.viewW < this.viewH;

      let drawW;
      let drawH;

      if (!isPortrait) {
        // Landscape: cover-fit
        if (viewRatio > imgRatio) {
          drawW = cw;
          drawH = cw / imgRatio;
        } else {
          drawH = ch;
          drawW = ch * imgRatio;
        }
      } else {
        // Portrait: contain-fit, vertically centred on --asphalt
        drawW = cw;
        drawH = cw / imgRatio;
        if (drawH > ch) {
          drawH = ch;
          drawW = ch * imgRatio;
        }
      }

      const dx = (cw - drawW) * 0.5;
      const dy = (ch - drawH) * 0.5;

      ctx.drawImage(img, dx, dy, drawW, drawH);

      const dpr = this.dpr || 1;
      this.lastDrawRect = {
        x: dx / dpr,
        y: dy / dpr,
        w: drawW / dpr,
        h: drawH / dpr
      };

      this.lastDrawnIndex = desiredIndex;
      this.needsRedraw = false;
    }
  }

  /* ------------------------------------------------------------------------
     Instantiate Sequences & Preloader
     ------------------------------------------------------------------------ */
  const heroCanvas = document.getElementById('hero-canvas');
  const dismantleCanvas = document.getElementById('dismantle-canvas');

  const heroSeq = new SequenceController({
    canvas: heroCanvas,
    seqConfig: cfg.sequences.hero
  });

  const dismantleSeq = new SequenceController({
    canvas: dismantleCanvas,
    seqConfig: cfg.sequences.dismantle
  });

  const preloaderEl = document.getElementById('preloader');
  const preloaderBar = document.getElementById('preloader-bar');
  const preloaderPercent = document.getElementById('preloader-percent');
  let preloaderDone = false;

  function finishPreloader() {
    if (!preloaderEl || preloaderEl.classList.contains('is-done')) return;
    if (preloaderBar) preloaderBar.style.transform = 'scaleX(1)';
    if (preloaderPercent) preloaderPercent.textContent = '100';
    preloaderEl.classList.add('is-flashing');

    window.setTimeout(() => {
      preloaderEl.classList.add('is-done');
      document.body.classList.remove('is-loading');
      preloaderDone = true;
      heroSeq.needsRedraw = true;
      heroSeq.stepAndDraw(true);
    }, 180);
  }

  async function initPreloading() {
    if (isReducedMotion) {
      buildReducedMotionGalleries();
      finishPreloader();
      return;
    }

    const initialCount = Math.min(cfg.motion.preloaderInitialBatch, heroSeq.frameCount);

    await heroSeq.preloadRange(0, initialCount, 6, (ratio) => {
      const pct = Math.round(ratio * 100);
      if (preloaderBar) preloaderBar.style.transform = `scaleX(${ratio})`;
      if (preloaderPercent) preloaderPercent.textContent = padZero(pct, 3);
      if (heroSeq.loaded[0] && heroSeq.lastDrawnIndex === -1) {
        heroSeq.stepAndDraw(true);
      }
    });

    finishPreloader();

    // Continue loading the rest of hero, then dismantle frames in order
    await heroSeq.preloadRange(initialCount, heroSeq.frameCount, 6);
    if (!dismantleSeq.loadingStarted) {
      dismantleSeq.loadingStarted = true;
      await dismantleSeq.preloadRange(0, dismantleSeq.frameCount, 6);
    }
  }

  /* ------------------------------------------------------------------------
     Reduced Motion Static Fallback Galleries
     ------------------------------------------------------------------------ */
  function buildReducedMotionGalleries() {
    const heroContainer = document.getElementById('hero-reduced');
    const dismantleContainer = document.getElementById('dismantle-reduced');
    const mobile = isMobileViewport();

    if (heroContainer) {
      const labels = ['01 / APPROACH', '02 / NIGHTFALL', '03 / IGNITION', '04 / GT-E'];
      heroContainer.innerHTML = '';
      cfg.sequences.hero.reducedMotionFrames.forEach((ratio, idx) => {
        const frameNum = Math.round(ratio * (cfg.sequences.hero.frameCount - 1)) + 1;
        const src = `${mobile ? cfg.sequences.hero.mobilePath : cfg.sequences.hero.desktopPath}${padZero(frameNum, 4)}${cfg.sequences.hero.extension}`;
        const card = document.createElement('figure');
        card.className = 'reduced-frame-card';
        card.innerHTML = `
          <img src="${src}" alt="NOCTIS GT-E sequence still ${idx + 1}" loading="lazy" />
          <figcaption class="reduced-frame-caption mono">${labels[idx] || ''}</figcaption>
        `;
        heroContainer.appendChild(card);
      });
    }

    if (dismantleContainer) {
      const labels = ['ASSEMBLED', 'EXPLODED ARCHITECTURE'];
      dismantleContainer.innerHTML = '';
      cfg.sequences.dismantle.reducedMotionFrames.forEach((ratio, idx) => {
        const frameNum = Math.round(ratio * (cfg.sequences.dismantle.frameCount - 1)) + 1;
        const src = `${mobile ? cfg.sequences.dismantle.mobilePath : cfg.sequences.dismantle.desktopPath}${padZero(frameNum, 4)}${cfg.sequences.dismantle.extension}`;
        const card = document.createElement('figure');
        card.className = 'reduced-frame-card';
        card.innerHTML = `
          <img src="${src}" alt="NOCTIS GT-E ${labels[idx].toLowerCase()}" loading="lazy" />
          <figcaption class="reduced-frame-caption mono">${labels[idx]}</figcaption>
        `;
        dismantleContainer.appendChild(card);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Global Film Grain (~8fps noise tile shift)
     ------------------------------------------------------------------------ */
  function initGrain() {
    if (isReducedMotion) return;
    const grainTile = document.getElementById('grain-tile');
    const grainLayer = document.getElementById('grain-layer');
    if (!grainTile || !grainLayer) return;

    grainLayer.style.opacity = String(cfg.motion.grainOpacity);

    const size = 160;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    const imgData = octx.createImageData(size, size);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    octx.putImageData(imgData, 0, 0);
    grainTile.style.backgroundImage = `url(${offscreen.toDataURL('image/png')})`;

    const intervalMs = Math.round(1000 / cfg.motion.grainFps);
    window.setInterval(() => {
      const x = Math.floor(Math.random() * 96);
      const y = Math.floor(Math.random() * 96);
      grainTile.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }, intervalMs);
  }

  /* ------------------------------------------------------------------------
     Navigation Hide on Scroll Down / Show on Scroll Up
     ------------------------------------------------------------------------ */
  const siteNav = document.getElementById('site-nav');
  let lastScrollY = window.scrollY;

  function updateNavVisibility() {
    if (!siteNav) return;
    const y = window.scrollY;
    const delta = y - lastScrollY;
    if (y < 80) {
      siteNav.classList.remove('is-hidden');
    } else if (delta > 8) {
      siteNav.classList.add('is-hidden');
    } else if (delta < -6) {
      siteNav.classList.remove('is-hidden');
    }
    lastScrollY = y;
  }

  /* ------------------------------------------------------------------------
     IntersectionObserver for Standard Line-by-Line Reveals
     ------------------------------------------------------------------------ */
  function initLineReveals() {
    const targets = document.querySelectorAll('.reveal-lines[data-reveal-mode="observer"]');
    if (!targets.length) return;

    if (isReducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     Section 2 — Statement Word-by-Word Preparation & Update
     ------------------------------------------------------------------------ */
  const statementTextEl = document.getElementById('statement-text');
  let statementWords = [];

  if (statementTextEl) {
    const rawWords = statementTextEl.textContent.trim().split(/\s+/);
    statementTextEl.innerHTML = '';
    statementWords = rawWords.map((word, idx) => {
      const span = document.createElement('span');
      span.className = 'statement-word';
      span.textContent = word;
      statementTextEl.appendChild(span);
      if (idx < rawWords.length - 1) {
        statementTextEl.appendChild(document.createTextNode(' '));
      }
      return span;
    });
  }

  function updateStatementWords() {
    if (isReducedMotion || !statementSection || !statementWords.length) return;
    const rect = statementSection.getBoundingClientRect();
    const vh = window.innerHeight;
    // Progress 0 when section top enters at 78% viewport height; 1 when centered/past
    const progress = clamp((vh * 0.78 - rect.top) / (vh * 0.62), 0, 1);
    const total = statementWords.length;

    for (let i = 0; i < total; i++) {
      const wordStart = (i / total) * 0.78;
      const wordSpan = 0.22;
      const local = clamp((progress - wordStart) / wordSpan, 0, 1);
      statementWords[i].style.opacity = (0.15 + local * 0.85).toFixed(3);
    }
  }

  /* ------------------------------------------------------------------------
     Section 1 — Hero Chapters & Telemetry Update
     ------------------------------------------------------------------------ */
  const heroProgressBar = document.getElementById('hero-progress');
  const hudChapterEl = document.getElementById('hud-chapter-index');
  const hudSpeedEl = document.getElementById('hud-speed');
  const hudDistanceEl = document.getElementById('hud-distance');

  const heroChapterEls = {};
  cfg.hero.chapters.forEach((ch) => {
    const el = document.querySelector(`[data-chapter="${ch.id}"]`);
    if (el) heroChapterEls[ch.id] = { el, reveal: el.querySelectorAll('.reveal-lines') };
  });

  function updateHeroOverlays(progress, isAutoplaying = false, playbackProgress = progress) {
    if (heroProgressBar) {
      heroProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    // Fade canvas to solid black over the last 5% of hero scroll (not during idle autoplay loop)
    if (heroCanvas) {
      const fadeStart = cfg.sequences.hero.fadeOutStart;
      if (!isAutoplaying && progress >= fadeStart) {
        const t = clamp((progress - fadeStart) / (1 - fadeStart), 0, 1);
        heroCanvas.style.opacity = (1 - t).toFixed(3);
      } else {
        heroCanvas.style.opacity = '1';
      }
    }

    // Telemetry HUD tracks live playback when autoplaying, or scroll progress when scrubbing
    const telemetryProg = isAutoplaying ? playbackProgress : progress;
    const speed = Math.round(telemetryProg * cfg.hero.telemetry.maxSpeedKmh);
    const dist = (telemetryProg * cfg.hero.telemetry.maxDistanceKm).toFixed(1);
    if (hudSpeedEl) hudSpeedEl.textContent = `${padZero(speed, 3)} KM/H`;
    if (hudDistanceEl) hudDistanceEl.textContent = `${dist} KM`;

    let activeHudIndex = '01/04';
    cfg.hero.chapters.forEach((ch) => {
      if (!isAutoplaying && progress >= ch.start - 0.04) {
        activeHudIndex = ch.hudIndex;
      }

      const ref = heroChapterEls[ch.id];
      if (!ref) return;

      let opacity = 0;
      if (isAutoplaying) {
        opacity = ch.id === 'chapter-1' ? 1 : 0;
      } else if (progress >= ch.start && progress <= ch.end) {
        if (progress < ch.fadeInEnd) {
          opacity = clamp((progress - ch.start) / Math.max(0.001, ch.fadeInEnd - ch.start), 0, 1);
        } else if (progress > ch.fadeOutStart) {
          opacity = clamp(1 - (progress - ch.fadeOutStart) / Math.max(0.001, ch.end - ch.fadeOutStart), 0, 1);
        } else {
          opacity = 1;
        }
      }

      ref.el.style.opacity = opacity.toFixed(3);
      const isVisible = opacity > 0.08;
      ref.el.classList.toggle('is-visible', isVisible);
      ref.reveal.forEach((r) => r.classList.toggle('is-revealed', isVisible));
    });

    if (hudChapterEl) hudChapterEl.textContent = activeHudIndex;
  }

  /* ------------------------------------------------------------------------
     Section 3 — Dismantle Callouts (from config.js)
     ------------------------------------------------------------------------ */
  const dismantleProgressBar = document.getElementById('dismantle-progress');
  const dismantleCalloutsRoot = document.getElementById('dismantle-callouts');
  const dismantleSvg = document.getElementById('dismantle-lines');
  const calloutItems = [];

  function buildDismantleCallouts() {
    if (!dismantleCalloutsRoot || !dismantleSvg) return;

    cfg.dismantle.callouts.forEach((c) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('class', 'callout-svg-line');
      dismantleSvg.appendChild(line);

      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('class', 'callout-svg-dot');
      dot.setAttribute('r', '3');
      dismantleSvg.appendChild(dot);

      const item = document.createElement('div');
      item.className = 'callout-item';
      item.innerHTML = `
        <div class="callout-label mono">${c.label}</div>
        <div class="callout-detail">${c.detail}</div>
      `;
      dismantleCalloutsRoot.appendChild(item);

      calloutItems.push({ config: c, line, dot, item });
    });

    layoutDismantleCallouts();
  }

  function layoutDismantleCallouts() {
    if (isReducedMotion || !dismantleCalloutsRoot || !calloutItems.length) return;
    const rect = dismantleSeq.lastDrawRect;
    const stageW = dismantleCalloutsRoot.clientWidth || window.innerWidth;
    const stageH = dismantleCalloutsRoot.clientHeight || window.innerHeight;

    // Fallback to full stage rect before first frame draws
    const rx = rect.w > 10 ? rect.x : 0;
    const ry = rect.h > 10 ? rect.y : 0;
    const rw = rect.w > 10 ? rect.w : stageW;
    const rh = rect.h > 10 ? rect.h : stageH;

    calloutItems.forEach(({ config: c, line, dot, item }) => {
      const dotPxX = rx + (c.dotX / 100) * rw;
      const dotPxY = ry + (c.dotY / 100) * rh;

      const labelPxX = clamp(rx + (c.labelX / 100) * rw, 20, stageW - 220);
      const labelPxY = clamp(ry + (c.labelY / 100) * rh, 72, stageH - 72);

      dot.setAttribute('cx', dotPxX.toFixed(1));
      dot.setAttribute('cy', dotPxY.toFixed(1));

      // Crisp 1px elbow hairline from dot to label
      const elbowX = dotPxX + (labelPxX - dotPxX) * 0.45;
      line.setAttribute(
        'points',
        `${dotPxX.toFixed(1)},${dotPxY.toFixed(1)} ${elbowX.toFixed(1)},${labelPxY.toFixed(1)} ${labelPxX.toFixed(1)},${labelPxY.toFixed(1)}`
      );

      item.style.left = `${labelPxX.toFixed(1)}px`;
      item.style.top = `${(labelPxY - 12).toFixed(1)}px`;
    });
  }

  function updateDismantleOverlays(progress) {
    if (dismantleProgressBar) {
      dismantleProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    layoutDismantleCallouts();

    calloutItems.forEach(({ line, dot, item }, idx) => {
      const threshold = cfg.dismantle.revealStart + idx * cfg.dismantle.revealStep;
      const visible = progress >= threshold;
      item.classList.toggle('is-visible', visible);
      line.classList.toggle('is-visible', visible);
      dot.classList.toggle('is-visible', visible);
    });
  }

  /* ------------------------------------------------------------------------
     Section 4 — Lineup Accordion
     ------------------------------------------------------------------------ */
  const accordionEl = document.getElementById('lineup-accordion');
  const reserveDrawer = document.getElementById('reserve-drawer');
  const reserveSelectionEl = document.getElementById('reserve-selection');
  const selectedColors = {};
  let activeModelIndex = 0;
  let slideEls = [];
  let hoverDebounceTimer = null;

  function buildLineupAccordion() {
    if (!accordionEl) return;

    cfg.lineup.forEach((car, index) => {
      selectedColors[car.id] = car.swatches[0].name;

      const slide = document.createElement('button');
      slide.type = 'button';
      slide.className = `lineup-slide${index === 0 ? ' is-open' : ''}`;
      slide.setAttribute('aria-expanded', index === 0 ? 'true' : 'false');
      slide.setAttribute('aria-label', `${car.number} NOCTIS ${car.name} — ${car.tagline}`);
      slide.dataset.index = String(index);
      slide.dataset.modelId = car.id;
      slide.style.transitionDelay = `${index * 80}ms`;

      const specsHtml = car.specs
        .map(
          (s) => `
          <div class="slide-spec">
            <span class="slide-spec-label mono">${s.label}</span>
            <span class="slide-spec-value mono">${s.value}</span>
          </div>`
        )
        .join('');

      const swatchesHtml = car.swatches
        .map(
          (sw, sIdx) => `
          <span
            role="button"
            tabindex="0"
            class="swatch-dot${sIdx === 0 ? ' is-active' : ''}"
            style="background-color: ${sw.hex};"
            title="${sw.name}"
            aria-label="Select colour ${sw.name}"
            data-swatch-name="${sw.name}"
            data-cursor-label="COLOR"
          ></span>`
        )
        .join('');

      slide.innerHTML = `
        <div class="slide-media">
          <img
            src="${car.image}"
            alt="${car.alt}"
            class="slide-img"
            loading="lazy"
            decoding="async"
          />
        </div>

        <div class="slide-closed-meta" aria-hidden="true">
          <span class="slide-number mono">${car.number}</span>
          <span class="slide-vertical-name mono">${car.name}</span>
        </div>

        <div class="slide-open-meta">
          <div class="slide-open-top">
            <h3 class="display-type slide-open-name">${car.name}</h3>
            <span class="slide-open-index mono">${car.number}</span>
          </div>

          <div class="slide-open-bottom">
            <div class="slide-reveal-item">
              <p class="slide-reveal-inner slide-tagline">${car.tagline}</p>
            </div>
            <div class="slide-reveal-item">
              <div class="slide-reveal-inner slide-specs">${specsHtml}</div>
            </div>
            <div class="slide-reveal-item">
              <div class="slide-reveal-inner slide-actions-row">
                <div class="slide-swatches">${swatchesHtml}</div>
                <span
                  role="link"
                  tabindex="0"
                  class="slide-configure-link mono"
                  data-configure="${car.id}"
                  data-cursor-label="CONFIGURE"
                >
                  Configure &rarr;
                </span>
              </div>
            </div>
          </div>
        </div>
      `;

      // Hover with 80ms debounce (desktop)
      slide.addEventListener('mouseenter', () => {
        if (window.innerWidth < cfg.mobileBreakpoint) return;
        window.clearTimeout(hoverDebounceTimer);
        hoverDebounceTimer = window.setTimeout(() => {
          openSlide(index);
        }, cfg.motion.lineupHoverDebounceMs);
      });

      slide.addEventListener('mouseleave', () => {
        window.clearTimeout(hoverDebounceTimer);
      });

      // Click / Tap / Swatch / Configure handling
      slide.addEventListener('click', (e) => {
        const swatchTarget = e.target.closest('.swatch-dot');
        if (swatchTarget) {
          e.stopPropagation();
          selectSwatch(slide, car, swatchTarget);
          return;
        }

        const configTarget = e.target.closest('[data-configure]');
        if (configTarget) {
          e.stopPropagation();
          openReservationFor(car);
          return;
        }

        openSlide(index);
      });

      // Keyboard navigation (arrows move between slides; Enter/Space on nested interactive spans)
      slide.addEventListener('keydown', (e) => {
        const target = e.target;
        if (target.classList.contains('swatch-dot') && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          selectSwatch(slide, car, target);
          return;
        }
        if (target.hasAttribute('data-configure') && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          openReservationFor(car);
          return;
        }

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (index + 1) % slideEls.length;
          openSlide(next);
          slideEls[next].focus();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = (index - 1 + slideEls.length) % slideEls.length;
          openSlide(prev);
          slideEls[prev].focus();
        }
      });

      accordionEl.appendChild(slide);
      slideEls.push(slide);
    });

    // Entrance stagger on scroll into view
    if (isReducedMotion || !('IntersectionObserver' in window)) {
      accordionEl.classList.add('is-in-view');
      slideEls.forEach((el) => { el.style.transitionDelay = '0ms'; });
    } else {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              accordionEl.classList.add('is-in-view');
              window.setTimeout(() => {
                slideEls.forEach((el) => { el.style.transitionDelay = '0ms'; });
              }, 900);
              obs.unobserve(accordionEl);
            }
          });
        },
        { threshold: 0.18 }
      );
      obs.observe(accordionEl);
    }
  }

  function openSlide(index) {
    if (index === activeModelIndex && slideEls[index]?.classList.contains('is-open')) return;
    activeModelIndex = index;
    slideEls.forEach((el, i) => {
      const isOpen = i === index;
      el.classList.toggle('is-open', isOpen);
      el.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  function selectSwatch(slide, car, swatchEl) {
    const dots = slide.querySelectorAll('.swatch-dot');
    dots.forEach((d) => d.classList.remove('is-active'));
    swatchEl.classList.add('is-active');
    selectedColors[car.id] = swatchEl.dataset.swatchName || car.swatches[0].name;
  }

  function openReservationFor(car) {
    if (reserveSelectionEl) {
      const colour = selectedColors[car.id] || car.swatches[0].name;
      reserveSelectionEl.textContent = `${car.name} · ${colour.toUpperCase()}`;
    }
    if (reserveDrawer) reserveDrawer.hidden = false;
    if (reserveSection) {
      reserveSection.scrollIntoView({ behavior: isReducedMotion ? 'auto' : 'smooth' });
    }
  }

  /* ------------------------------------------------------------------------
     Section 5 — Reserve Drawer & Form
     ------------------------------------------------------------------------ */
  const reserveTrigger = document.getElementById('reserve-trigger');
  const reserveForm = document.getElementById('reserve-form');
  const reserveEmail = document.getElementById('reserve-email');
  const reserveStatus = document.getElementById('reserve-status');

  if (reserveTrigger && reserveDrawer) {
    reserveTrigger.addEventListener('click', () => {
      const activeCar = cfg.lineup[activeModelIndex] || cfg.lineup[0];
      if (reserveSelectionEl) {
        const colour = selectedColors[activeCar.id] || activeCar.swatches[0].name;
        reserveSelectionEl.textContent = `${activeCar.name} · ${colour.toUpperCase()}`;
      }
      reserveDrawer.hidden = !reserveDrawer.hidden;
      if (!reserveDrawer.hidden && reserveEmail) {
        reserveEmail.focus();
      }
    });
  }

  if (reserveForm) {
    reserveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = reserveEmail ? reserveEmail.value.trim() : '';
      if (!val || !val.includes('@')) {
        if (reserveStatus) reserveStatus.textContent = 'ENTER A VALID EMAIL ADDRESS.';
        return;
      }
      if (reserveStatus) {
        reserveStatus.textContent = 'ALLOCATION REQUEST LOGGED. PRIVATE DOSSIER DISPATCHED.';
      }
      reserveForm.reset();
    });
  }

  /* ------------------------------------------------------------------------
     Custom Cursor ("the headlight", desktop fine-pointer only)
     ------------------------------------------------------------------------ */
  const cursorEl = document.getElementById('cursor');
  const cursorLabelEl = document.getElementById('cursor-label');
  let cursorEnabled = false;
  let cursorTargetX = -100;
  let cursorTargetY = -100;
  let cursorX = -100;
  let cursorY = -100;

  function initCustomCursor() {
    cursorEnabled = finePointerQuery.matches && !isReducedMotion;
    if (!cursorEnabled || !cursorEl) {
      document.body.classList.remove('has-custom-cursor');
      return;
    }

    document.body.classList.add('has-custom-cursor');

    window.addEventListener(
      'pointermove',
      (e) => {
        cursorTargetX = e.clientX;
        cursorTargetY = e.clientY;
        if (cursorX < -50) {
          cursorX = cursorTargetX;
          cursorY = cursorTargetY;
        }
        cursorEl.classList.add('is-active');
        updateCursorTargetState(e.target);
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', () => {
      cursorEl.classList.remove('is-active');
    });

    window.addEventListener('mousedown', () => {
      cursorEl.classList.add('is-pressed');
      window.setTimeout(() => {
        cursorEl.classList.remove('is-pressed');
      }, cfg.motion.cursorClickFlashMs);
    });
  }

  function updateCursorTargetState(target) {
    if (!cursorEl || !cursorLabelEl || !target || !target.closest) return;

    const explicitLabelEl = target.closest('[data-cursor-label]');
    const slideEl = target.closest('.lineup-slide');
    const interactiveEl = target.closest('a, button, input, [role="button"], [role="link"]');

    if (slideEl) {
      const isOpen = slideEl.classList.contains('is-open');
      let label = isOpen ? 'CONFIGURE' : 'OPEN';
      if (isOpen && explicitLabelEl && explicitLabelEl !== slideEl) {
        label = explicitLabelEl.dataset.cursorLabel || label;
      }
      cursorEl.classList.add('is-link');
      cursorLabelEl.textContent = label;
      return;
    }

    if (interactiveEl || explicitLabelEl) {
      const label = (explicitLabelEl && explicitLabelEl.dataset.cursorLabel) || 'VIEW';
      cursorEl.classList.add('is-link');
      cursorLabelEl.textContent = label;
      return;
    }

    cursorEl.classList.remove('is-link');
    cursorLabelEl.textContent = '';
  }

  /* ------------------------------------------------------------------------
     Main Animation & Scroll Loop
     ------------------------------------------------------------------------ */
  function getSectionProgress(wrapper) {
    if (!wrapper) return 0;
    const rect = wrapper.getBoundingClientRect();
    const scrollable = wrapper.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp(-rect.top / scrollable, 0, 1);
  }

  let autoplayFrame = 0;
  let lastTickTime = performance.now();

  function tick(now) {
    const dt = Math.min(Math.max((now - lastTickTime) / 1000, 0), 0.1);
    lastTickTime = now;

    if (!isReducedMotion) {
      // Hero pinned sequence (autoplays at top on open, hands off seamlessly to scroll)
      const heroProg = getSectionProgress(heroSection);
      const shouldAutoplay = preloaderDone && cfg.sequences.hero.autoplay && heroProg <= 0.002;

      if (shouldAutoplay) {
        const nextFrame = Math.floor(autoplayFrame + dt * cfg.sequences.hero.autoplayFps);
        const wrappedNext = cfg.sequences.hero.autoplayLoop
          ? nextFrame % heroSeq.frameCount
          : Math.min(nextFrame, heroSeq.frameCount - 1);

        if (heroSeq.loaded[wrappedNext]) {
          const prevFloor = Math.floor(autoplayFrame);
          autoplayFrame += dt * cfg.sequences.hero.autoplayFps;
          let wrapped = false;
          if (autoplayFrame >= heroSeq.frameCount) {
            if (cfg.sequences.hero.autoplayLoop) {
              autoplayFrame = autoplayFrame % heroSeq.frameCount;
              wrapped = true;
            } else {
              autoplayFrame = heroSeq.frameCount - 1;
            }
          }
          heroSeq.targetIndex = Math.floor(autoplayFrame);
          if (wrapped || (prevFloor > 0 && heroSeq.targetIndex < prevFloor)) {
            heroSeq.currentFloat = heroSeq.targetIndex;
          }
        } else {
          heroSeq.targetIndex = Math.floor(autoplayFrame);
        }

        heroSeq.stepAndDraw(false, 0.45);
        updateHeroOverlays(heroProg, true, autoplayFrame / Math.max(1, heroSeq.frameCount - 1));
      } else {
        heroSeq.setTargetProgress(heroProg);
        heroSeq.stepAndDraw(false);
        updateHeroOverlays(heroProg, false);
      }

      // Statement word reveal
      updateStatementWords();

      // Dismantle pinned sequence
      if (dismantleSection) {
        const dRect = dismantleSection.getBoundingClientRect();
        if (dRect.top < window.innerHeight * 2 && !dismantleSeq.loadingStarted) {
          dismantleSeq.loadingStarted = true;
          dismantleSeq.preloadRange(0, dismantleSeq.frameCount, 6);
        }
      }
      const dismantleProg = getSectionProgress(dismantleSection);
      dismantleSeq.setTargetProgress(dismantleProg);
      dismantleSeq.stepAndDraw(false);
      updateDismantleOverlays(dismantleProg);

      // Custom cursor lerp
      if (cursorEnabled && cursorEl) {
        cursorX = lerp(cursorX, cursorTargetX, cfg.motion.cursorLerp);
        cursorY = lerp(cursorY, cursorTargetY, cfg.motion.cursorLerp);
        cursorEl.style.transform = `translate3d(${cursorX.toFixed(2)}px, ${cursorY.toFixed(2)}px, 0)`;
      }
    }

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Global Event Listeners & Boot
     ------------------------------------------------------------------------ */
  window.addEventListener('scroll', updateNavVisibility, { passive: true });

  window.addEventListener(
    'resize',
    () => {
      heroSeq.resize();
      heroSeq.switchResolutionIfNeeded();
      dismantleSeq.resize();
      dismantleSeq.switchResolutionIfNeeded();
      layoutDismantleCallouts();
    },
    { passive: true }
  );

  reducedMotionQuery.addEventListener('change', (e) => {
    isReducedMotion = e.matches;
    if (isReducedMotion) {
      buildReducedMotionGalleries();
      document.body.classList.remove('has-custom-cursor');
    } else {
      initCustomCursor();
      heroSeq.needsRedraw = true;
      dismantleSeq.needsRedraw = true;
    }
  });

  // Boot sequence
  initGrain();
  initLineReveals();
  buildDismantleCallouts();
  buildLineupAccordion();
  initCustomCursor();
  initPreloading();
  window.requestAnimationFrame(tick);
})();
