const THEME_PALETTES = {
  dark: {
    bgHex: '#050507',
    canvas: [5 / 255, 5 / 255, 7 / 255],
    dot: [232 / 255, 232 / 255, 236 / 255]
  },
  light: {
    bgHex: '#F5F5F7',
    canvas: [245 / 255, 245 / 255, 247 / 255],
    dot: [11 / 255, 11 / 255, 15 / 255]
  }
};

function escapeForInlineScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function normalizeConfig(config = {}, theme = 'dark') {
  const resolvedTheme = theme === 'light' ? 'light' : 'dark';
  return {
    density: Number(config.density ?? 72),
    dotSize: Number(config.dotSize ?? 1.8),
    contrastThreshold: Number(config.contrastThreshold ?? 0.42),
    scatterRadius: Number(config.scatterRadius ?? 96),
    burstForce: Number(config.burstForce ?? 1.45),
    damping: Number(config.damping ?? 0.86),
    theme: resolvedTheme,
    fontFamily: String(config.fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, sans-serif')
  };
}

/**
 * Downscales an image source (data URI or URL) onto an offscreen canvas
 * and returns a compact PNG data URI. SVG data URIs are returned as-is.
 */
export function compressImageDataUri(src, maxDim = 512) {
  if (typeof src !== 'string' || !src) {
    return Promise.reject(new Error('compressImageDataUri requires a valid image source'));
  }

  if (src.startsWith('data:image/svg+xml')) {
    return Promise.resolve(src);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      const iw = img.naturalWidth || img.width || 256;
      const ih = img.naturalHeight || img.height || 256;
      const limit = Math.max(16, Number(maxDim) || 512);
      const scale = Math.min(limit / iw, limit / ih, 1);
      const w = Math.max(1, Math.round(iw * scale));
      const h = Math.max(1, Math.round(ih * scale));

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const ctx = off.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      resolve(off.toDataURL('image/png'));
    };

    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Generates a 100% self-contained single-file HTML document embedding
 * the minimal WebGL1 dot-burst runtime, config, theme, and payload.
 */
export function generateStandaloneHtml({ sourceType, sourceValue, config, theme }) {
  const cfg = normalizeConfig(config, theme);
  const palette = THEME_PALETTES[cfg.theme];
  const payload = {
    sourceType: sourceType === 'text' ? 'text' : 'image',
    sourceValue: String(sourceValue ?? (sourceType === 'text' ? 'dot-field' : '')),
    config: cfg,
    palette
  };

  const serializedPayload = escapeForInlineScript(payload);
  const fontLinks =
    payload.sourceType === 'text'
      ? `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@700&family=JetBrains+Mono:wght@700&family=Playfair+Display:wght@700&family=Syne:wght@700&display=swap">`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>dot-field</title>${fontLinks}
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${palette.bgHex};
    }
    canvas {
      display: block;
      width: 100vw;
      height: 100vh;
      touch-action: none;
      cursor: crosshair;
    }
  </style>
</head>
<body>
  <canvas id="dot-canvas" aria-label="Interactive particle field"></canvas>
  <script>
    (function () {
      const DATA = ${serializedPayload};
      const cfg = DATA.config;
      const palette = DATA.palette;
      const canvas = document.getElementById('dot-canvas');
      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' })
        || canvas.getContext('experimental-webgl', { alpha: false, antialias: true });

      if (!gl) return;

      const VS = \`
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
      \`;

      const FS = \`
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
      \`;

      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      }

      let program = null;
      let buffer = null;
      let locs = null;

      function initGL() {
        program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(program);

        buffer = gl.createBuffer();
        locs = {
          position: gl.getAttribLocation(program, 'a_position'),
          alpha: gl.getAttribLocation(program, 'a_alpha'),
          sizeScale: gl.getAttribLocation(program, 'a_sizeScale'),
          resolution: gl.getUniformLocation(program, 'u_resolution'),
          dpr: gl.getUniformLocation(program, 'u_dpr'),
          dotSize: gl.getUniformLocation(program, 'u_dotSize'),
          color: gl.getUniformLocation(program, 'u_color')
        };

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }

      initGL();

      let width = 0;
      let height = 0;
      let dpr = 1;
      let dotCount = 0;
      let px = new Float32Array(0);
      let py = new Float32Array(0);
      let tx = new Float32Array(0);
      let ty = new Float32Array(0);
      let vx = new Float32Array(0);
      let vy = new Float32Array(0);
      let vdata = new Float32Array(0);
      let cachedImg = null;

      const pointer = { x: -9999, y: -9999, active: false };
      const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function allocate(points) {
        dotCount = points.length;
        px = new Float32Array(dotCount);
        py = new Float32Array(dotCount);
        tx = new Float32Array(dotCount);
        ty = new Float32Array(dotCount);
        vx = new Float32Array(dotCount);
        vy = new Float32Array(dotCount);
        vdata = new Float32Array(dotCount * 4);

        for (let i = 0; i < dotCount; i++) {
          const p = points[i];
          const jx = reducedMotion ? 0 : (Math.random() - 0.5) * 4;
          const jy = reducedMotion ? 0 : (Math.random() - 0.5) * 4;
          px[i] = p.tx + jx;
          py[i] = p.ty + jy;
          tx[i] = p.tx;
          ty[i] = p.ty;
          vdata[i * 4] = px[i];
          vdata[i * 4 + 1] = py[i];
          vdata[i * 4 + 2] = p.alpha;
          vdata[i * 4 + 3] = p.sizeScale;
        }
      }

      function sampleCanvas(off, targetW, targetH) {
        const ctx = off.getContext('2d', { willReadFrequently: true });
        const w = off.width;
        const h = off.height;
        const imgData = ctx.getImageData(0, 0, w, h).data;
        const rawDensity = Math.max(10, Math.min(100, cfg.density));
        const scaledDensity = width < 768 ? rawDensity * 0.72 : rawDensity;
        const step = Math.max(2, Math.round(11 - (scaledDensity / 100) * 8.5));
        const threshold = cfg.contrastThreshold;
        const cx = width * 0.5;
        const cy = height * 0.5;
        const sx = targetW / w;
        const sy = targetH / h;
        const pts = [];

        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const idx = (y * w + x) * 4;
            const a = imgData[idx + 3] / 255;
            if (a <= 0.05) continue;
            const lum = (0.2126 * (imgData[idx] / 255) + 0.7152 * (imgData[idx + 1] / 255) + 0.0722 * (imgData[idx + 2] / 255)) * a;
            if (lum > threshold) {
              pts.push({
                tx: cx + (x - w * 0.5) * sx,
                ty: cy + (y - h * 0.5) * sy,
                alpha: Math.min(1, 0.3 + lum * 0.7),
                sizeScale: 0.6 + lum * 0.6
              });
            }
          }
        }
        allocate(pts);
      }

      function sampleText(text) {
        const off = document.createElement('canvas');
        off.width = 600;
        off.height = 200;
        const ctx = off.getContext('2d');
        ctx.clearRect(0, 0, off.width, off.height);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 88px ' + (cfg.fontFamily || 'Inter, -apple-system, BlinkMacSystemFont, sans-serif');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text || 'dot-field', off.width * 0.5, off.height * 0.5, off.width - 32);
        const maxW = width < 768 ? width * 0.85 : width * 0.68;
        const scale = Math.min(maxW / off.width, 1.35);
        sampleCanvas(off, off.width * scale, off.height * scale);
      }

      function sampleImage(img) {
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
        const maxDisplay = Math.min(width * (width < 768 ? 0.8 : 0.62), height * 0.72);
        const dScale = Math.min(maxDisplay / sw, maxDisplay / sh);
        sampleCanvas(off, sw * dScale, sh * dScale);
      }

      function triggerBurst(ox, oy) {
        if (reducedMotion || dotCount === 0) return;
        const strength = cfg.burstForce * 22;
        const maxDist = Math.min(width, height) * 0.75 || 1;
        for (let i = 0; i < dotCount; i++) {
          const dx = px[i] - ox;
          const dy = py[i] - oy;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const falloff = Math.max(0.25, 1 - dist / maxDist);
          const jitter = 0.7 + Math.random() * 0.6;
          vx[i] += (dx / dist) * strength * falloff * jitter;
          vy[i] += (dy / dist) * strength * falloff * jitter;
        }
      }

      function resize() {
        const rect = canvas.getBoundingClientRect();
        width = rect.width || window.innerWidth;
        height = rect.height || window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);

        if (DATA.sourceType === 'text') {
          sampleText(DATA.sourceValue);
        } else if (cachedImg) {
          sampleImage(cachedImg);
        }
      }

      canvas.addEventListener('pointermove', function (e) {
        const rect = canvas.getBoundingClientRect();
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
      });

      canvas.addEventListener('pointerleave', function () {
        pointer.active = false;
      });

      canvas.addEventListener('click', function (e) {
        const rect = canvas.getBoundingClientRect();
        triggerBurst(e.clientX - rect.left, e.clientY - rect.top);
      });

      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
      });

      canvas.addEventListener('webglcontextrestored', function () {
        initGL();
        resize();
      });

      window.addEventListener('resize', resize);

      if (typeof ResizeObserver !== 'undefined') {
        const resizeObserver = new ResizeObserver(function (entries) {
          for (let i = 0; i < entries.length; i++) {
            const w = entries[i].contentRect.width;
            const h = entries[i].contentRect.height;
            if (w > 0 && h > 0 && (Math.abs(w - width) > 0.5 || Math.abs(h - height) > 0.5)) {
              resize();
            }
          }
        });
        resizeObserver.observe(canvas);
      }

      function step() {
        if (dotCount === 0) return;
        if (reducedMotion) {
          for (let i = 0; i < dotCount; i++) {
            vdata[i * 4] = tx[i];
            vdata[i * 4 + 1] = ty[i];
          }
          return;
        }

        const scatterR = cfg.scatterRadius;
        const scatterSq = scatterR * scatterR;
        const springK = 0.085;
        const damp = cfg.damping;
        const pushScale = cfg.burstForce * 3.2;

        for (let i = 0; i < dotCount; i++) {
          let x = px[i];
          let y = py[i];
          let ivx = vx[i];
          let ivy = vy[i];

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < scatterSq && dSq > 0.01) {
              const d = Math.sqrt(dSq);
              const push = ((scatterR - d) / scatterR) * pushScale;
              ivx += (dx / d) * push;
              ivy += (dy / d) * push;
            }
          }

          ivx = (ivx + (tx[i] - x) * springK) * damp;
          ivy = (ivy + (ty[i] - y) * springK) * damp;
          x += ivx;
          y += ivy;

          px[i] = x;
          py[i] = y;
          vx[i] = ivx;
          vy[i] = ivy;
          vdata[i * 4] = x;
          vdata[i * 4 + 1] = y;
        }
      }

      function render() {
        if (!gl || gl.isContextLost()) return;
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (cw > 0 && ch > 0 && (Math.round(width) !== cw || Math.round(height) !== ch)) {
          resize();
        }
        gl.clearColor(palette.canvas[0], palette.canvas[1], palette.canvas[2], 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (dotCount === 0) return;

        gl.useProgram(program);
        gl.uniform2f(locs.resolution, width, height);
        gl.uniform1f(locs.dpr, dpr);
        gl.uniform1f(locs.dotSize, cfg.dotSize);
        gl.uniform3f(locs.color, palette.dot[0], palette.dot[1], palette.dot[2]);

        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vdata, gl.DYNAMIC_DRAW);

        gl.enableVertexAttribArray(locs.position);
        gl.vertexAttribPointer(locs.position, 2, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(locs.alpha);
        gl.vertexAttribPointer(locs.alpha, 1, gl.FLOAT, false, 16, 8);
        gl.enableVertexAttribArray(locs.sizeScale);
        gl.vertexAttribPointer(locs.sizeScale, 1, gl.FLOAT, false, 16, 12);

        gl.drawArrays(gl.POINTS, 0, dotCount);
      }

      function loop() {
        step();
        render();
        requestAnimationFrame(loop);
      }

      resize();
      if (DATA.sourceType === 'image' && DATA.sourceValue) {
        const img = new Image();
        img.onload = function () {
          cachedImg = img;
          sampleImage(img);
        };
        img.src = DATA.sourceValue;
      }
      requestAnimationFrame(loop);
    })();
  </script>
</body>
</html>`;
}

/**
 * Generates an ES module snippet configured with the active source,
 * slider parameters, and theme.
 */
export function generateModuleSnippet({ sourceType, sourceValue, config, theme }) {
  const cfg = normalizeConfig(config, theme);
  const sourceCall =
    sourceType === 'text'
      ? `engine.setText(${JSON.stringify(String(sourceValue ?? 'dot-field'))});`
      : `engine.setImage(${JSON.stringify(String(sourceValue ?? ''))});`;

  return `import { DotField } from './src/dot-field.js';

const canvas = document.getElementById('dot-canvas');
const engine = new DotField(canvas, ${JSON.stringify(cfg, null, 2)});
${sourceCall}
`;
}
