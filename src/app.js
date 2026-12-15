import { DotField, DEFAULT_CONFIG } from './dot-field.js';
import { COMMUNITY_PRESETS, PRESETS } from './presets.js';
import {
  compressImageDataUri,
  generateStandaloneHtml,
  generateModuleSnippet
} from './exporter.js';

const initialPresetName = COMMUNITY_PRESETS[0].name;
const initialPresetUri = PRESETS[initialPresetName];

const state = {
  theme: 'dark',
  sourceTab: 'presets',
  sourceType: 'image',
  sourceValue: initialPresetUri,
  presetName: initialPresetName,
  textSeed: 'dot-field',
  fileName: '',
  fileSize: '',
  config: { ...DEFAULT_CONFIG },
  exportFormat: 'html',
  modalOpen: false,
  dockOpen: false
};

const canvas = document.getElementById('dot-canvas');
const engine = new DotField(canvas, state.config);
engine.setImage(state.sourceValue);

// Theme toggle
const btnTheme = document.getElementById('btn-theme');
btnTheme.addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  engine.setTheme(state.theme);
});

// Reset canvas
const btnReset = document.getElementById('btn-reset');
btnReset.addEventListener('click', async () => {
  state.config = { ...DEFAULT_CONFIG, theme: state.theme };
  syncSliders();
  syncFontButtons();
  engine.updateConfig(state.config);
  if (state.sourceType === 'text') {
    engine.setText(state.sourceValue);
  } else {
    await engine.setImage(state.sourceValue);
  }
  engine.triggerBurst(state.config.burstForce);
});

// Mobile dock toggle
const mobileDockToggle = document.getElementById('mobile-dock-toggle');
const controlDock = document.getElementById('control-dock');
mobileDockToggle.addEventListener('click', () => {
  state.dockOpen = !state.dockOpen;
  controlDock.classList.toggle('is-open', state.dockOpen);
  mobileDockToggle.setAttribute('aria-expanded', String(state.dockOpen));
});

// Source tabs
function wireTablistKeyboard(tabs) {
  const list = Array.from(tabs);
  list.forEach((tab, index) => {
    tab.addEventListener('keydown', (e) => {
      let nextIndex = -1;
      if (e.key === 'ArrowRight') nextIndex = (index + 1) % list.length;
      else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + list.length) % list.length;
      else if (e.key === 'Home') nextIndex = 0;
      else if (e.key === 'End') nextIndex = list.length - 1;
      if (nextIndex === -1) return;

      e.preventDefault();
      const nextTab = list[nextIndex];
      nextTab.focus();
      nextTab.click();
    });
  });
}

const sourceTabs = document.querySelectorAll('[data-source-tab]');
wireTablistKeyboard(sourceTabs);
const sourcePanels = {
  image: document.getElementById('source-panel-image'),
  text: document.getElementById('source-panel-text'),
  presets: document.getElementById('source-panel-presets')
};

sourceTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const mode = tab.getAttribute('data-source-tab');
    state.sourceTab = mode;

    sourceTabs.forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
      t.setAttribute('tabindex', active ? '0' : '-1');
    });

    Object.entries(sourcePanels).forEach(([key, panel]) => {
      panel.hidden = key !== mode;
    });

    if (mode === 'text') {
      state.sourceType = 'text';
      state.sourceValue = state.textSeed;
      engine.setText(state.sourceValue);
    } else if (mode === 'presets') {
      state.sourceType = 'image';
      state.sourceValue = PRESETS[state.presetName] || initialPresetUri;
      engine.setImage(state.sourceValue);
    }
  });
});

// File upload & drag-and-drop compression
const dropzone = document.getElementById('upload-dropzone');
const fileInput = document.getElementById('file-input');
const activeFilePill = document.getElementById('active-file-pill');
const activeFileName = document.getElementById('active-file-name');
const activeFileSize = document.getElementById('active-file-size');
const uploadError = document.getElementById('upload-error');

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function compressFileToDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      compressImageDataUri(String(reader.result), 512).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}

async function handleImageFile(file) {
  if (!file) return;
  uploadError.hidden = true;
  uploadError.textContent = '';

  try {
    const dataUri = await compressFileToDataUri(file);
    state.sourceType = 'image';
    state.sourceValue = dataUri;
    state.fileName = file.name;
    state.fileSize = formatBytes(file.size);

    activeFileName.textContent = state.fileName;
    activeFileSize.textContent = state.fileSize;
    activeFilePill.hidden = false;

    await engine.setImage(dataUri);
    engine.triggerBurst(state.config.burstForce);
  } catch {
    uploadError.textContent = 'Could not read that image. Try a PNG, JPG, or SVG.';
    uploadError.hidden = false;
  }
}

fileInput.addEventListener('change', () => {
  if (fileInput.files && fileInput.files[0]) {
    handleImageFile(fileInput.files[0]);
  }
});

dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('is-dragover');
});

dropzone.addEventListener('dragleave', () => {
  dropzone.classList.remove('is-dragover');
});

dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('is-dragover');
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleImageFile(e.dataTransfer.files[0]);
  }
});

// Text input
const textInput = document.getElementById('particle-text-input');
textInput.addEventListener('input', () => {
  state.textSeed = textInput.value || 'dot-field';
  if (state.sourceTab === 'text') {
    state.sourceType = 'text';
    state.sourceValue = state.textSeed;
    engine.setText(state.sourceValue);
  }
});

// Font selector
const fontButtons = document.querySelectorAll('#font-selector .font-btn');
function syncFontButtons() {
  fontButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-font') === state.config.fontFamily);
  });
}

fontButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const fontFamily = btn.getAttribute('data-font');
    if (!fontFamily) return;

    state.config.fontFamily = fontFamily;
    syncFontButtons();

    await document.fonts.ready;
    engine.updateConfig({ fontFamily });
  });
});

// Preset buttons
const presetGrid = document.getElementById('preset-grid');
const presetButtons = [];

COMMUNITY_PRESETS.forEach((preset) => {
  const btn = document.createElement('button');
  btn.className = 'preset-btn';
  if (preset.name === state.presetName) btn.classList.add('is-active');
  btn.type = 'button';
  btn.setAttribute('data-preset', preset.name);
  btn.textContent = preset.name;

  btn.addEventListener('click', async () => {
    const uri = PRESETS[preset.name];
    if (!uri) return;

    state.presetName = preset.name;
    state.sourceType = 'image';
    state.sourceValue = uri;

    presetButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
    await engine.setImage(uri);

    if (engine.getStats().dotCount < 25) {
      state.config.density = DEFAULT_CONFIG.density;
      state.config.contrastThreshold = DEFAULT_CONFIG.contrastThreshold;
      syncSliders(['density', 'contrastThreshold']);
      engine.updateConfig({
        density: DEFAULT_CONFIG.density,
        contrastThreshold: DEFAULT_CONFIG.contrastThreshold
      });
    }
  });

  presetButtons.push(btn);
  presetGrid.appendChild(btn);
});

// Sliders
const SLIDER_SPECS = [
  { inputId: 'ctrl-density', valueId: 'val-density', key: 'density', format: (v) => `${Math.round(v)}%` },
  { inputId: 'ctrl-dot-size', valueId: 'val-dot-size', key: 'dotSize', format: (v) => `${v.toFixed(1)}px` },
  { inputId: 'ctrl-contrast', valueId: 'val-contrast', key: 'contrastThreshold', format: (v) => v.toFixed(2) },
  { inputId: 'ctrl-scatter', valueId: 'val-scatter', key: 'scatterRadius', format: (v) => `${Math.round(v)}px` },
  { inputId: 'ctrl-burst', valueId: 'val-burst', key: 'burstForce', format: (v) => v.toFixed(2) },
  { inputId: 'ctrl-damping', valueId: 'val-damping', key: 'damping', format: (v) => v.toFixed(2) }
];

function syncSliders(keys) {
  SLIDER_SPECS.forEach(({ inputId, valueId, key, format }) => {
    if (keys && !keys.includes(key)) return;
    const input = document.getElementById(inputId);
    const output = document.getElementById(valueId);
    const val = state.config[key];
    input.value = String(val);
    output.textContent = format(val);
  });
}

SLIDER_SPECS.forEach(({ inputId, valueId, key, format }) => {
  const input = document.getElementById(inputId);
  const output = document.getElementById(valueId);
  input.addEventListener('input', () => {
    const num = parseFloat(input.value);
    state.config[key] = num;
    output.textContent = format(num);
    engine.updateConfig({ [key]: num });
  });
});

// Trigger Burst
const btnTriggerBurst = document.getElementById('btn-trigger-burst');
btnTriggerBurst.addEventListener('click', () => {
  engine.triggerBurst(state.config.burstForce);
});

// Live telemetry
const telemetryEl = document.getElementById('telemetry-readout');
function updateTelemetry() {
  const { fps, dotCount } = engine.getStats();
  telemetryEl.textContent = `${fps} FPS · ${dotCount.toLocaleString('en-US')} dots`;
}
updateTelemetry();
setInterval(updateTelemetry, 500);

// Export Modal state & tabs
const exportBackdrop = document.getElementById('export-modal-backdrop');
const exportModal = document.getElementById('export-modal');
const btnOpenExport = document.getElementById('btn-open-export');
const btnCloseExport = document.getElementById('btn-close-export');
const exportTabs = document.querySelectorAll('[data-export-tab]');
const exportCodePreview = document.getElementById('export-code-preview');
const exportSizeReadout = document.getElementById('export-size-readout');
const btnCopyCode = document.getElementById('btn-copy-code');
const btnDownloadHtml = document.getElementById('btn-download-html');

function getExportPayload() {
  return {
    sourceType: state.sourceType,
    sourceValue: state.sourceValue,
    config: state.config,
    theme: state.theme
  };
}

function getExportCode() {
  const payload = getExportPayload();
  return state.exportFormat === 'module'
    ? generateModuleSnippet(payload)
    : generateStandaloneHtml(payload);
}

function renderExportPreview() {
  const code = getExportCode();
  exportCodePreview.textContent = code;
  const bytes = new Blob([code]).size;
  const sizeLabel = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
  exportSizeReadout.textContent =
    state.exportFormat === 'html' ? `${sizeLabel} self-contained` : `${sizeLabel} ES module`;
}

function openExportModal() {
  state.modalOpen = true;
  renderExportPreview();
  exportBackdrop.hidden = false;
  btnCloseExport.focus();
}

function closeExportModal() {
  state.modalOpen = false;
  exportBackdrop.hidden = true;
  btnOpenExport.focus();
}

btnOpenExport.addEventListener('click', openExportModal);
btnCloseExport.addEventListener('click', closeExportModal);
exportBackdrop.addEventListener('click', (e) => {
  if (e.target === exportBackdrop) closeExportModal();
});
window.addEventListener('keydown', (e) => {
  if (!state.modalOpen) return;
  if (e.key === 'Escape') {
    closeExportModal();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = Array.from(
      exportModal.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

wireTablistKeyboard(exportTabs);

exportTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    state.exportFormat = tab.getAttribute('data-export-tab');
    exportTabs.forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
      t.setAttribute('tabindex', active ? '0' : '-1');
    });
    renderExportPreview();
  });
});

let copyResetTimer = null;

btnCopyCode.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(getExportCode());
    btnCopyCode.textContent = 'Copied';
    if (copyResetTimer) clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      btnCopyCode.textContent = 'Copy Code';
      copyResetTimer = null;
    }, 1500);
  } catch {
    btnCopyCode.textContent = 'Copy Failed';
    if (copyResetTimer) clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      btnCopyCode.textContent = 'Copy Code';
      copyResetTimer = null;
    }, 1500);
  }
});

btnDownloadHtml.addEventListener('click', () => {
  const html = generateStandaloneHtml(getExportPayload());
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dot-field.html';
  a.click();
  URL.revokeObjectURL(url);
});
