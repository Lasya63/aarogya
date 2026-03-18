(() => {
  'use strict';

  // ===== CONFIGURATION =====
  const TOTAL_FRAMES = 240;
  const FRAME_PATH = (i) => `pics/ezgif-frame-${String(i).padStart(3, '0')}.jpg`;
  const SCROLL_HEIGHT_PER_FRAME = 18; // px of scroll per frame
  const NUM_PROGRESS_DOTS = 20;

  // ===== DOM ELEMENTS =====
  const loadingScreen = document.getElementById('loading-screen');
  const progressBar = document.getElementById('progress-bar');
  const loadingPercent = document.getElementById('loading-percent');
  const canvas = document.getElementById('animation-canvas');
  const ctx = canvas.getContext('2d');
  const scrollContainer = document.getElementById('scroll-container');
  const scrollIndicator = document.getElementById('scroll-indicator');
  const frameCounter = document.getElementById('frame-counter');
  const progressDotsContainer = document.getElementById('progress-dots');
  const particlesCanvas = document.getElementById('particles-canvas');
  const pCtx = particlesCanvas.getContext('2d');
  const navbar = document.getElementById('navbar');
  const contentSection = document.getElementById('content-section');

  // ===== STATE =====
  const frames = [];
  let currentFrame = 0;
  let lastDrawnFrame = -1;
  let isLoaded = false;
  let ticking = false;

  // ===== SCROLL CONTAINER HEIGHT =====
  // The scroll container provides scroll distance for the animation.
  // Content section sits naturally below it.
  function setScrollHeight() {
    const animationScrollHeight = TOTAL_FRAMES * SCROLL_HEIGHT_PER_FRAME;
    scrollContainer.style.height = `${animationScrollHeight + window.innerHeight}px`;
  }

  // ===== CANVAS SIZING =====
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    particlesCanvas.width = w * dpr;
    particlesCanvas.height = h * dpr;
    particlesCanvas.style.width = `${w}px`;
    particlesCanvas.style.height = `${h}px`;
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isLoaded && frames[currentFrame]) {
      drawFrame(currentFrame, true);
    }
  }

  // ===== DRAW FRAME (cover fit) =====
  function drawFrame(index, force) {
    if (!force && lastDrawnFrame === index) return;
    lastDrawnFrame = index;

    const img = frames[index];
    if (!img) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ===== SCROLL HANDLER =====
  function onScroll() {
    if (!isLoaded) return;

    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        const scrollTop = window.scrollY || window.pageYOffset;

        // Animation zone = scroll container height - viewport
        const animationMaxScroll = scrollContainer.offsetHeight - window.innerHeight;
        const scrollFraction = Math.max(0, Math.min(1, scrollTop / animationMaxScroll));
        const frameIndex = Math.min(TOTAL_FRAMES - 1, Math.floor(scrollFraction * TOTAL_FRAMES));

        currentFrame = frameIndex;
        drawFrame(currentFrame);
        updateUI(scrollFraction, frameIndex);
        ticking = false;
      });
    }
  }

  // ===== UPDATE UI ELEMENTS =====
  function updateUI(fraction, frameIndex) {
    // Frame counter
    frameCounter.textContent = `${frameIndex + 1} / ${TOTAL_FRAMES}`;

    // Navbar background on scroll
    if (fraction > 0.01) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }

    // Scroll indicator — hide after scrolling a bit
    if (fraction > 0.02) {
      scrollIndicator.classList.add('hidden');
    } else {
      scrollIndicator.classList.remove('hidden');
    }


    // Hide fixed elements (canvas, particles, dots, counter, subtitle) once past animation
    const pastAnimation = fraction >= 1;
    canvas.style.opacity = pastAnimation ? '0' : '1';
    particlesCanvas.style.opacity = pastAnimation ? '0' : '1';
    progressDotsContainer.style.opacity = pastAnimation ? '0' : '1';
    frameCounter.style.opacity = pastAnimation ? '0' : (fraction > 0 ? '1' : '0.15');

    // Progress dots
    const activeDotIndex = Math.floor(fraction * NUM_PROGRESS_DOTS);
    const dots = progressDotsContainer.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('active', i <= activeDotIndex);
    }
  }

  // ===== PRELOAD FRAMES =====
  function preloadFrames() {
    let loaded = 0;

    return new Promise((resolve) => {
      for (let i = 1; i <= TOTAL_FRAMES; i++) {
        const img = new Image();
        img.src = FRAME_PATH(i);

        img.onload = () => {
          loaded++;
          const pct = Math.round((loaded / TOTAL_FRAMES) * 100);
          progressBar.style.width = `${pct}%`;
          loadingPercent.textContent = `${pct}%`;
          if (loaded === TOTAL_FRAMES) resolve();
        };

        img.onerror = () => {
          loaded++;
          console.warn(`Failed to load frame ${i}`);
          if (loaded === TOTAL_FRAMES) resolve();
        };

        frames[i - 1] = img;
      }
    });
  }

  // ===== CREATE PROGRESS DOTS =====
  function createProgressDots() {
    for (let i = 0; i < NUM_PROGRESS_DOTS; i++) {
      const dot = document.createElement('div');
      dot.className = 'progress-dot';
      progressDotsContainer.appendChild(dot);
    }
  }

  // ===== PARTICLES =====
  const particles = [];
  const PARTICLE_COUNT = 60;

  function initParticles() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.3,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        alpha: Math.random() * 0.3 + 0.05,
      });
    }
  }

  function animateParticles() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    pCtx.clearRect(0, 0, w, h);

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = w;
      if (p.x > w) p.x = 0;
      if (p.y < 0) p.y = h;
      if (p.y > h) p.y = 0;

      pCtx.beginPath();
      pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      pCtx.fillStyle = `rgba(0, 212, 255, ${p.alpha})`;
      pCtx.fill();
    }

    requestAnimationFrame(animateParticles);
  }

  // ===== INIT =====
  async function init() {
    setScrollHeight();
    resizeCanvas();
    createProgressDots();
    initParticles();
    animateParticles();

    await preloadFrames();
    isLoaded = true;

    drawFrame(0);
    updateUI(0, 0);

    loadingScreen.classList.add('hidden');

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => {
      resizeCanvas();
      setScrollHeight();
    });

    onScroll();
  }

  // GO
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
