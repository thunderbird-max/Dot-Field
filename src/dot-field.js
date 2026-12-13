const THEME_TOKENS = {
  dark: {
    canvas: [5 / 255, 5 / 255, 7 / 255],       // #050507
    dot: [232 / 255, 232 / 255, 236 / 255]   // #E8E8EC
  },
  light: {
    canvas: [245 / 255, 245 / 255, 247 / 255], // #F5F5F7
    dot: [11 / 255, 11 / 255, 15 / 255]        // #0B0B0F
  }
};

export const DEFAULT_CONFIG = {
  density: 72,
  dotSize: 1.8,
  contrastThreshold: 0.42,
  scatterRadius: 96,
  burstForce: 1.45,
  damping: 0.86,
  theme: 'dark',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
};

const VERTEX_SHADER = `
  attribute vec2 a_position;
  attribute float a_alpha;
  attribute float a_sizeScale;
  uniform vec2 u_resolution;
  uniform float u_dpr;
  uniform float u_dotSize;
  varying float v_alpha;

  void main() {
    vec2 clip = (a_position / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    gl_PointSize = max(1.0, u_dotSize * a_sizeScale * u_dpr * 2.0);
    v_alpha = a_alpha;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec3 u_color;
  varying float v_alpha;

  void main() {
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r2 = dot(cxy, cxy);
    float edge = 1.0 - smoothstep(0.64, 1.0, r2);
    if (edge <= 0.01) discard;
    gl_FragColor = vec4(u_color, v_alpha * edge);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program link error: ${info}`);
  }
  return program;
}

export class DotField {
  constructor(canvas, config = {}) {
    if (!canvas) {
      throw new Error('DotField requires a canvas element');
    }

    this.canvas = canvas;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.theme = this.config.theme === 'light' ? 'light' : 'dark';

    this.gl =
      canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl', { alpha: false, antialias: true });

    if (!this.gl) {
      throw new Error('WebGL1 is not supported in this browser');
    }

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.dotCount = 0;
    this.fps = 60;

    this._px = new Float32Array(0);
    this._py = new Float32Array(0);
    this._tx = new Float32Array(0);
    this._ty = new Float32Array(0);
    this._vx = new Float32Array(0);
    this._vy = new Float32Array(0);
    this._vertexData = new Float32Array(0);

    this._pointer = { x: -9999, y: -9999, active: false };
    this._lastSource = null;
    this._cachedImage = null;
    this._rafId = null;
    this._destroyed = false;
    this._frameCount = 0;
    this._lastFpsTime = performance.now();
    this._reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._initGL();
    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  _initGL() {
    const gl = this.gl;
    this._program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    this._buffer = gl.createBuffer();

    this._locs = {
      position: gl.getAttribLocation(this._program, 'a_position'),
      alpha: gl.getAttribLocation(this._program, 'a_alpha'),
      sizeScale: gl.getAttribLocation(this._program, 'a_sizeScale'),
      resolution: gl.getUniformLocation(this._program, 'u_resolution'),
      dpr: gl.getUniformLocation(this._program, 'u_dpr'),
      dotSize: gl.getUniformLocation(this._program, 'u_dotSize'),
      color: gl.getUniformLocation(this._program, 'u_color')
    };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this._pointer.x = e.clientX - rect.left;
      this._pointer.y = e.clientY - rect.top;
      this._pointer.active = true;
    };

    this._onPointerLeave = () => {
      this._pointer.active = false;
    };

    this._onClick = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.triggerBurst(this.config.burstForce, e.clientX - rect.left, e.clientY - rect.top);
    };

    this._onResize = () => this.resize();

    this._onContextLost = (e) => {
      e.preventDefault();
    };

    this._onContextRestored = () => {
      if (this._destroyed) return;
      this._initGL();
      this.resize();
    };

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    this.canvas.addEventListener('click', this._onClick);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored);
    window.addEventListener('resize', this._onResize);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          const h = entry.contentRect.height;
          if (w > 0 && h > 0 && (Math.abs(w - this.width) > 0.5 || Math.abs(h - this.height) > 0.5)) {
            this.resize();
          }
        }
      });
      this._resizeObserver.observe(this.canvas);
    }
  }

  _getCenter() {
    const cx = this.width < 768 ? this.width * 0.5 : this.width * 0.56;
    const cy = this.height * 0.5;
    return { cx, cy };
  }

  _getEffectiveStep() {
    const rawDensity = Math.max(10, Math.min(100, this.config.density));
    const scaledDensity = this.width < 768 ? rawDensity * 0.72 : rawDensity;
    return Math.max(2, Math.round(11 - (scaledDensity / 100) * 8.5));
  }

  _allocateParticles(points) {
    const count = points.length;
    this.dotCount = count;
    this._px = new Float32Array(count);
    this._py = new Float32Array(count);
    this._tx = new Float32Array(count);
    this._ty = new Float32Array(count);
    this._vx = new Float32Array(count);
    this._vy = new Float32Array(count);
    this._vertexData = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const p = points[i];
      const jitterX = this._reducedMotion ? 0 : (Math.random() - 0.5) * 4;
      const jitterY = this._reducedMotion ? 0 : (Math.random() - 0.5) * 4;
      this._px[i] = p.tx + jitterX;
      this._py[i] = p.ty + jitterY;
      this._tx[i] = p.tx;
      this._ty[i] = p.ty;
      this._vertexData[i * 4] = this._px[i];
      this._vertexData[i * 4 + 1] = this._py[i];
      this._vertexData[i * 4 + 2] = p.alpha;
      this._vertexData[i * 4 + 3] = p.sizeScale;
    }
  }

  _sampleCanvas(offscreen, targetWidth, targetHeight) {
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    const w = offscreen.width;
    const h = offscreen.height;
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const step = this._getEffectiveStep();
    const threshold = this.config.contrastThreshold;
    const { cx, cy } = this._getCenter();
    const scaleX = targetWidth / w;
    const scaleY = targetHeight / h;
    const points = [];

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const idx = (y * w + x) * 4;
        const a = imgData[idx + 3] / 255;
        if (a <= 0.05) continue;

        const r = imgData[idx] / 255;
        const g = imgData[idx + 1] / 255;
        const b = imgData[idx + 2] / 255;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;

        if (lum > threshold) {
          points.push({
            tx: cx + (x - w * 0.5) * scaleX,
            ty: cy + (y - h * 0.5) * scaleY,
            alpha: Math.min(1, 0.3 + lum * 0.7),
            sizeScale: 0.6 + lum * 0.6
          });
        }
      }
    }

    this._allocateParticles(points);
  }

  _sampleImageElement(img) {
    const maxSample = 380;
    const iw = img.naturalWidth || img.width || 256;
    const ih = img.naturalHeight || img.height || 256;
    const ratio = Math.min(maxSample / iw, maxSample / ih, 1);
    const sw = Math.max(1, Math.round(iw * ratio));
    const sh = Math.max(1, Math.round(ih * ratio));

    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const ctx = off.getContext('2d');
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, 0, 0, sw, sh);

    const maxDisplay = Math.min(this.width * (this.width < 768 ? 0.78 : 0.52), this.height * 0.68);
    const displayScale = Math.min(maxDisplay / sw, maxDisplay / sh);
    this._sampleCanvas(off, sw * displayScale, sh * displayScale);
  }

  setImage(src) {
    this._lastSource = { type: 'image', src };
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (typeof src === 'string' && !src.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (this._destroyed) return;
        this._cachedImage = img;
        this._sampleImageElement(img);
        resolve();
      };
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  setText(text) {
    const content = (text || 'dot-field').trim() || 'dot-field';
    this._lastSource = { type: 'text', text: content };
    this._cachedImage = null;

    const off = document.createElement('canvas');
    off.width = 600;
    off.height = 200;
    const ctx = off.getContext('2d');
    ctx.clearRect(0, 0, off.width, off.height);
    ctx.fillStyle = '#FFFFFF';
    const fontFamily = this.config.fontFamily || DEFAULT_CONFIG.fontFamily;
    ctx.font = `700 88px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(content, off.width * 0.5, off.height * 0.5, off.width - 32);

    const maxDisplayW = this.width < 768 ? this.width * 0.85 : this.width * 0.58;
    const scale = Math.min(maxDisplayW / off.width, 1.35);
    this._sampleCanvas(off, off.width * scale, off.height * scale);
  }

  triggerBurst(force = this.config.burstForce, originX, originY) {
    if (this._reducedMotion || this.dotCount === 0) return;
    const { cx, cy } = this._getCenter();
    const ox = originX !== undefined ? originX : cx;
    const oy = originY !== undefined ? originY : cy;
    const strength = force * 22;
    const maxDist = Math.min(this.width, this.height) * 0.75 || 1;

    for (let i = 0; i < this.dotCount; i++) {
      const dx = this._px[i] - ox;
      const dy = this._py[i] - oy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const falloff = Math.max(0.25, 1 - dist / maxDist);
      const jitter = 0.7 + Math.random() * 0.6;
      this._vx[i] += (dx / dist) * strength * falloff * jitter;
      this._vy[i] += (dy / dist) * strength * falloff * jitter;
    }
  }

  setTheme(theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    this.config.theme = this.theme;
  }

  updateConfig(partial = {}) {
    const needsResample =
      (partial.density !== undefined && partial.density !== this.config.density) ||
      (partial.contrastThreshold !== undefined &&
        partial.contrastThreshold !== this.config.contrastThreshold);
    const needsTextResample =
      partial.fontFamily !== undefined &&
      partial.fontFamily !== this.config.fontFamily &&
      this._lastSource?.type === 'text';

    Object.assign(this.config, partial);
    if (partial.theme !== undefined) {
      this.setTheme(partial.theme);
    }

    if ((needsResample || needsTextResample) && this._lastSource) {
      if (this._lastSource.type === 'text') {
        this.setText(this._lastSource.text);
      } else if (this._lastSource.type === 'image' && this._cachedImage) {
        this._sampleImageElement(this._cachedImage);
      }
    }
  }

  getStats() {
    return {
      fps: this.fps,
      dotCount: this.dotCount
    };
  }

  resize() {
    if (this._destroyed) return;
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width || window.innerWidth;
    this.height = rect.height || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    if (this._lastSource) {
      if (this._lastSource.type === 'text') {
        this.setText(this._lastSource.text);
      } else if (this._lastSource.type === 'image' && this._cachedImage) {
        this._sampleImageElement(this._cachedImage);
      }
    }
  }

  _stepPhysics() {
    const count = this.dotCount;
    if (count === 0) return;

    if (this._reducedMotion) {
      for (let i = 0; i < count; i++) {
        this._vertexData[i * 4] = this._tx[i];
        this._vertexData[i * 4 + 1] = this._ty[i];
      }
      return;
    }

    const scatterR = this.config.scatterRadius;
    const scatterSq = scatterR * scatterR;
    const springK = 0.085;
    const damp = this.config.damping;
    const pushScale = this.config.burstForce * 3.2;
    const ptrActive = this._pointer.active;
    const ptrX = this._pointer.x;
    const ptrY = this._pointer.y;

    for (let i = 0; i < count; i++) {
      let x = this._px[i];
      let y = this._py[i];
      let vx = this._vx[i];
      let vy = this._vy[i];

      if (ptrActive) {
        const dx = x - ptrX;
        const dy = y - ptrY;
        const dSq = dx * dx + dy * dy;
        if (dSq < scatterSq && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const push = ((scatterR - d) / scatterR) * pushScale;
          vx += (dx / d) * push;
          vy += (dy / d) * push;
        }
      }

      vx = (vx + (this._tx[i] - x) * springK) * damp;
      vy = (vy + (this._ty[i] - y) * springK) * damp;
      x += vx;
      y += vy;

      this._px[i] = x;
      this._py[i] = y;
      this._vx[i] = vx;
      this._vy[i] = vy;
      this._vertexData[i * 4] = x;
      this._vertexData[i * 4 + 1] = y;
    }
  }

  _render() {
    const gl = this.gl;
    if (!gl || gl.isContextLost()) return;

    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (cw > 0 && ch > 0 && (Math.round(this.width) !== cw || Math.round(this.height) !== ch)) {
      this.resize();
    }

    const palette = THEME_TOKENS[this.theme] || THEME_TOKENS.dark;

    gl.clearColor(palette.canvas[0], palette.canvas[1], palette.canvas[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (this.dotCount === 0) return;

    gl.useProgram(this._program);
    gl.uniform2f(this._locs.resolution, this.width, this.height);
    gl.uniform1f(this._locs.dpr, this.dpr);
    gl.uniform1f(this._locs.dotSize, this.config.dotSize);
    gl.uniform3f(this._locs.color, palette.dot[0], palette.dot[1], palette.dot[2]);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this._vertexData, gl.DYNAMIC_DRAW);

    const stride = 16;
    gl.enableVertexAttribArray(this._locs.position);
    gl.vertexAttribPointer(this._locs.position, 2, gl.FLOAT, false, stride, 0);

    gl.enableVertexAttribArray(this._locs.alpha);
    gl.vertexAttribPointer(this._locs.alpha, 1, gl.FLOAT, false, stride, 8);

    gl.enableVertexAttribArray(this._locs.sizeScale);
    gl.vertexAttribPointer(this._locs.sizeScale, 1, gl.FLOAT, false, stride, 12);

    gl.drawArrays(gl.POINTS, 0, this.dotCount);
  }

  _startLoop() {
    const tick = (now) => {
      if (this._destroyed) return;

      this._frameCount++;
      if (now - this._lastFpsTime >= 500) {
        this.fps = Math.round((this._frameCount * 1000) / (now - this._lastFpsTime));
        this._frameCount = 0;
        this._lastFpsTime = now;
      }

      this._stepPhysics();
      this._render();
      this._rafId = requestAnimationFrame(tick);
    };

    this._rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;

    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.canvas.removeEventListener('click', this._onClick);
    this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    window.removeEventListener('resize', this._onResize);

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    if (this.gl) {
      if (this._buffer) this.gl.deleteBuffer(this._buffer);
      if (this._program) this.gl.deleteProgram(this._program);
    }

    this._px = null;
    this._py = null;
    this._tx = null;
    this._ty = null;
    this._vx = null;
    this._vy = null;
    this._vertexData = null;
    this._cachedImage = null;
  }
}
