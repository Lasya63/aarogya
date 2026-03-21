/**
 * AAROGYA — Scroll-Driven 3D Frame Animation Engine
 * WebGL-accelerated | 60 FPS | 240 frames from light/
 *
 * Uses new Image() for frame loading (CORS-safe for file:// and http://)
 * WebGL2 bilinear frame blending + requestAnimationFrame loop
 */

'use strict';

/* ─────────────────────────────────────────────
   CONFIG
───────────────────────────────────────────── */
const TOTAL_FRAMES = 240;
const FRAME_DIR    = 'light/';
const FRAME_PREFIX = 'ezgif-frame-';
const FRAME_EXT    = '.jpg';
const LERP_SPEED   = 0.10;   // smoothing factor per frame @ 60fps
const EASING       = true;    // ease-in-out on scroll progress

/* ─────────────────────────────────────────────
   STATE
───────────────────────────────────────────── */
let frames       = new Array(TOTAL_FRAMES).fill(null); // HTMLImageElement[]
let loadedCount  = 0;
let smoothFrame  = 0;
let targetFrame  = 0;
let lastRAFTime  = 0;
let rafId        = null;
let gl           = null;
let program      = null;
let tex0         = null;
let tex1         = null;
let texIdxA      = -1;
let texIdxB      = -1;
let uSampler0    = null;
let uSampler1    = null;
let uBlend       = null;
let positionBuf  = null;
let uvBuf        = null;
let canvas       = null;
let ctx2d        = null;
let useWebGL     = false;
let aPos, aUV;

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
const pad = (n, w = 3) => String(n).padStart(w, '0');
const frameUrl = idx => `${FRAME_DIR}${FRAME_PREFIX}${pad(idx + 1)}${FRAME_EXT}`;
const easeInOutCubic = t => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2;
const lerp  = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ─────────────────────────────────────────────
   DOM REFS
───────────────────────────────────────────── */
const domCanvas   = document.getElementById('webgl-canvas');
const loadScreen  = document.getElementById('loading-screen');
const loaderFill  = document.getElementById('loader-fill');
const loaderPct   = document.getElementById('loader-percent');
const frameNumEl  = document.getElementById('frame-num');
const scrollFill  = document.getElementById('scroll-prog-fill');
const heroText    = document.getElementById('hero-text');
const parallaxOvl = document.getElementById('parallax-overlay');
const navbar      = document.getElementById('navbar');
const floatEls    = document.querySelectorAll('.float-el');

/* ─────────────────────────────────────────────
   WEBGL SETUP
───────────────────────────────────────────── */
const VERT_SRC = `#version 300 es
  in vec2 a_position;
  in vec2 a_uv;
  out vec2 v_uv;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_uv = a_uv;
  }
`;

const FRAG_SRC = `#version 300 es
  precision mediump float;
  in vec2 v_uv;
  uniform sampler2D u_sampler0;
  uniform sampler2D u_sampler1;
  uniform float u_blend;
  out vec4 fragColor;
  void main() {
    vec4 c0 = texture(u_sampler0, v_uv);
    vec4 c1 = texture(u_sampler1, v_uv);
    fragColor = mix(c0, c1, u_blend);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error('Shader error:', gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function initWebGL() {
  gl = domCanvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return false;

  const vert = compileShader(gl.VERTEX_SHADER,   VERT_SRC);
  const frag = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vert || !frag) return false;

  program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return false;
  }
  gl.useProgram(program);

  // Full-screen quad
  const positions = new Float32Array([
    -1,-1,  1,-1,  -1,1,
     1,-1,  1, 1,  -1,1,
  ]);
  const uvs = new Float32Array([
    0,1,  1,1,  0,0,
    1,1,  1,0,  0,0,
  ]);

  positionBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuf);
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

  uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

  uSampler0 = gl.getUniformLocation(program, 'u_sampler0');
  uSampler1 = gl.getUniformLocation(program, 'u_sampler1');
  uBlend    = gl.getUniformLocation(program, 'u_blend');

  aPos = gl.getAttribLocation(program, 'a_position');
  aUV  = gl.getAttribLocation(program, 'a_uv');

  tex0 = gl.createTexture();
  tex1 = gl.createTexture();
  [tex0, tex1].forEach(t => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S,     gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T,     gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  });

  gl.uniform1i(uSampler0, 0);
  gl.uniform1i(uSampler1, 1);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  return true;
}

function initCanvas2D() {
  ctx2d = domCanvas.getContext('2d');
}

/* ─────────────────────────────────────────────
   CANVAS RESIZE
───────────────────────────────────────────── */
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  domCanvas.width  = w * dpr;
  domCanvas.height = h * dpr;
  domCanvas.style.width  = w + 'px';
  domCanvas.style.height = h + 'px';
  if (gl) gl.viewport(0, 0, domCanvas.width, domCanvas.height);
}

/* ─────────────────────────────────────────────
   FRAME LOADING — Image constructor (CORS-safe)
───────────────────────────────────────────── */
function loadFrame(idx) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      frames[idx] = img;
      loadedCount++;
      const pct = Math.round((loadedCount / TOTAL_FRAMES) * 100);
      loaderFill.style.width = pct + '%';
      loaderPct.textContent  = pct + '%';
      resolve();
    };
    img.onerror = () => {
      loadedCount++;
      resolve(); // skip missing frames gracefully
    };
    img.src = frameUrl(idx);
  });
}

async function preloadAllFrames() {
  // Load frame 0 immediately (show it ASAP)
  await loadFrame(0);
  // Upload frame 0 so something shows during load
  if (frames[0] && useWebGL) uploadToTexture(tex0, gl.TEXTURE0, frames[0]), texIdxA = 0;

  // Load remaining in parallel batches of 24
  const BATCH = 24;
  const rest = [];
  for (let i = 1; i < TOTAL_FRAMES; i++) rest.push(i);
  for (let b = 0; b < rest.length; b += BATCH) {
    await Promise.all(rest.slice(b, b + BATCH).map(loadFrame));
  }
}

/* ─────────────────────────────────────────────
   TEXTURE UPLOAD
───────────────────────────────────────────── */
function uploadToTexture(texSlot, unit, img) {
  gl.activeTexture(unit);
  gl.bindTexture(gl.TEXTURE_2D, texSlot);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
}

/* ─────────────────────────────────────────────
   RENDER
───────────────────────────────────────────── */
function renderWebGL(frameF) {
  const idxA  = clamp(Math.floor(frameF), 0, TOTAL_FRAMES - 1);
  const idxB  = clamp(idxA + 1,           0, TOTAL_FRAMES - 1);
  const blend = frameF - idxA;

  const imgA = frames[idxA];
  const imgB = frames[idxB];
  if (!imgA) return;

  if (texIdxA !== idxA) {
    uploadToTexture(tex0, gl.TEXTURE0, imgA);
    texIdxA = idxA;
  }
  if (texIdxB !== idxB && imgB) {
    uploadToTexture(tex1, gl.TEXTURE1, imgB);
    texIdxB = idxB;
  }

  gl.uniform1f(uBlend, (imgB && texIdxB === idxB) ? blend : 0.0);

  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuf);
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.enableVertexAttribArray(aUV);
  gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);

  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

function renderCanvas2D(frameF) {
  const idxA = clamp(Math.floor(frameF), 0, TOTAL_FRAMES - 1);
  const img  = frames[idxA];
  if (!img || !ctx2d) return;
  const w = domCanvas.width, h = domCanvas.height;
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth  * scale;
  const dh = img.naturalHeight * scale;
  ctx2d.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function renderFrame(frameF) {
  useWebGL ? renderWebGL(frameF) : renderCanvas2D(frameF);
}

/* ─────────────────────────────────────────────
   SCROLL → TARGET FRAME
───────────────────────────────────────────── */
function getScrollProgress() {
  const heroEl = document.getElementById('hero-section');
  if (!heroEl) return 0;
  const scrollable = heroEl.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return 0;
  return clamp(window.scrollY / scrollable, 0, 1);
}

function scrollToTarget() {
  let p = getScrollProgress();
  if (EASING) p = easeInOutCubic(p);
  targetFrame = p * (TOTAL_FRAMES - 1);
}

/* ─────────────────────────────────────────────
   UI UPDATES
───────────────────────────────────────────── */
function updateParallax(progress) {
  heroText.classList.toggle('hide', progress > 0.15);
  parallaxOvl.classList.toggle('visible', progress > 0.02);
  floatEls.forEach((el, i) => {
    const yShift = progress * (0.3 + i * 0.15) * -80;
    el.style.transform = `translateY(${yShift}px)`;
  });
}

function updateHUD(frameF) {
  frameNumEl.textContent = pad(clamp(Math.round(frameF) + 1, 1, TOTAL_FRAMES));
}

function updateScrollBar(progress) {
  scrollFill.style.width = (progress * 100).toFixed(2) + '%';
}

/* ─────────────────────────────────────────────
   RAF LOOP
───────────────────────────────────────────── */
function tick(timestamp) {
  const dt = Math.min(timestamp - lastRAFTime, 50);
  lastRAFTime = timestamp;

  const alpha = 1 - Math.pow(1 - LERP_SPEED, dt / 16.67);
  smoothFrame = lerp(smoothFrame, targetFrame, alpha);
  if (Math.abs(smoothFrame - targetFrame) < 0.01) smoothFrame = targetFrame;

  renderFrame(smoothFrame);

  const rawProg = getScrollProgress();
  updateParallax(rawProg);
  updateHUD(smoothFrame);
  updateScrollBar(rawProg);

  rafId = requestAnimationFrame(tick);
}

/* ─────────────────────────────────────────────
   LISTENERS
───────────────────────────────────────────── */
window.addEventListener('scroll', scrollToTarget, { passive: true });

window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizeCanvas();
    texIdxA = texIdxB = -1; // invalidate texture cache
  }, 100);
});

/* ─────────────────────────────────────────────
   INTERSECTION OBSERVER (scroll reveal)
───────────────────────────────────────────── */
function initReveal() {
  const els = document.querySelectorAll(
    '.feat-card, .stat-item, .testi-card, .cta-block, .section-headline, .section-body, .section-pill'
  );
  els.forEach(el => el.classList.add('reveal'));
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
  }, { threshold: 0.12 });
  els.forEach(el => obs.observe(el));
}

/* ─────────────────────────────────────────────
   INIT
───────────────────────────────────────────── */
async function init() {
  resizeCanvas();

  useWebGL = initWebGL();
  if (!useWebGL) {
    console.warn('WebGL2 not available — using Canvas2D fallback');
    initCanvas2D();
  }

  await preloadAllFrames();

  // Small polish delay after 100% before hiding loader
  await new Promise(r => setTimeout(r, 350));
  loadScreen.classList.add('hidden');

  rafId = requestAnimationFrame(tick);
  initReveal();

  console.log(`✅ Aarogya: ${loadedCount}/${TOTAL_FRAMES} frames loaded | WebGL=${useWebGL}`);
}

init();
